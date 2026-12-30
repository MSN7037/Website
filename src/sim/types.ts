export type BoundaryMode = 'reflective' | 'periodic' | 'agar';

export type CellMorphology =
  | 'bacillus'
  | 'coccus'
  | 'ciliate'
  | 'amoeba'
  | 'spirillum'
  | 'tetrad'
  | 'flagellate';

export type OxygenProfile = 'aerobe' | 'facultative' | 'anaerobe';

export type TrophicGuild = 'heterotroph' | 'predator' | 'phototroph' | 'extremophile';

export type WarfareMode = 'none' | 'phagocytosis' | 't6ss' | 'bacteriocin' | 'hybrid';

export type GodTool =
  | 'inspect'
  | 'feed'
  | 'spawn'
  | 'toxin'
  | 'heat'
  | 'uv'
  | 'vortex'
  | 'lyse';

export type OpticsMode = 'darkfield' | 'brightfield' | 'phase';

export type ActiveTab = 'chamber' | 'species' | 'analytics' | 'experiments';

export interface EnvironmentParams {
  /** Chamber width in micrometers (120 - 600 um) */
  widthUm: number;
  /** Chamber height in micrometers (80 - 400 um) */
  heightUm: number;
  boundary: BoundaryMode;
  /** Ambient temperature in Celsius (0 - 60 C) */
  temperatureC: number;
  /** Medium pH (3.0 - 10.0) */
  ph: number;
  /** Dissolved oxygen saturation (0 - 100%) */
  oxygenPct: number;
  /** Salinity (% NaCl, 0 - 10) */
  salinityPct: number;
  /** Light irradiance (% of saturation, 0 - 100%) */
  lightPct: number;
  /** Antibiotic / antimicrobial concentration (ug/mL, 0 - 100) */
  antibioticUgMl: number;
  /** UV-C mutagenic irradiance (mW/cm^2, 0 - 10) */
  uvFlux: number;
  /** Laminar flow velocity (um/s, 0 - 8) */
  flowSpeedUmS: number;
  /** Flow angle in radians */
  flowAngleRad: number;
  /** Continuous chemostat nutrient drip rate (mM/s, 0 - 0.5) */
  chemostatFeedRate: number;
  /** Global replication rate multiplier (0.1 - 4.0) */
  globalReplicationRate: number;
  /** Global baseline DNA mutation rate per binary fission (0 - 0.5) */
  mutationRate: number;
  /** Max living cell cap for browser smoothness (100 - 900) */
  carryingCapacityCap: number;
}

export interface SpeciesDef {
  id: string;
  name: string;
  commonName: string;
  color: string;
  accentColor: string;
  morphology: CellMorphology;
  guild: TrophicGuild;
  oxygenProfile: OxygenProfile;
  warfare: WarfareMode;
  /** Nominal birth cell radius in micrometers (0.8 - 10 um) */
  baseRadiusUm: number;
  /** Maximum swimming speed in um/s */
  baseSpeedUmS: number;
  /** Monod maximum nutrient uptake rate (pg/s equivalent energy) */
  vMax: number;
  /** Monod half-saturation constant (mM glucose) */
  ks: number;
  /** Biomass conversion yield coefficient (0.2 - 0.95) */
  yieldCoeff: number;
  /** Adder model added mass threshold relative to birth mass (0.6 - 1.5) */
  adderDeltaFraction: number;
  /** Per-species replication rate multiplier (0.05 - 4.0) */
  replicationMultiplier: number;
  /** Basal maintenance respiration coefficient */
  maintenanceCost: number;
  /** Ratkowsky temperature bounds (Celsius) */
  tempMin: number;
  tempOpt: number;
  tempMax: number;
  /** Rosso cardinal pH bounds */
  phMin: number;
  phOpt: number;
  phMax: number;
  /** Salinity optimum & width (% NaCl) */
  salinityOpt: number;
  salinityTolerance: number;
  /** Baseline antibiotic Minimum Inhibitory Concentration (ug/mL) */
  baseMicUgMl: number;
  /** UV DNA repair factor (0.1 - 1.0, higher = more resistant) */
  uvRepairFactor: number;
  /** Chemotaxis gradient sensitivity (0 - 2.0) */
  chemotaxisGain: number;
  /** Contact combat / phagocytosis attack strength */
  attackPower: number;
  /** Cell wall / envelope armor (0 - 1.0) */
  defenseWall: number;
  /** Rate of bacteriocin / toxin secretion (mM/s) */
  toxinEmission: number;
  /** Self-immunity to secreted toxins (0 - 1.0) */
  toxinImmunity: number;
  /** Prey species filter for predators ('all' or list of species ids) */
  canPredateLargerRatio: number;
  /** Photosynthetic max rate (used by phototrophs) */
  photoMaxRate: number;
  /** Whether built-in preset or user-created */
  isCustom?: boolean;
  /** Scientific note summarizing ecological role */
  description: string;
}

export interface CellGenome {
  radiusScale: number;
  speedScale: number;
  vMaxScale: number;
  chemotaxisScale: number;
  attackScale: number;
  defenseScale: number;
  micScale: number;
  tempOptShift: number;
  phOptShift: number;
  toxinScale: number;
}

export type CauseOfDeath =
  | 'phagocytosis'
  | 't6ss'
  | 'toxin'
  | 'starvation'
  | 'thermal'
  | 'ph_stress'
  | 'osmotic'
  | 'oxygen'
  | 'antibiotic'
  | 'uv_damage'
  | 'senescence'
  | 'god_lyse';

export interface Cell {
  id: number;
  speciesId: string;
  parentId: number | null;
  generation: number;
  x: number;
  y: number;
  vx: number;
  vy: number;
  angle: number;
  /** Current radius in um */
  radius: number;
  /** Birth mass in arbitrary pg units derived from volume */
  birthMass: number;
  /** Current mass in pg */
  mass: number;
  /** Added mass since last division (Adder model) */
  addedMass: number;
  /** Internal ATP / energy reserve (0 - 1.6 relative to mass) */
  energy: number;
  /** Structural integrity / membrane health (0 - 1) */
  health: number;
  /** Accumulated DNA / ROS damage (0 - 1) */
  dnaDamage: number;
  /** Age in simulated seconds */
  age: number;
  /** Cumulative mutations from founding ancestor */
  mutationCount: number;
  /** Kills recorded by this cell */
  kills: number;
  /** Successful binary fissions completed */
  offspring: number;
  /** Run-and-tumble / cilia phase timer */
  tumbleTimer: number;
  isTumbling: boolean;
  swimPhase: number;
  /** Attack / T6SS cooldown in seconds */
  attackCooldown: number;
  /** Recently engulfed food vacuoles visual timer */
  vacuoleTimer: number;
  /** Flash timer for hit/division visual feedback */
  flashTimer: number;
  genome: CellGenome;
  trail: Array<{ x: number; y: number }>;
}

export interface CombatEvent {
  id: number;
  x: number;
  y: number;
  targetX?: number;
  targetY?: number;
  type: 'phagocytosis' | 't6ss' | 'lysis' | 'division' | 'toxin_pulse' | 'mutation';
  color: string;
  age: number;
  maxAge: number;
}

export interface SpatialFields {
  cols: number;
  rows: number;
  /** Glucose / dissolved carbon (mM) */
  nutrient: number[];
  /** Metabolic waste + bacteriocins (mM) */
  toxin: number[];
  /** Extra vortex / local fluid velocity perturbation X (um/s) */
  flowVx: number[];
  /** Extra vortex / local fluid velocity perturbation Y (um/s) */
  flowVy: number[];
  /** Localized heat spot delta (Celsius) */
  heatSpot: number[];
}

export interface KillStats {
  phagocytosis: number;
  t6ss: number;
  toxin: number;
  starvation: number;
  thermal: number;
  ph_stress: number;
  osmotic: number;
  oxygen: number;
  antibiotic: number;
  uv_damage: number;
  senescence: number;
  god_lyse: number;
}

export interface TelemetryPoint {
  time: number;
  counts: Record<string, number>;
  totalCells: number;
  totalBiomassPg: number;
  meanNutrient: number;
  meanToxin: number;
  shannonH: number;
  simpsonD: number;
  meanMicScale: number;
  meanSpeedScale: number;
  meanDefenseScale: number;
  meanGeneration: number;
}

export interface EventLogEntry {
  id: number;
  time: number;
  kind: 'combat' | 'evolution' | 'god' | 'extinction' | 'environment' | 'system';
  message: string;
}

export interface FieldOverlays {
  nutrient: boolean;
  toxin: boolean;
  flow: boolean;
  trails: boolean;
  grid: boolean;
  events: boolean;
}

export interface SimulationSnapshot {
  version: number;
  id: string;
  name: string;
  notes: string;
  savedAt: string;
  simTime: number;
  nextCellId: number;
  nextEventId: number;
  rngState: number;
  totalBirths: number;
  totalMutations: number;
  kills: KillStats;
  env: EnvironmentParams;
  species: SpeciesDef[];
  cells: Cell[];
  fields: SpatialFields;
  telemetry: TelemetryPoint[];
  logs: EventLogEntry[];
  optics: OpticsMode;
  overlays: FieldOverlays;
}

export interface ExperimentMeta {
  id: string;
  name: string;
  notes: string;
  savedAt: string;
  simTime: number;
  cellCount: number;
  speciesCount: number;
  totalKills: number;
  totalBirths: number;
  shannonH: number;
  chamberLabel: string;
  sizeBytes: number;
}
