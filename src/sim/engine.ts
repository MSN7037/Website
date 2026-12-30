import {
  antibioticDamageRate,
  basalMaintenance,
  canPhagocytose,
  cellMassFromRadius,
  computeDiversityIndices,
  createRng,
  defaultGenome,
  diffuseFieldStep,
  emptyKillStats,
  haldaneLightFactor,
  monodUptake,
  mutateGenome,
  oxygenFactor,
  radiusFromMass,
  ratkowskyGrowthFactor,
  rossoPhFactor,
  rotationalDiffusion,
  salinityFactor,
  sampleField,
  shouldDivideAdder,
  splatField,
  stokesEinsteinDiffusion,
  surfaceToVolumeRatio,
  t6ssDamage,
  waterViscosityMPaS,
} from './biophysics';
import {
  DEFAULT_ENVIRONMENT,
  INITIAL_SEED_COUNTS,
  PRESET_SPECIES,
} from './speciesPresets';
import type {
  CauseOfDeath,
  Cell,
  CombatEvent,
  EnvironmentParams,
  EventLogEntry,
  FieldOverlays,
  KillStats,
  OpticsMode,
  SimulationSnapshot,
  SpatialFields,
  SpeciesDef,
  TelemetryPoint,
} from './types';

export const GRID_COLS = 44;
export const GRID_ROWS = 28;
const MAX_TELEMETRY = 360;
const MAX_LOGS = 80;
const MAX_TRAIL_LEN = 14;
const MAX_VISUAL_EVENTS = 70;

export function createEmptyFields(cols = GRID_COLS, rows = GRID_ROWS, baseNutrient = 5.5): SpatialFields {
  const n = cols * rows;
  const nutrient = new Array<number>(n).fill(baseNutrient);
  const toxin = new Array<number>(n).fill(0);
  const flowVx = new Array<number>(n).fill(0);
  const flowVy = new Array<number>(n).fill(0);
  const heatSpot = new Array<number>(n).fill(0);
  return { cols, rows, nutrient, toxin, flowVx, flowVy, heatSpot };
}

export class CytolabEngine {
  env: EnvironmentParams;
  species: SpeciesDef[];
  cells: Cell[] = [];
  fields: SpatialFields;
  combatEvents: CombatEvent[] = [];
  telemetry: TelemetryPoint[] = [];
  logs: EventLogEntry[] = [];
  kills: KillStats = emptyKillStats();

  simTime = 0;
  totalBirths = 0;
  totalMutations = 0;
  nextCellId = 1;
  nextEventId = 1;
  optics: OpticsMode = 'darkfield';
  overlays: FieldOverlays = {
    nutrient: true,
    toxin: true,
    flow: false,
    trails: false,
    grid: true,
    events: true,
  };

  private rng = createRng(20261226);
  private lastTelemetryTime = -1;
  private speciesMap = new Map<string, SpeciesDef>();
  private notifiedExtinct = new Set<string>();

  constructor(seed = 20261226) {
    this.rng = createRng(seed);
    this.env = { ...DEFAULT_ENVIRONMENT };
    this.species = PRESET_SPECIES.map((s) => ({ ...s }));
    this.rebuildSpeciesMap();
    this.fields = createEmptyFields();
    this.seedInitialEcosystem();
  }

  private rebuildSpeciesMap() {
    this.speciesMap.clear();
    for (const s of this.species) {
      this.speciesMap.set(s.id, s);
    }
  }

  getSpecies(id: string): SpeciesDef | undefined {
    return this.speciesMap.get(id);
  }

  getSpeciesCounts(): Record<string, number> {
    const counts: Record<string, number> = {};
    for (const s of this.species) counts[s.id] = 0;
    for (const c of this.cells) {
      counts[c.speciesId] = (counts[c.speciesId] ?? 0) + 1;
    }
    return counts;
  }

  addLog(kind: EventLogEntry['kind'], message: string) {
    this.logs.unshift({
      id: this.nextEventId++,
      time: Number(this.simTime.toFixed(1)),
      kind,
      message,
    });
    if (this.logs.length > MAX_LOGS) this.logs.length = MAX_LOGS;
  }

  private spawnVisualEvent(ev: Omit<CombatEvent, 'id' | 'age'>) {
    if (this.combatEvents.length >= MAX_VISUAL_EVENTS) {
      this.combatEvents.shift();
    }
    this.combatEvents.push({
      ...ev,
      id: this.nextEventId++,
      age: 0,
    });
  }

  createCell(
    species: SpeciesDef,
    x: number,
    y: number,
    overrides?: Partial<Pick<Cell, 'parentId' | 'generation' | 'genome' | 'mutationCount' | 'radius' | 'energy'>>
  ): Cell {
    const genome = overrides?.genome ? { ...overrides.genome } : defaultGenome();
    const radius = overrides?.radius ?? Math.max(0.8, species.baseRadiusUm * genome.radiusScale);
    const mass = cellMassFromRadius(radius);
    const angle = this.rng.next() * Math.PI * 2;
    return {
      id: this.nextCellId++,
      speciesId: species.id,
      parentId: overrides?.parentId ?? null,
      generation: overrides?.generation ?? 1,
      x: Math.max(radius, Math.min(this.env.widthUm - radius, x)),
      y: Math.max(radius, Math.min(this.env.heightUm - radius, y)),
      vx: Math.cos(angle) * species.baseSpeedUmS * 0.3,
      vy: Math.sin(angle) * species.baseSpeedUmS * 0.3,
      angle,
      radius,
      birthMass: mass,
      mass,
      addedMass: 0,
      energy: overrides?.energy ?? 0.92,
      health: 1.0,
      dnaDamage: 0,
      age: 0,
      mutationCount: overrides?.mutationCount ?? 0,
      kills: 0,
      offspring: 0,
      tumbleTimer: 0.4 + this.rng.next() * 1.4,
      isTumbling: false,
      swimPhase: this.rng.next() * Math.PI * 2,
      attackCooldown: 0,
      vacuoleTimer: 0,
      flashTimer: 0,
      genome,
      trail: [{ x, y }],
    };
  }

  seedInitialEcosystem() {
    this.cells = [];
    this.combatEvents = [];
    this.telemetry = [];
    this.logs = [];
    this.kills = emptyKillStats();
    this.simTime = 0;
    this.totalBirths = 0;
    this.totalMutations = 0;
    this.lastTelemetryTime = -1;
    this.notifiedExtinct.clear();
    this.fields = createEmptyFields(GRID_COLS, GRID_ROWS, 5.2);

    // Rich spatial nutrient patches so chemotaxis is immediately visible
    for (let i = 0; i < 6; i++) {
      const px = this.env.widthUm * (0.14 + this.rng.next() * 0.72);
      const py = this.env.heightUm * (0.14 + this.rng.next() * 0.72);
      this.feedAt(px, py, 24, 9.5, true);
    }

    for (const sp of this.species) {
      const n = INITIAL_SEED_COUNTS[sp.id] ?? 0;
      for (let i = 0; i < n; i++) {
        const margin = Math.max(8, sp.baseRadiusUm * 2);
        const x = margin + this.rng.next() * (this.env.widthUm - margin * 2);
        const y = margin + this.rng.next() * (this.env.heightUm - margin * 2);
        const cell = this.createCell(sp, x, y);
        // Slightly stagger initial addedMass so divisions unfold organically
        cell.addedMass = cell.birthMass * sp.adderDeltaFraction * this.rng.next() * 0.55;
        this.cells.push(cell);
      }
    }

    this.addLog(
      'system',
      `Initialized micro-chamber (${this.env.widthUm} × ${this.env.heightUm} μm) with ${this.cells.length} organisms across ${this.species.length} species.`
    );
    this.recordTelemetry();
  }

  updateEnvironment(patch: Partial<EnvironmentParams>) {
    const prevW = this.env.widthUm;
    const prevH = this.env.heightUm;
    this.env = { ...this.env, ...patch };
    if (this.env.widthUm !== prevW || this.env.heightUm !== prevH) {
      const sx = this.env.widthUm / Math.max(1, prevW);
      const sy = this.env.heightUm / Math.max(1, prevH);
      for (const c of this.cells) {
        c.x = Math.max(c.radius, Math.min(this.env.widthUm - c.radius, c.x * sx));
        c.y = Math.max(c.radius, Math.min(this.env.heightUm - c.radius, c.y * sy));
        c.trail = [{ x: c.x, y: c.y }];
      }
    }
  }

  upsertSpecies(def: SpeciesDef) {
    const idx = this.species.findIndex((s) => s.id === def.id);
    if (idx >= 0) {
      this.species[idx] = { ...def };
      this.addLog('system', `Updated species parameters for ${def.name}.`);
    } else {
      this.species.push({ ...def });
      this.notifiedExtinct.delete(def.id);
      this.addLog('system', `Added new species ${def.name} to the chamber.`);
    }
    this.rebuildSpeciesMap();
  }

  removeSpecies(speciesId: string) {
    const sp = this.speciesMap.get(speciesId);
    this.species = this.species.filter((s) => s.id !== speciesId);
    this.cells = this.cells.filter((c) => c.speciesId !== speciesId);
    this.rebuildSpeciesMap();
    if (sp) {
      this.addLog('god', `Removed species ${sp.name} and cleared its population.`);
    }
  }

  spawnSpeciesBatch(speciesId: string, count: number) {
    const sp = this.speciesMap.get(speciesId);
    if (!sp) return 0;
    const allowed = Math.max(0, this.env.carryingCapacityCap - this.cells.length);
    const toSpawn = Math.min(count, Math.max(1, allowed));
    let spawned = 0;
    for (let i = 0; i < toSpawn; i++) {
      if (this.cells.length >= this.env.carryingCapacityCap) break;
      const m = Math.max(6, sp.baseRadiusUm * 2);
      const x = m + this.rng.next() * Math.max(10, this.env.widthUm - m * 2);
      const y = m + this.rng.next() * Math.max(10, this.env.heightUm - m * 2);
      this.cells.push(this.createCell(sp, x, y));
      spawned++;
    }
    if (spawned > 0) {
      this.notifiedExtinct.delete(speciesId);
      this.addLog('god', `Inoculated +${spawned} ${sp.name} cells.`);
    }
    return spawned;
  }

  spawnAt(speciesId: string, x: number, y: number, count = 1, radiusUm = 8) {
    const sp = this.speciesMap.get(speciesId);
    if (!sp) return 0;
    let spawned = 0;
    for (let i = 0; i < count; i++) {
      if (this.cells.length >= this.env.carryingCapacityCap) break;
      const a = this.rng.next() * Math.PI * 2;
      const d = this.rng.next() * radiusUm;
      this.cells.push(this.createCell(sp, x + Math.cos(a) * d, y + Math.sin(a) * d));
      spawned++;
    }
    if (spawned > 0) this.notifiedExtinct.delete(speciesId);
    return spawned;
  }

  killSpecies(speciesId: string) {
    const sp = this.speciesMap.get(speciesId);
    let killed = 0;
    const survivors: Cell[] = [];
    for (const c of this.cells) {
      if (c.speciesId === speciesId) {
        this.releaseNecromass(c);
        this.kills.god_lyse++;
        killed++;
      } else {
        survivors.push(c);
      }
    }
    this.cells = survivors;
    if (sp && killed > 0) {
      this.addLog('god', `Lysed all ${killed} ${sp.name} cells (necromass recycled).`);
    }
  }

  // --- God Tool Brush Actions ---
  feedAt(x: number, y: number, radiusUm = 22, concentration = 6.5, silent = false) {
    const { cols, rows, nutrient } = this.fields;
    const cellW = this.env.widthUm / cols;
    const cellH = this.env.heightUm / rows;
    for (let r = 0; r < rows; r++) {
      for (let c = 0; c < cols; c++) {
        const cx = (c + 0.5) * cellW;
        const cy = (r + 0.5) * cellH;
        const dist = Math.hypot(cx - x, cy - y);
        if (dist <= radiusUm) {
          const w = Math.exp(-(dist * dist) / (2 * (radiusUm * 0.48) ** 2));
          const idx = r * cols + c;
          nutrient[idx] = Math.min(35, nutrient[idx] + concentration * w);
        }
      }
    }
    if (!silent) {
      this.spawnVisualEvent({
        x,
        y,
        type: 'toxin_pulse',
        color: '#10B981',
        maxAge: 0.45,
      });
    }
  }

  toxinAt(x: number, y: number, radiusUm = 20, amount = 5.0) {
    const { cols, rows, toxin } = this.fields;
    const cellW = this.env.widthUm / cols;
    const cellH = this.env.heightUm / rows;
    for (let r = 0; r < rows; r++) {
      for (let c = 0; c < cols; c++) {
        const cx = (c + 0.5) * cellW;
        const cy = (r + 0.5) * cellH;
        const dist = Math.hypot(cx - x, cy - y);
        if (dist <= radiusUm) {
          const w = Math.exp(-(dist * dist) / (2 * (radiusUm * 0.5) ** 2));
          const idx = r * cols + c;
          toxin[idx] = Math.min(28, toxin[idx] + amount * w);
        }
      }
    }
    this.spawnVisualEvent({
      x,
      y,
      type: 'toxin_pulse',
      color: '#F59E0B',
      maxAge: 0.45,
    });
  }

  heatAt(x: number, y: number, radiusUm = 26, deltaC = 14) {
    const { cols, rows, heatSpot } = this.fields;
    const cellW = this.env.widthUm / cols;
    const cellH = this.env.heightUm / rows;
    for (let r = 0; r < rows; r++) {
      for (let c = 0; c < cols; c++) {
        const cx = (c + 0.5) * cellW;
        const cy = (r + 0.5) * cellH;
        const dist = Math.hypot(cx - x, cy - y);
        if (dist <= radiusUm) {
          const w = Math.exp(-(dist * dist) / (2 * (radiusUm * 0.55) ** 2));
          const idx = r * cols + c;
          heatSpot[idx] = Math.min(48, heatSpot[idx] + deltaC * w);
        }
      }
    }
  }

  uvAt(x: number, y: number, radiusUm = 26, intensity = 0.25) {
    const survivors: Cell[] = [];
    for (const c of this.cells) {
      const dist = Math.hypot(c.x - x, c.y - y);
      if (dist <= radiusUm) {
        const sp = this.speciesMap.get(c.speciesId);
        if (sp) {
          const repair = sp.uvRepairFactor;
          const falloff = 1 - dist / radiusUm;
          c.dnaDamage = Math.min(1.5, c.dnaDamage + intensity * falloff * (1.15 - repair * 0.85));
          c.flashTimer = 0.14;
          // Immediate mutagenic opportunity
          if (this.rng.next() < 0.28 * falloff) {
            const { genome, mutated } = mutateGenome(c.genome, 0.45, 3, this.rng);
            if (mutated) {
              c.genome = genome;
              c.mutationCount++;
              this.totalMutations++;
              this.spawnVisualEvent({
                x: c.x,
                y: c.y,
                type: 'mutation',
                color: '#A78BFA',
                maxAge: 0.6,
              });
            }
          }
          if (c.dnaDamage >= 1.0) {
            this.handleDeath(c, 'uv_damage');
            continue;
          }
        }
      }
      survivors.push(c);
    }
    this.cells = survivors;
  }

  vortexAt(x: number, y: number, dx: number, dy: number, radiusUm = 36) {
    const { cols, rows, flowVx, flowVy } = this.fields;
    const cellW = this.env.widthUm / cols;
    const cellH = this.env.heightUm / rows;
    for (let r = 0; r < rows; r++) {
      for (let c = 0; c < cols; c++) {
        const cx = (c + 0.5) * cellW;
        const cy = (r + 0.5) * cellH;
        const dist = Math.hypot(cx - x, cy - y);
        if (dist <= radiusUm) {
          const w = Math.exp(-(dist * dist) / (2 * (radiusUm * 0.55) ** 2));
          const idx = r * cols + c;
          flowVx[idx] = Math.max(-42, Math.min(42, flowVx[idx] + dx * 1.4 * w));
          flowVy[idx] = Math.max(-42, Math.min(42, flowVy[idx] + dy * 1.4 * w));
        }
      }
    }
  }

  lyseAt(x: number, y: number, radiusUm = 18) {
    const survivors: Cell[] = [];
    for (const c of this.cells) {
      if (Math.hypot(c.x - x, c.y - y) <= radiusUm) {
        this.handleDeath(c, 'god_lyse');
      } else {
        survivors.push(c);
      }
    }
    this.cells = survivors;
  }

  // --- Global God Pulses ---
  feedPulse(amount = 8) {
    for (let i = 0; i < this.fields.nutrient.length; i++) {
      this.fields.nutrient[i] = Math.min(35, this.fields.nutrient[i] + amount);
    }
    this.addLog('god', `Global nutrient bolus dispensed (+${amount} mM glucose).`);
  }

  nutrientPurge() {
    this.fields.nutrient.fill(0.15);
    this.addLog('god', 'Purged medium nutrients (starvation test initiated).');
  }

  toxinPurge() {
    this.fields.toxin.fill(0);
    this.fields.heatSpot.fill(0);
    this.addLog('god', 'Flushed metabolic waste, bacteriocins, and thermal hotspots.');
  }

  antibioticShock(conc = 38) {
    this.env.antibioticUgMl = Math.min(100, conc);
    this.addLog('god', `Applied antibiotic shock: ${this.env.antibioticUgMl.toFixed(0)} μg/mL.`);
  }

  mutagenesisBurst() {
    let count = 0;
    for (const c of this.cells) {
      const { genome, mutated } = mutateGenome(c.genome, 0.55, 6, this.rng);
      if (mutated) {
        c.genome = genome;
        c.mutationCount++;
        c.flashTimer = 0.25;
        this.totalMutations++;
        count++;
      }
    }
    this.addLog('evolution', `UV mutagenesis burst altered genomes in ${count} cells.`);
  }

  cataclysmExtinction(fraction = 0.5) {
    let removed = 0;
    const survivors: Cell[] = [];
    for (const c of this.cells) {
      if (this.rng.next() < fraction) {
        this.releaseNecromass(c);
        this.kills.god_lyse++;
        removed++;
      } else {
        survivors.push(c);
      }
    }
    this.cells = survivors;
    this.addLog('god', `Extinction event eliminated ${removed} cells (~${Math.round(fraction * 100)}%).`);
  }

  clearDish() {
    this.cells = [];
    this.combatEvents = [];
    this.fields = createEmptyFields(GRID_COLS, GRID_ROWS, 2.5);
    this.addLog('god', 'Cleared micro-chamber of all living cells.');
  }

  // --- Single-Cell God Actions ---
  killCell(cellId: number) {
    const idx = this.cells.findIndex((c) => c.id === cellId);
    if (idx < 0) return false;
    const [cell] = this.cells.splice(idx, 1);
    this.handleDeath(cell, 'god_lyse');
    return true;
  }

  superchargeCell(cellId: number) {
    const c = this.cells.find((item) => item.id === cellId);
    if (!c) return false;
    c.energy = 1.5;
    c.health = 1.0;
    c.dnaDamage = 0;
    c.flashTimer = 0.3;
    return true;
  }

  mutateCell(cellId: number) {
    const c = this.cells.find((item) => item.id === cellId);
    if (!c) return false;
    const { genome } = mutateGenome(c.genome, 0.85, 8, this.rng);
    c.genome = genome;
    c.mutationCount++;
    this.totalMutations++;
    c.flashTimer = 0.35;
    this.spawnVisualEvent({
      x: c.x,
      y: c.y,
      type: 'mutation',
      color: '#A78BFA',
      maxAge: 0.7,
    });
    return true;
  }

  forceDivideCell(cellId: number): Cell | null {
    const c = this.cells.find((item) => item.id === cellId);
    if (!c || this.cells.length >= this.env.carryingCapacityCap) return null;
    const sp = this.speciesMap.get(c.speciesId);
    if (!sp) return null;
    return this.performDivision(c, sp, true);
  }

  private releaseNecromass(cell: Cell) {
    const nutrientRelease = Math.min(8, cell.mass * 0.045 + cell.energy * 0.6);
    splatField(
      this.fields.nutrient,
      this.fields.cols,
      this.fields.rows,
      cell.x,
      cell.y,
      this.env.widthUm,
      this.env.heightUm,
      nutrientRelease,
      0,
      35
    );
  }

  private handleDeath(cell: Cell, cause: CauseOfDeath) {
    this.kills[cause] = (this.kills[cause] ?? 0) + 1;
    if (cause !== 'phagocytosis') {
      this.releaseNecromass(cell);
    }
    const sp = this.speciesMap.get(cell.speciesId);
    this.spawnVisualEvent({
      x: cell.x,
      y: cell.y,
      type: 'lysis',
      color: cause === 'antibiotic' ? '#F43F5E' : cause === 'toxin' ? '#F59E0B' : sp?.color ?? '#94A3B8',
      maxAge: 0.55,
    });
  }

  private performDivision(parent: Cell, sp: SpeciesDef, forced = false): Cell | null {
    if (this.cells.length >= this.env.carryingCapacityCap) return null;
    const { genome: childGenome, mutated } = mutateGenome(
      parent.genome,
      this.env.mutationRate,
      this.env.uvFlux,
      this.rng
    );

    const birthMass = forced
      ? Math.max(cellMassFromRadius(sp.baseRadiusUm * 0.78), parent.mass * 0.52)
      : Math.max(cellMassFromRadius(sp.baseRadiusUm * parent.genome.radiusScale * 0.85), parent.mass * 0.5);
    const childRadius = radiusFromMass(birthMass);
    const splitAngle = parent.angle + Math.PI * 0.5 + (this.rng.next() - 0.5) * 0.6;
    const sep = childRadius * 1.15;

    parent.mass = birthMass;
    parent.birthMass = birthMass;
    parent.radius = radiusFromMass(birthMass);
    parent.addedMass = 0;
    parent.energy = Math.max(0.45, parent.energy * 0.58);
    parent.offspring++;
    parent.flashTimer = 0.22;

    const child = this.createCell(sp, parent.x + Math.cos(splitAngle) * sep, parent.y + Math.sin(splitAngle) * sep, {
      parentId: parent.id,
      generation: parent.generation + 1,
      genome: childGenome,
      mutationCount: parent.mutationCount + (mutated ? 1 : 0),
      radius: childRadius,
      energy: Math.max(0.55, parent.energy),
    });

    parent.x = Math.max(parent.radius, Math.min(this.env.widthUm - parent.radius, parent.x - Math.cos(splitAngle) * sep * 0.4));
    parent.y = Math.max(parent.radius, Math.min(this.env.heightUm - parent.radius, parent.y - Math.sin(splitAngle) * sep * 0.4));

    this.cells.push(child);
    this.totalBirths++;
    if (mutated) {
      this.totalMutations++;
      this.spawnVisualEvent({
        x: child.x,
        y: child.y,
        type: 'mutation',
        color: '#38BDF8',
        maxAge: 0.5,
      });
    } else {
      this.spawnVisualEvent({
        x: (parent.x + child.x) * 0.5,
        y: (parent.y + child.y) * 0.5,
        type: 'division',
        color: sp.color,
        maxAge: 0.38,
      });
    }

    return child;
  }

  /**
   * Main simulation tick (dt in seconds, typically 0.016 - 0.05s).
   */
  step(rawDt: number) {
    const dt = Math.max(0.004, Math.min(0.06, rawDt));
    this.simTime += dt;

    const { widthUm, heightUm, boundary } = this.env;
    const isPeriodic = boundary === 'periodic';
    const { cols, rows } = this.fields;

    // 1. Chemostat continuous nutrient drip
    if (this.env.chemostatFeedRate > 0) {
      const add = this.env.chemostatFeedRate * dt;
      for (let i = 0; i < this.fields.nutrient.length; i++) {
        this.fields.nutrient[i] = Math.min(35, this.fields.nutrient[i] + add);
      }
    }

    // 2. Fick's 2nd Law reaction-diffusion & flow/heat decay
    const tempRatio = Math.max(0.25, (this.env.temperatureC + 273.15) / 298.15);
    const viscRatio = 1.0 / Math.max(0.35, waterViscosityMPaS(this.env.temperatureC));
    const diffScale = tempRatio * viscRatio;

    this.fields.nutrient = diffuseFieldStep(this.fields.nutrient, cols, rows, 0.85 * diffScale, dt, 0.002, isPeriodic);
    this.fields.toxin = diffuseFieldStep(this.fields.toxin, cols, rows, 0.65 * diffScale, dt, 0.085, isPeriodic);
    this.fields.heatSpot = diffuseFieldStep(this.fields.heatSpot, cols, rows, 0.7, dt, 0.22, isPeriodic);
    const flowDecay = Math.max(0, 1 - 1.1 * dt);
    for (let i = 0; i < this.fields.flowVx.length; i++) {
      this.fields.flowVx[i] *= flowDecay;
      this.fields.flowVy[i] *= flowDecay;
    }

    // Update ambient visual events
    this.combatEvents = this.combatEvents.filter((ev) => {
      ev.age += dt;
      return ev.age < ev.maxAge;
    });

    // 3. Spatial Hash Grid for O(N) neighbor / predation / T6SS / repulsion queries
    const bucketSize = 18;
    const gridW = Math.max(1, Math.ceil(widthUm / bucketSize));
    const gridH = Math.max(1, Math.ceil(heightUm / bucketSize));
    const buckets = new Map<number, number[]>();
    for (let i = 0; i < this.cells.length; i++) {
      const c = this.cells[i];
      const bx = Math.max(0, Math.min(gridW - 1, Math.floor(c.x / bucketSize)));
      const by = Math.max(0, Math.min(gridH - 1, Math.floor(c.y / bucketSize)));
      const key = by * gridW + bx;
      let list = buckets.get(key);
      if (!list) {
        list = [];
        buckets.set(key, list);
      }
      list.push(i);
    }

    const deadSet = new Set<number>();
    const pendingDivisions: Array<{ cell: Cell; sp: SpeciesDef }> = [];
    const globalFlowX = Math.cos(this.env.flowAngleRad) * this.env.flowSpeedUmS;
    const globalFlowY = Math.sin(this.env.flowAngleRad) * this.env.flowSpeedUmS;
    const envO2 = this.env.oxygenPct;

    // 4. Per-cell biophysics, chemotaxis, metabolism, combat, fission
    for (let i = 0; i < this.cells.length; i++) {
      if (deadSet.has(i)) continue;
      const cell = this.cells[i];
      const sp = this.speciesMap.get(cell.speciesId);
      if (!sp) {
        deadSet.add(i);
        continue;
      }

      cell.age += dt;
      cell.attackCooldown = Math.max(0, cell.attackCooldown - dt);
      cell.vacuoleTimer = Math.max(0, cell.vacuoleTimer - dt);
      cell.flashTimer = Math.max(0, cell.flashTimer - dt);

      // Local environment conditions
      const localHeat = sampleField(this.fields.heatSpot, cols, rows, cell.x, cell.y, widthUm, heightUm);
      const localTemp = this.env.temperatureC + localHeat;
      const localNutrient = sampleField(this.fields.nutrient, cols, rows, cell.x, cell.y, widthUm, heightUm);
      const localToxin = sampleField(this.fields.toxin, cols, rows, cell.x, cell.y, widthUm, heightUm);
      const localFlowX = sampleField(this.fields.flowVx, cols, rows, cell.x, cell.y, widthUm, heightUm) + globalFlowX;
      const localFlowY = sampleField(this.fields.flowVy, cols, rows, cell.x, cell.y, widthUm, heightUm) + globalFlowY;

      // Cardinal curves
      const tempRes = ratkowskyGrowthFactor(
        localTemp,
        sp.tempMin + cell.genome.tempOptShift * 0.5,
        sp.tempOpt + cell.genome.tempOptShift,
        sp.tempMax + cell.genome.tempOptShift * 0.8
      );
      const phRes = rossoPhFactor(
        this.env.ph,
        sp.phMin + cell.genome.phOptShift * 0.4,
        sp.phOpt + cell.genome.phOptShift,
        sp.phMax + cell.genome.phOptShift * 0.4
      );
      const o2Res = oxygenFactor(envO2, sp.oxygenProfile);
      const salRes = salinityFactor(this.env.salinityPct, sp.salinityOpt, sp.salinityTolerance);
      const envGrowthFactor = tempRes.growth * phRes.factor * o2Res.factor * salRes.factor;

      // Surface-area-to-volume ratio uptake modifier
      const saV = surfaceToVolumeRatio(cell.radius);
      const savBoost = Math.pow(saV / surfaceToVolumeRatio(sp.baseRadiusUm), 0.35);

      // Nutrient uptake (Monod kinetics)
      let energyGain = 0;
      const rawMonod = monodUptake(
        localNutrient,
        sp.vMax * cell.genome.vMaxScale * savBoost,
        sp.ks
      );
      const uptake = rawMonod * Math.max(0.05, envGrowthFactor) * dt;
      if (uptake > 0 && localNutrient > 0.01) {
        const consumed = Math.min(localNutrient * 0.65, uptake * 0.85);
        splatField(
          this.fields.nutrient,
          cols,
          rows,
          cell.x,
          cell.y,
          widthUm,
          heightUm,
          -consumed,
          0,
          35
        );
        energyGain += consumed * sp.yieldCoeff;
      }

      // Phototrophic carbon fixation (Haldane light curve)
      if (sp.guild === 'phototroph' && sp.photoMaxRate > 0) {
        const lightF = haldaneLightFactor(this.env.lightPct, 68);
        energyGain += sp.photoMaxRate * lightF * Math.max(0.08, tempRes.growth * phRes.factor) * dt * 0.52;
      }

      // Basal maintenance cost (Kleiber-like scaling)
      const maint = basalMaintenance(cell.mass, sp.maintenanceCost) * (0.45 + 0.55 * Math.max(0.15, tempRes.growth)) * dt * 0.032;
      cell.energy = Math.max(0, Math.min(1.6, cell.energy + energyGain * 0.42 - maint));

      // Secretion of bacteriocins & waste
      if (sp.toxinEmission > 0 && cell.energy > 0.25) {
        const emit = sp.toxinEmission * cell.genome.toxinScale * dt * 0.38;
        splatField(this.fields.toxin, cols, rows, cell.x, cell.y, widthUm, heightUm, emit, 0, 28);
      }

      // Metabolic growth -> Adder biomass accumulation
      const replMult = this.env.globalReplicationRate * sp.replicationMultiplier;
      if (cell.energy > 0.52 && envGrowthFactor > 0.06) {
        const biomassRate = Math.min(energyGain * 1.1 + 0.015 * dt, 0.55 * dt) * replMult * sp.yieldCoeff;
        const dm = Math.max(0, biomassRate * cell.birthMass * 0.28);
        cell.mass += dm;
        cell.addedMass += dm;
        cell.radius = Math.min(sp.baseRadiusUm * cell.genome.radiusScale * 1.65, radiusFromMass(cell.mass));
        cell.energy = Math.max(0.28, cell.energy - dm / Math.max(0.5, cell.birthMass) * 0.24);
      }

      // Environmental stress & death checks
      let fatalCause: CauseOfDeath | null = null;

      if (tempRes.heatStress > 0) {
        cell.health -= tempRes.heatStress * dt * 0.65;
        if (cell.health <= 0) fatalCause = 'thermal';
      }
      if (!fatalCause && phRes.stress > 0) {
        cell.health -= phRes.stress * dt * 0.45;
        if (cell.health <= 0) fatalCause = 'ph_stress';
      }
      if (!fatalCause && salRes.stress > 0) {
        cell.health -= salRes.stress * dt * 0.42;
        if (cell.health <= 0) fatalCause = 'osmotic';
      }
      if (!fatalCause && o2Res.stress > 0) {
        cell.health -= o2Res.stress * dt * 0.45;
        if (cell.health <= 0) fatalCause = 'oxygen';
      }
      if (!fatalCause && localToxin > 0.25) {
        const vuln = Math.max(0.05, 1 - sp.toxinImmunity);
        const dmg = (localToxin - 0.2) * vuln * 0.14 * dt;
        cell.health -= dmg;
        if (cell.health <= 0) fatalCause = 'toxin';
      }
      if (!fatalCause && this.env.antibioticUgMl > 0.2) {
        const abDmg = antibioticDamageRate(
          this.env.antibioticUgMl,
          sp.baseMicUgMl,
          cell.genome.micScale
        );
        cell.health -= abDmg * dt;
        if (cell.health <= 0) fatalCause = 'antibiotic';
      }
      if (!fatalCause && this.env.uvFlux > 0.05) {
        const uvDmg = this.env.uvFlux * 0.045 * (1.08 - sp.uvRepairFactor * 0.92) * dt;
        cell.dnaDamage += uvDmg;
        if (cell.dnaDamage >= 1.0) fatalCause = 'uv_damage';
      } else if (cell.dnaDamage > 0) {
        // Active DNA repair when UV is low
        cell.dnaDamage = Math.max(0, cell.dnaDamage - sp.uvRepairFactor * 0.03 * dt);
      }

      if (!fatalCause && cell.energy <= 0.01) {
        cell.health -= 0.18 * dt;
        if (cell.health <= 0) fatalCause = 'starvation';
      }

      // Passive membrane repair when healthy and fed
      if (!fatalCause && cell.energy > 0.6 && cell.health < 1.0) {
        cell.health = Math.min(1.0, cell.health + 0.08 * dt);
      }

      // Natural senescence at very old age
      if (!fatalCause && cell.age > 240 && this.rng.next() < 0.002 * dt) {
        fatalCause = 'senescence';
      }

      if (fatalCause) {
        deadSet.add(i);
        this.handleDeath(cell, fatalCause);
        continue;
      }

      // --- Neighbor Scan: Chemotaxis Prey Steering, Combat, Elastic Repulsion ---
      const bx = Math.max(0, Math.min(gridW - 1, Math.floor(cell.x / bucketSize)));
      const by = Math.max(0, Math.min(gridH - 1, Math.floor(cell.y / bucketSize)));

      let preyVecX = 0;
      let preyVecY = 0;
      let preyDistBest = 46;
      let repX = 0;
      let repY = 0;

      for (let oy = -1; oy <= 1; oy++) {
        for (let ox = -1; ox <= 1; ox++) {
          const nb = buckets.get((by + oy) * gridW + (bx + ox));
          if (!nb) continue;
          for (const j of nb) {
            if (j === i || deadSet.has(j)) continue;
            const other = this.cells[j];
            const otherSp = this.speciesMap.get(other.speciesId);
            if (!otherSp) continue;

            const dx = other.x - cell.x;
            const dy = other.y - cell.y;
            const dist = Math.hypot(dx, dy);
            const contactDist = cell.radius + other.radius;

            // Predator sensing nearby prey
            if (
              (sp.warfare === 'phagocytosis' || sp.warfare === 'hybrid') &&
              dist < preyDistBest &&
              canPhagocytose(cell, sp, other, otherSp)
            ) {
              preyDistBest = dist;
              preyVecX = dx / Math.max(0.1, dist);
              preyVecY = dy / Math.max(0.1, dist);
            }

            // Soft steric overlap repulsion
            if (dist < contactDist && dist > 0.01) {
              const overlap = contactDist - dist;
              const nx = dx / dist;
              const ny = dy / dist;
              repX -= nx * overlap * 16;
              repY -= ny * overlap * 16;

              // --- Warfare Execution ---
              if (cell.attackCooldown <= 0 && cell.energy > 0.15) {
                if (canPhagocytose(cell, sp, other, otherSp) && dist < contactDist * 0.92) {
                  // Engulf prey! Transfer biomass + energy directly (law of conservation!)
                  const gainMass = other.mass * 0.42;
                  cell.mass += gainMass * 0.55;
                  cell.addedMass += gainMass * 0.55;
                  cell.radius = Math.min(sp.baseRadiusUm * cell.genome.radiusScale * 1.7, radiusFromMass(cell.mass));
                  cell.energy = Math.min(1.6, cell.energy + 0.55);
                  cell.kills++;
                  cell.vacuoleTimer = 2.0;
                  cell.attackCooldown = 1.6;
                  deadSet.add(j);
                  this.handleDeath(other, 'phagocytosis');
                  this.spawnVisualEvent({
                    x: cell.x,
                    y: cell.y,
                    targetX: other.x,
                    targetY: other.y,
                    type: 'phagocytosis',
                    color: sp.color,
                    maxAge: 0.55,
                  });
                } else if (
                  (sp.warfare === 't6ss' || sp.warfare === 'hybrid') &&
                  cell.speciesId !== other.speciesId &&
                  dist < contactDist * 1.15
                ) {
                  // Type VI Secretion System contact spear!
                  const dmg = t6ssDamage(cell, sp, other, otherSp) * 0.62;
                  other.health -= dmg;
                  other.flashTimer = 0.2;
                  cell.attackCooldown = 1.05;
                  this.spawnVisualEvent({
                    x: cell.x,
                    y: cell.y,
                    targetX: other.x,
                    targetY: other.y,
                    type: 't6ss',
                    color: sp.accentColor,
                    maxAge: 0.25,
                  });
                  if (other.health <= 0) {
                    cell.kills++;
                    cell.energy = Math.min(1.6, cell.energy + 0.28);
                    deadSet.add(j);
                    this.handleDeath(other, 't6ss');
                  }
                }
              }
            }
          }
        }
      }

      // --- Chemotaxis (Nutrient Gradient Sensing & Run-and-Tumble) ---
      const senseDist = Math.max(8, cell.radius * 3.5);
      const nRight = sampleField(this.fields.nutrient, cols, rows, cell.x + senseDist, cell.y, widthUm, heightUm);
      const nLeft = sampleField(this.fields.nutrient, cols, rows, cell.x - senseDist, cell.y, widthUm, heightUm);
      const nDown = sampleField(this.fields.nutrient, cols, rows, cell.x, cell.y + senseDist, widthUm, heightUm);
      const nUp = sampleField(this.fields.nutrient, cols, rows, cell.x, cell.y - senseDist, widthUm, heightUm);
      const gradX = (nRight - nLeft) / (2 * senseDist);
      const gradY = (nDown - nUp) / (2 * senseDist);

      const tRight = sampleField(this.fields.toxin, cols, rows, cell.x + senseDist, cell.y, widthUm, heightUm);
      const tLeft = sampleField(this.fields.toxin, cols, rows, cell.x - senseDist, cell.y, widthUm, heightUm);
      const tDown = sampleField(this.fields.toxin, cols, rows, cell.x, cell.y + senseDist, widthUm, heightUm);
      const tUp = sampleField(this.fields.toxin, cols, rows, cell.x, cell.y - senseDist, widthUm, heightUm);
      const toxAvoidX = (1 - sp.toxinImmunity) * ((tLeft - tRight) / (2 * senseDist));
      const toxAvoidY = (1 - sp.toxinImmunity) * ((tUp - tDown) / (2 * senseDist));

      const chemoGain = sp.chemotaxisGain * cell.genome.chemotaxisScale;
      let targetAngle = cell.angle;

      // Rotational Brownian diffusion
      const Dr = rotationalDiffusion(localTemp, cell.radius);
      const rotNoise = this.rng.gaussian() * Math.sqrt(Math.max(0.01, 2 * Math.min(2.2, Dr * 2.5) * dt));
      cell.angle += rotNoise;

      if (preyDistBest < 46 && (preyVecX !== 0 || preyVecY !== 0)) {
        targetAngle = Math.atan2(preyVecY, preyVecX);
        cell.isTumbling = false;
      } else {
        const biasX = (gradX + toxAvoidX * 1.4) * chemoGain;
        const biasY = (gradY + toxAvoidY * 1.4) * chemoGain;
        const mag = Math.hypot(biasX, biasY);

        cell.tumbleTimer -= dt;
        if (cell.tumbleTimer <= 0) {
          cell.isTumbling = !cell.isTumbling;
          // Extend run if swimming up a favorable gradient (Berg & Purcell mechanism)
          const align = mag > 0.01 ? (Math.cos(cell.angle) * biasX + Math.sin(cell.angle) * biasY) / mag : 0;
          cell.tumbleTimer = cell.isTumbling
            ? 0.14 + this.rng.next() * 0.22
            : Math.max(0.35, 0.9 + align * 1.2 + this.rng.next() * 1.1);
          if (cell.isTumbling) {
            cell.angle += (this.rng.next() - 0.5) * Math.PI * 1.3;
          }
        }
        if (mag > 0.025) {
          targetAngle = Math.atan2(biasY, biasX);
        }
      }

      // Smooth steering turn toward target angle
      let dAngle = targetAngle - cell.angle;
      while (dAngle > Math.PI) dAngle -= Math.PI * 2;
      while (dAngle < -Math.PI) dAngle += Math.PI * 2;
      cell.angle += dAngle * Math.min(1, 3.6 * dt);

      // Stokes-Einstein translational Brownian kick
      const Dt = stokesEinsteinDiffusion(localTemp, cell.radius);
      const brownianSigma = Math.sqrt(Math.max(0.01, 2 * Math.min(18, Dt * 24) * dt));
      const bxNoise = this.rng.gaussian() * brownianSigma;
      const byNoise = this.rng.gaussian() * brownianSigma;

      // Active swimming speed modulated by viscosity, energy & tumble state
      const speedMod = (cell.isTumbling ? 0.22 : 1.0) * (0.4 + 0.6 * Math.min(1, cell.energy)) * Math.min(1.3, 0.6 + 0.4 * viscRatio);
      const activeSpeed = sp.baseSpeedUmS * cell.genome.speedScale * speedMod;
      cell.swimPhase += dt * (4 + activeSpeed * 0.65);

      cell.vx = Math.cos(cell.angle) * activeSpeed + localFlowX + repX;
      cell.vy = Math.sin(cell.angle) * activeSpeed + localFlowY + repY;

      cell.x += cell.vx * dt + bxNoise;
      cell.y += cell.vy * dt + byNoise;

      // Boundary physics
      if (isPeriodic) {
        if (cell.x < 0) cell.x += widthUm;
        if (cell.x >= widthUm) cell.x -= widthUm;
        if (cell.y < 0) cell.y += heightUm;
        if (cell.y >= heightUm) cell.y -= heightUm;
      } else {
        const margin = cell.radius;
        if (cell.x < margin) {
          cell.x = margin;
          cell.angle = Math.PI - cell.angle + (this.rng.next() - 0.5) * 0.25;
          if (boundary === 'agar') cell.energy = Math.min(1.6, cell.energy + 0.015 * dt);
        } else if (cell.x > widthUm - margin) {
          cell.x = widthUm - margin;
          cell.angle = Math.PI - cell.angle + (this.rng.next() - 0.5) * 0.25;
          if (boundary === 'agar') cell.energy = Math.min(1.6, cell.energy + 0.015 * dt);
        }
        if (cell.y < margin) {
          cell.y = margin;
          cell.angle = -cell.angle + (this.rng.next() - 0.5) * 0.25;
          if (boundary === 'agar') cell.energy = Math.min(1.6, cell.energy + 0.015 * dt);
        } else if (cell.y > heightUm - margin) {
          cell.y = heightUm - margin;
          cell.angle = -cell.angle + (this.rng.next() - 0.5) * 0.25;
          if (boundary === 'agar') cell.energy = Math.min(1.6, cell.energy + 0.015 * dt);
        }
      }

      // Update motion trail
      const lastT = cell.trail[cell.trail.length - 1];
      if (!lastT || Math.hypot(cell.x - lastT.x, cell.y - lastT.y) > 2.2) {
        cell.trail.push({ x: cell.x, y: cell.y });
        if (cell.trail.length > MAX_TRAIL_LEN) cell.trail.shift();
      }

      // --- Adder Model Binary Fission Check ---
      if (shouldDivideAdder(cell.addedMass, cell.birthMass, sp.adderDeltaFraction, cell.energy)) {
        pendingDivisions.push({ cell, sp });
      }
    }

    // Remove dead cells
    if (deadSet.size > 0) {
      this.cells = this.cells.filter((_, idx) => !deadSet.has(idx));
    }

    // Execute queued divisions (respecting carrying capacity cap)
    for (const d of pendingDivisions) {
      if (this.cells.length >= this.env.carryingCapacityCap) break;
      this.performDivision(d.cell, d.sp);
    }

    // Record telemetry every ~1.0 simulated second
    if (this.simTime - this.lastTelemetryTime >= 1.0) {
      this.recordTelemetry();
    }
  }

  recordTelemetry() {
    this.lastTelemetryTime = this.simTime;
    const counts = this.getSpeciesCounts();
    let totalBiomassPg = 0;
    let sumMic = 0;
    let sumSpeed = 0;
    let sumDefense = 0;
    let sumGen = 0;

    for (const c of this.cells) {
      totalBiomassPg += c.mass;
      sumMic += c.genome.micScale;
      sumSpeed += c.genome.speedScale;
      sumDefense += c.genome.defenseScale;
      sumGen += c.generation;
    }

    const totalCells = this.cells.length;
    const nField = this.fields.nutrient.length || 1;
    let sumNut = 0;
    let sumTox = 0;
    for (let i = 0; i < nField; i++) {
      sumNut += this.fields.nutrient[i];
      sumTox += this.fields.toxin[i];
    }

    const div = computeDiversityIndices(counts);
    this.telemetry.push({
      time: Number(this.simTime.toFixed(1)),
      counts,
      totalCells,
      totalBiomassPg: Number(totalBiomassPg.toFixed(1)),
      meanNutrient: Number((sumNut / nField).toFixed(2)),
      meanToxin: Number((sumTox / nField).toFixed(2)),
      shannonH: div.shannonH,
      simpsonD: div.simpsonD,
      meanMicScale: totalCells > 0 ? Number((sumMic / totalCells).toFixed(3)) : 1,
      meanSpeedScale: totalCells > 0 ? Number((sumSpeed / totalCells).toFixed(3)) : 1,
      meanDefenseScale: totalCells > 0 ? Number((sumDefense / totalCells).toFixed(3)) : 1,
      meanGeneration: totalCells > 0 ? Number((sumGen / totalCells).toFixed(2)) : 0,
    });

    if (this.telemetry.length > MAX_TELEMETRY) {
      // Decimate oldest half smoothly so long runs preserve history
      this.telemetry.shift();
    }

    // Track extinction notices
    for (const sp of this.species) {
      if ((counts[sp.id] ?? 0) === 0 && !this.notifiedExtinct.has(sp.id) && this.simTime > 4) {
        this.notifiedExtinct.add(sp.id);
        this.addLog('extinction', `${sp.name} went extinct in the chamber at t = ${this.simTime.toFixed(1)}s.`);
      }
    }
  }

  toSnapshot(id: string, name: string, notes = ''): SimulationSnapshot {
    return {
      version: 1,
      id,
      name,
      notes,
      savedAt: new Date().toISOString(),
      simTime: this.simTime,
      nextCellId: this.nextCellId,
      nextEventId: this.nextEventId,
      rngState: this.rng.getState(),
      totalBirths: this.totalBirths,
      totalMutations: this.totalMutations,
      kills: { ...this.kills },
      env: { ...this.env },
      species: this.species.map((s) => ({ ...s })),
      // Round cell coordinates slightly for compact storage without losing physical accuracy
      cells: this.cells.map((c) => ({
        ...c,
        x: Math.round(c.x * 100) / 100,
        y: Math.round(c.y * 100) / 100,
        trail: c.trail.slice(-4),
        genome: { ...c.genome },
      })),
      fields: {
        cols: this.fields.cols,
        rows: this.fields.rows,
        nutrient: this.fields.nutrient.map((v) => Math.round(v * 100) / 100),
        toxin: this.fields.toxin.map((v) => Math.round(v * 100) / 100),
        flowVx: this.fields.flowVx.map((v) => Math.round(v * 100) / 100),
        flowVy: this.fields.flowVy.map((v) => Math.round(v * 100) / 100),
        heatSpot: this.fields.heatSpot.map((v) => Math.round(v * 100) / 100),
      },
      telemetry: this.telemetry.slice(-MAX_TELEMETRY),
      logs: this.logs.slice(0, MAX_LOGS),
      optics: this.optics,
      overlays: { ...this.overlays },
    };
  }

  loadSnapshot(snap: SimulationSnapshot) {
    this.env = { ...DEFAULT_ENVIRONMENT, ...snap.env };
    this.species = snap.species.map((s) => ({ ...s }));
    this.rebuildSpeciesMap();
    this.cells = snap.cells.map((c) => ({
      ...c,
      genome: { ...defaultGenome(), ...c.genome },
      trail: Array.isArray(c.trail) ? c.trail.map((p) => ({ ...p })) : [{ x: c.x, y: c.y }],
    }));
    const n = (snap.fields?.cols || GRID_COLS) * (snap.fields?.rows || GRID_ROWS);
    this.fields = {
      cols: snap.fields?.cols || GRID_COLS,
      rows: snap.fields?.rows || GRID_ROWS,
      nutrient: snap.fields?.nutrient?.length === n ? [...snap.fields.nutrient] : new Array(n).fill(4),
      toxin: snap.fields?.toxin?.length === n ? [...snap.fields.toxin] : new Array(n).fill(0),
      flowVx: snap.fields?.flowVx?.length === n ? [...snap.fields.flowVx] : new Array(n).fill(0),
      flowVy: snap.fields?.flowVy?.length === n ? [...snap.fields.flowVy] : new Array(n).fill(0),
      heatSpot: snap.fields?.heatSpot?.length === n ? [...snap.fields.heatSpot] : new Array(n).fill(0),
    };
    this.simTime = snap.simTime || 0;
    this.nextCellId = Math.max(1, snap.nextCellId || this.cells.length + 1);
    this.nextEventId = Math.max(1, snap.nextEventId || 1);
    this.rng.setState(snap.rngState || 20261226);
    this.totalBirths = snap.totalBirths || 0;
    this.totalMutations = snap.totalMutations || 0;
    this.kills = { ...emptyKillStats(), ...(snap.kills || {}) };
    this.telemetry = Array.isArray(snap.telemetry) ? snap.telemetry.map((t) => ({ ...t })) : [];
    this.logs = Array.isArray(snap.logs) ? snap.logs.map((l) => ({ ...l })) : [];
    this.combatEvents = [];
    this.optics = snap.optics || 'darkfield';
    this.overlays = {
      nutrient: snap.overlays?.nutrient ?? true,
      toxin: snap.overlays?.toxin ?? true,
      flow: snap.overlays?.flow ?? false,
      trails: snap.overlays?.trails ?? false,
      grid: snap.overlays?.grid ?? true,
      events: snap.overlays?.events ?? true,
    };
    this.lastTelemetryTime = this.telemetry.length > 0 ? this.telemetry[this.telemetry.length - 1].time : -1;
    this.notifiedExtinct.clear();
  }
}
