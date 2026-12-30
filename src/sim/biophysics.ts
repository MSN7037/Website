import type {
  CauseOfDeath,
  Cell,
  CellGenome,
  EnvironmentParams,
  KillStats,
  OxygenProfile,
  SpeciesDef,
} from './types';

// Boltzmann constant in pN*um/K
export const KB_T_SCALE = 0.01380649; // kB * 1e21 (pN * nm / K) -> converted cleanly below

/** Deterministic Mulberry32 PRNG */
export function createRng(initialSeed: number) {
  let state = initialSeed >>> 0;
  return {
    next(): number {
      state = (state + 0x6d2b79f5) >>> 0;
      let t = state;
      t = Math.imul(t ^ (t >>> 15), t | 1);
      t ^= t + Math.imul(t ^ (t >>> 7), t | 61);
      return ((t ^ (t >>> 14)) >>> 0) / 4294967296;
    },
    getState(): number {
      return state >>> 0;
    },
    setState(s: number) {
      state = s >>> 0;
    },
    gaussian(): number {
      const u1 = Math.max(1e-7, this.next());
      const u2 = this.next();
      return Math.sqrt(-2 * Math.log(u1)) * Math.cos(2 * Math.PI * u2);
    },
  };
}

/**
 * Water dynamic viscosity eta(T) in mPa*s (cP) using Andrade/VFT empirical fit.
 * Valid 0 - 100 C. At 20 C -> ~1.002 mPa*s; at 37 C -> ~0.691 mPa*s.
 */
export function waterViscosityMPaS(tempC: number): number {
  const T = Math.max(0, Math.min(95, tempC)) + 273.15;
  const A = 0.02414;
  const B = 247.8;
  const C = 140.0;
  return A * Math.pow(10, B / (T - C));
}

/**
 * Stokes-Einstein translational diffusion coefficient D = kB*T / (6*pi*eta*r)
 * Returns value in um^2 / s.
 */
export function stokesEinsteinDiffusion(tempC: number, radiusUm: number): number {
  const T = Math.max(273.15, tempC + 273.15);
  const etaPaS = waterViscosityMPaS(tempC) * 1e-3;
  const rMeters = Math.max(0.4e-6, radiusUm * 1e-6);
  const kB = 1.380649e-23;
  const D_m2s = (kB * T) / (6 * Math.PI * etaPaS * rMeters);
  return D_m2s * 1e12; // convert m^2/s to um^2/s
}

/**
 * Rotational diffusion Dr = kB*T / (8*pi*eta*r^3) in rad^2 / s
 */
export function rotationalDiffusion(tempC: number, radiusUm: number): number {
  const T = Math.max(273.15, tempC + 273.15);
  const etaPaS = waterViscosityMPaS(tempC) * 1e-3;
  const rMeters = Math.max(0.4e-6, radiusUm * 1e-6);
  const kB = 1.380649e-23;
  return (kB * T) / (8 * Math.PI * etaPaS * rMeters * rMeters * rMeters);
}

/**
 * Cell volume in um^3 assuming spherical equivalent, and biomass in pg (density ~1.1 pg/um^3).
 */
export function cellMassFromRadius(radiusUm: number): number {
  const r = Math.max(0.4, radiusUm);
  const density = 1.1; // pg / um^3 (standard wet bacterial/protist buoyant density)
  return (4 / 3) * Math.PI * r * r * r * density;
}

/**
 * Radius (um) from cell mass (pg).
 */
export function radiusFromMass(massPg: number): number {
  const density = 1.1;
  return Math.cbrt((3 * Math.max(0.2, massPg)) / (4 * Math.PI * density));
}

/**
 * Surface-area-to-volume ratio (3 / r) in um^-1.
 */
export function surfaceToVolumeRatio(radiusUm: number): number {
  return 3 / Math.max(0.4, radiusUm);
}

/**
 * Ratkowsky (1983) extended square-root cardinal temperature growth model.
 * Normalized to [0, 1] at optimum temperature, returns negative damage signal outside [Tmin, Tmax].
 */
export function ratkowskyGrowthFactor(
  tempC: number,
  tMin: number,
  tOpt: number,
  tMax: number
): { growth: number; heatStress: number; coldStress: number } {
  const safeMax = Math.max(tOpt + 1, tMax);
  const safeMin = Math.min(tOpt - 1, tMin);

  if (tempC >= safeMax) {
    const excess = tempC - safeMax;
    return {
      growth: 0,
      heatStress: Math.min(1.5, 0.25 + excess * 0.08),
      coldStress: 0,
    };
  }
  if (tempC <= safeMin) {
    const deficit = safeMin - tempC;
    return {
      growth: 0.02, // dormancy / cryostasis instead of instant death
      heatStress: 0,
      coldStress: Math.min(0.6, deficit * 0.03),
    };
  }

  const c = 0.28;
  const raw = (t: number) =>
    Math.max(0, (t - safeMin) * (1 - Math.exp(c * (t - safeMax))));
  const optVal = Math.max(1e-6, raw(tOpt));
  const sqRatio = raw(tempC) / optVal;
  const growth = Math.max(0, Math.min(1.05, sqRatio * sqRatio));

  return { growth, heatStress: 0, coldStress: 0 };
}

/**
 * Rosso et al. (1995) Cardinal pH Model (CPM).
 * Returns normalized factor [0, 1] and acid/alkaline membrane stress.
 */
export function rossoPhFactor(
  ph: number,
  phMin: number,
  phOpt: number,
  phMax: number
): { factor: number; stress: number } {
  if (ph <= phMin) {
    return { factor: 0, stress: Math.min(1.2, 0.15 + (phMin - ph) * 0.28) };
  }
  if (ph >= phMax) {
    return { factor: 0, stress: Math.min(1.2, 0.15 + (ph - phMax) * 0.28) };
  }
  const num = (ph - phMin) * (ph - phMax);
  const den =
    num - (ph - phOpt) * (ph - phOpt);
  if (Math.abs(den) < 1e-8) return { factor: 0, stress: 0 };
  const factor = Math.max(0, Math.min(1, num / den));
  return { factor, stress: 0 };
}

/**
 * Dissolved oxygen affinity & ROS toxicity model.
 */
export function oxygenFactor(
  oxygenPct: number,
  profile: OxygenProfile
): { factor: number; stress: number } {
  const o2 = Math.max(0, Math.min(100, oxygenPct));
  if (profile === 'aerobe') {
    const uptake = o2 / (8 + o2);
    const stress = o2 < 5 ? (5 - o2) * 0.12 : o2 > 92 ? (o2 - 92) * 0.025 : 0;
    return { factor: Math.max(0.05, uptake * 1.15), stress };
  }
  if (profile === 'facultative') {
    // Aerobic respiration yields higher ATP; anaerobic fermentation still viable at lower rate
    const factor = 0.58 + 0.42 * (o2 / (12 + o2));
    const stress = o2 > 96 ? (o2 - 96) * 0.015 : 0;
    return { factor, stress };
  }
  // Obligate anaerobe: inhibited and damaged by molecular oxygen (ROS)
  const factor = Math.exp(-o2 / 14);
  const stress = o2 > 18 ? (o2 - 18) * 0.018 : 0;
  return { factor: Math.max(0.02, factor), stress };
}

/**
 * Haldane photo-inhibition curve for phototrophic species.
 */
export function haldaneLightFactor(lightPct: number, optLight = 65): number {
  const I = Math.max(0, lightPct);
  if (I <= 0) return 0;
  const kS = 18;
  const kI = (optLight * optLight) / kS;
  const raw = (x: number) => x / (kS + x + (x * x) / kI);
  return Math.max(0, Math.min(1.05, raw(I) / Math.max(1e-6, raw(optLight))));
}

/**
 * Osmotic salinity stress curve (% NaCl).
 */
export function salinityFactor(
  salinityPct: number,
  opt: number,
  tolerance: number
): { factor: number; stress: number } {
  const diff = Math.abs(salinityPct - opt);
  const tol = Math.max(0.4, tolerance);
  const norm = diff / tol;
  const factor = Math.exp(-0.5 * norm * norm);
  const stress = diff > tol * 1.5 ? (diff - tol * 1.5) * 0.14 : 0;
  return { factor: Math.max(0.05, factor), stress };
}

/**
 * Monod nutrient uptake rate V = Vmax * S / (Ks + S), modulated by SA:V scaling.
 */
export function monodUptake(substrateMm: number, vMax: number, ks: number): number {
  const S = Math.max(0, substrateMm);
  return (vMax * S) / (Math.max(1e-4, ks) + S);
}

/**
 * Kleiber-inspired allometric basal metabolic maintenance scaling.
 * For unicellular organisms we use exponent 0.78 (empirically near DeLong et al. 2010).
 */
export function basalMaintenance(massPg: number, baseCost: number): number {
  return baseCost * Math.pow(Math.max(0.2, massPg), 0.78);
}

/**
 * Antibiotic Hill inhibition curve.
 * Effective MIC scales with evolved genome micScale.
 */
export function antibioticDamageRate(
  concUgMl: number,
  baseMicUgMl: number,
  micScale: number
): number {
  if (concUgMl <= 0.1) return 0;
  const effectiveMic = Math.max(0.5, baseMicUgMl * micScale);
  const ratio = concUgMl / effectiveMic;
  // Hill coefficient kappa = 3.2 captures sharp bactericidal threshold around MIC (Regoes et al. 2004)
  const killFraction = Math.pow(ratio, 3.2) / (1 + Math.pow(ratio, 3.2));
  return killFraction * 0.48;
}

/**
 * Adder cell-size division criterion (Taheri-Araghi et al., 2015).
 * Divides when added mass since birth >= target deltaMass.
 */
export function shouldDivideAdder(
  addedMass: number,
  birthMass: number,
  adderDeltaFraction: number,
  energyRatio: number
): boolean {
  const threshold = birthMass * Math.max(0.45, adderDeltaFraction);
  return addedMass >= threshold && energyRatio >= 0.48;
}

/**
 * Mutate a parent genome via Gaussian noise with hard physiological bounds.
 */
export function mutateGenome(
  parent: CellGenome,
  mutationRate: number,
  uvFlux: number,
  rng: ReturnType<typeof createRng>
): { genome: CellGenome; mutated: boolean } {
  const effectiveRate = Math.min(0.85, mutationRate + uvFlux * 0.045);
  let mutated = false;
  const clamp = (v: number, lo: number, hi: number) => Math.max(lo, Math.min(hi, v));
  const step = (val: number, sigma: number, lo: number, hi: number) => {
    if (rng.next() < effectiveRate) {
      mutated = true;
      return clamp(val + rng.gaussian() * sigma, lo, hi);
    }
    return val;
  };

  const genome: CellGenome = {
    radiusScale: step(parent.radiusScale, 0.07, 0.65, 1.55),
    speedScale: step(parent.speedScale, 0.09, 0.55, 1.9),
    vMaxScale: step(parent.vMaxScale, 0.08, 0.65, 1.8),
    chemotaxisScale: step(parent.chemotaxisScale, 0.1, 0.4, 2.0),
    attackScale: step(parent.attackScale, 0.1, 0.6, 2.1),
    defenseScale: step(parent.defenseScale, 0.08, 0.6, 2.0),
    micScale: step(parent.micScale, 0.16, 0.7, 5.5), // resistance can evolve dramatically
    tempOptShift: step(parent.tempOptShift, 1.1, -8, 12),
    phOptShift: step(parent.phOptShift, 0.2, -1.5, 1.5),
    toxinScale: step(parent.toxinScale, 0.1, 0.5, 2.2),
  };

  return { genome, mutated };
}

export function defaultGenome(): CellGenome {
  return {
    radiusScale: 1,
    speedScale: 1,
    vMaxScale: 1,
    chemotaxisScale: 1,
    attackScale: 1,
    defenseScale: 1,
    micScale: 1,
    tempOptShift: 0,
    phOptShift: 0,
    toxinScale: 1,
  };
}

/**
 * Evaluate combat lethality between attacker and defender.
 */
export function canPhagocytose(
  attacker: Cell,
  attackerSpecies: SpeciesDef,
  prey: Cell,
  preySpecies: SpeciesDef
): boolean {
  if (
    attackerSpecies.warfare !== 'phagocytosis' &&
    attackerSpecies.warfare !== 'hybrid'
  ) {
    return false;
  }
  if (attacker.speciesId === prey.speciesId) {
    // Only extreme starvation triggers rare cannibalism
    if (attacker.energy > 0.25) return false;
  }
  const sizeRatio = attacker.radius / Math.max(0.4, prey.radius);
  const armorPenalty = preySpecies.defenseWall * prey.genome.defenseScale;
  return sizeRatio >= attackerSpecies.canPredateLargerRatio + armorPenalty * 0.25;
}

export function t6ssDamage(
  attacker: Cell,
  attackerSpecies: SpeciesDef,
  defender: Cell,
  defenderSpecies: SpeciesDef
): number {
  const raw = attackerSpecies.attackPower * attacker.genome.attackScale;
  const armor = Math.min(0.88, defenderSpecies.defenseWall * defender.genome.defenseScale);
  return Math.max(0.05, raw * (1 - armor));
}

/**
 * Shannon-Wiener Diversity Index H' = -sum(p_i * ln(p_i))
 * Simpson Diversity Index (Gini-Simpson) 1 - sum(p_i^2)
 */
export function computeDiversityIndices(counts: Record<string, number>): {
  shannonH: number;
  simpsonD: number;
  evenness: number;
  richness: number;
} {
  const vals = Object.values(counts).filter((c) => c > 0);
  const total = vals.reduce((a, b) => a + b, 0);
  if (total === 0 || vals.length === 0) {
    return { shannonH: 0, simpsonD: 0, evenness: 0, richness: 0 };
  }
  let H = 0;
  let sumP2 = 0;
  for (const c of vals) {
    const p = c / total;
    H -= p * Math.log(p);
    sumP2 += p * p;
  }
  const richness = vals.length;
  const evenness = richness > 1 ? H / Math.log(richness) : 1;
  return {
    shannonH: Number(H.toFixed(3)),
    simpsonD: Number((1 - sumP2).toFixed(3)),
    evenness: Number(evenness.toFixed(3)),
    richness,
  };
}

export function emptyKillStats(): KillStats {
  return {
    phagocytosis: 0,
    t6ss: 0,
    toxin: 0,
    starvation: 0,
    thermal: 0,
    ph_stress: 0,
    osmotic: 0,
    oxygen: 0,
    antibiotic: 0,
    uv_damage: 0,
    senescence: 0,
    god_lyse: 0,
  };
}

export function totalKillCount(kills: KillStats): number {
  return Object.values(kills).reduce((a, b) => a + b, 0);
}

export function causeOfDeathLabel(cause: CauseOfDeath): string {
  const labels: Record<CauseOfDeath, string> = {
    phagocytosis: 'Phagocytosis',
    t6ss: 'T6SS Contact Lysis',
    toxin: 'Bacteriocin / Toxin',
    starvation: 'Starvation',
    thermal: 'Thermal Denaturation',
    ph_stress: 'pH Membrane Stress',
    osmotic: 'Osmotic Lysis',
    oxygen: 'O₂ / ROS Toxicity',
    antibiotic: 'Antibiotic Inhibition',
    uv_damage: 'UV-C DNA Damage',
    senescence: 'Replicative Senescence',
    god_lyse: 'Manual Lysis',
  };
  return labels[cause];
}

/**
 * Sample a 2D spatial grid with bilinear interpolation.
 */
export function sampleField(
  field: number[],
  cols: number,
  rows: number,
  x: number,
  y: number,
  widthUm: number,
  heightUm: number
): number {
  const gx = Math.max(0, Math.min(cols - 1.001, (x / widthUm) * cols - 0.5));
  const gy = Math.max(0, Math.min(rows - 1.001, (y / heightUm) * rows - 0.5));
  const x0 = Math.floor(gx);
  const y0 = Math.floor(gy);
  const x1 = Math.min(cols - 1, x0 + 1);
  const y1 = Math.min(rows - 1, y0 + 1);
  const tx = gx - x0;
  const ty = gy - y0;

  const v00 = field[y0 * cols + x0] ?? 0;
  const v10 = field[y0 * cols + x1] ?? 0;
  const v01 = field[y1 * cols + x0] ?? 0;
  const v11 = field[y1 * cols + x1] ?? 0;

  const top = v00 + (v10 - v00) * tx;
  const bot = v01 + (v11 - v01) * tx;
  return top + (bot - top) * ty;
}

/**
 * Add value to nearest grid cell (splat).
 */
export function splatField(
  field: number[],
  cols: number,
  rows: number,
  x: number,
  y: number,
  widthUm: number,
  heightUm: number,
  amount: number,
  minVal = 0,
  maxVal = 50
) {
  const c = Math.max(0, Math.min(cols - 1, Math.floor((x / widthUm) * cols)));
  const r = Math.max(0, Math.min(rows - 1, Math.floor((y / heightUm) * rows)));
  const idx = r * cols + c;
  field[idx] = Math.max(minVal, Math.min(maxVal, (field[idx] ?? 0) + amount));
}

/**
 * Explicit Fick's Second Law diffusion step with CFL clamping and decay.
 */
export function diffuseFieldStep(
  field: number[],
  cols: number,
  rows: number,
  diffCoeff: number,
  dt: number,
  decayRate: number,
  periodic: boolean
): number[] {
  const out = new Array<number>(field.length);
  // Clamp stability coefficient <= 0.22 for 2D 5-point stencil
  const alpha = Math.min(0.22, Math.max(0, diffCoeff * dt));
  const keep = Math.max(0, 1 - decayRate * dt);

  for (let r = 0; r < rows; r++) {
    for (let c = 0; c < cols; c++) {
      const idx = r * cols + c;
      const center = field[idx];
      const left =
        c > 0 ? field[idx - 1] : periodic ? field[r * cols + cols - 1] : center;
      const right =
        c < cols - 1 ? field[idx + 1] : periodic ? field[r * cols] : center;
      const up =
        r > 0 ? field[idx - cols] : periodic ? field[(rows - 1) * cols + c] : center;
      const down =
        r < rows - 1 ? field[idx + cols] : periodic ? field[c] : center;

      const laplacian = left + right + up + down - 4 * center;
      out[idx] = Math.max(0, (center + alpha * laplacian) * keep);
    }
  }
  return out;
}

/**
 * Effective chamber environment snapshot for UI equations sheet.
 */
export function computeEnvironmentSummary(env: EnvironmentParams) {
  const viscosity = waterViscosityMPaS(env.temperatureC);
  const diff1um = stokesEinsteinDiffusion(env.temperatureC, 1.0);
  const areaUm2 = env.widthUm * env.heightUm;
  return { viscosity, diff1um, areaUm2 };
}
