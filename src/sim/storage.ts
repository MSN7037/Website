import { computeDiversityIndices, totalKillCount } from './biophysics';
import type { ExperimentMeta, SimulationSnapshot, SpeciesDef, TelemetryPoint } from './types';

const DB_NAME = 'cytolab_db_v1';
const DB_VERSION = 1;
const STORE_AUTOSAVE = 'autosave';
const STORE_EXPERIMENTS = 'experiments';
const STORE_CUSTOM_SPECIES = 'customSpecies';
const AUTOSAVE_KEY = 'active_session';
const EMERGENCY_LS_KEY = 'cytolab_emergency_autosave_v1';

let dbPromise: Promise<IDBDatabase> | null = null;

function openDb(): Promise<IDBDatabase> {
  if (typeof indexedDB === 'undefined') {
    return Promise.reject(new Error('IndexedDB unavailable'));
  }
  if (!dbPromise) {
    dbPromise = new Promise((resolve, reject) => {
      const req = indexedDB.open(DB_NAME, DB_VERSION);
      req.onupgradeneeded = () => {
        const db = req.result;
        if (!db.objectStoreNames.contains(STORE_AUTOSAVE)) {
          db.createObjectStore(STORE_AUTOSAVE);
        }
        if (!db.objectStoreNames.contains(STORE_EXPERIMENTS)) {
          db.createObjectStore(STORE_EXPERIMENTS, { keyPath: 'id' });
        }
        if (!db.objectStoreNames.contains(STORE_CUSTOM_SPECIES)) {
          db.createObjectStore(STORE_CUSTOM_SPECIES, { keyPath: 'id' });
        }
      };
      req.onsuccess = () => resolve(req.result);
      req.onerror = () => reject(req.error ?? new Error('Failed to open IndexedDB'));
    });
  }
  return dbPromise;
}

export async function saveAutosave(snapshot: SimulationSnapshot): Promise<void> {
  try {
    const db = await openDb();
    await new Promise<void>((resolve, reject) => {
      const tx = db.transaction(STORE_AUTOSAVE, 'readwrite');
      tx.objectStore(STORE_AUTOSAVE).put(snapshot, AUTOSAVE_KEY);
      tx.oncomplete = () => resolve();
      tx.onerror = () => reject(tx.error);
    });
    // Also remove stale emergency fallback once IDB commits cleanly
    try {
      localStorage.removeItem(EMERGENCY_LS_KEY);
    } catch {
      // ignore storage quota errors
    }
  } catch {
    saveEmergencyLocalStorage(snapshot);
  }
}

export function saveEmergencyLocalStorage(snapshot: SimulationSnapshot): void {
  try {
    // Keep compact telemetry slice so emergency save fits comfortably inside localStorage
    const compact: SimulationSnapshot = {
      ...snapshot,
      telemetry: snapshot.telemetry.slice(-90),
      logs: snapshot.logs.slice(0, 30),
    };
    localStorage.setItem(EMERGENCY_LS_KEY, JSON.stringify(compact));
  } catch {
    // silently skip if storage is full/restricted
  }
}

export async function loadAutosave(): Promise<SimulationSnapshot | null> {
  let idbSnap: SimulationSnapshot | null = null;
  try {
    const db = await openDb();
    idbSnap = await new Promise<SimulationSnapshot | null>((resolve, reject) => {
      const tx = db.transaction(STORE_AUTOSAVE, 'readonly');
      const req = tx.objectStore(STORE_AUTOSAVE).get(AUTOSAVE_KEY);
      req.onsuccess = () => resolve((req.result as SimulationSnapshot) ?? null);
      req.onerror = () => reject(req.error);
    });
  } catch {
    idbSnap = null;
  }

  let lsSnap: SimulationSnapshot | null = null;
  try {
    const raw = localStorage.getItem(EMERGENCY_LS_KEY);
    if (raw) {
      lsSnap = JSON.parse(raw) as SimulationSnapshot;
    }
  } catch {
    lsSnap = null;
  }

  if (idbSnap && lsSnap) {
    return new Date(lsSnap.savedAt).getTime() > new Date(idbSnap.savedAt).getTime()
      ? lsSnap
      : idbSnap;
  }
  return idbSnap ?? lsSnap;
}

export async function saveExperiment(snapshot: SimulationSnapshot): Promise<ExperimentMeta> {
  const db = await openDb();
  await new Promise<void>((resolve, reject) => {
    const tx = db.transaction(STORE_EXPERIMENTS, 'readwrite');
    tx.objectStore(STORE_EXPERIMENTS).put(snapshot);
    tx.oncomplete = () => resolve();
    tx.onerror = () => reject(tx.error);
  });
  return snapshotToMeta(snapshot);
}

export async function listExperiments(): Promise<ExperimentMeta[]> {
  try {
    const db = await openDb();
    const all = await new Promise<SimulationSnapshot[]>((resolve, reject) => {
      const tx = db.transaction(STORE_EXPERIMENTS, 'readonly');
      const req = tx.objectStore(STORE_EXPERIMENTS).getAll();
      req.onsuccess = () => resolve((req.result as SimulationSnapshot[]) ?? []);
      req.onerror = () => reject(req.error);
    });
    return all
      .map(snapshotToMeta)
      .sort((a, b) => new Date(b.savedAt).getTime() - new Date(a.savedAt).getTime());
  } catch {
    return [];
  }
}

export async function getExperiment(id: string): Promise<SimulationSnapshot | null> {
  const db = await openDb();
  return new Promise<SimulationSnapshot | null>((resolve, reject) => {
    const tx = db.transaction(STORE_EXPERIMENTS, 'readonly');
    const req = tx.objectStore(STORE_EXPERIMENTS).get(id);
    req.onsuccess = () => resolve((req.result as SimulationSnapshot) ?? null);
    req.onerror = () => reject(req.error);
  });
}

export async function deleteExperiment(id: string): Promise<void> {
  const db = await openDb();
  await new Promise<void>((resolve, reject) => {
    const tx = db.transaction(STORE_EXPERIMENTS, 'readwrite');
    tx.objectStore(STORE_EXPERIMENTS).delete(id);
    tx.oncomplete = () => resolve();
    tx.onerror = () => reject(tx.error);
  });
}

export async function saveCustomSpecies(def: SpeciesDef): Promise<void> {
  try {
    const db = await openDb();
    await new Promise<void>((resolve, reject) => {
      const tx = db.transaction(STORE_CUSTOM_SPECIES, 'readwrite');
      tx.objectStore(STORE_CUSTOM_SPECIES).put(def);
      tx.oncomplete = () => resolve();
      tx.onerror = () => reject(tx.error);
    });
  } catch {
    // non-fatal
  }
}

export async function loadCustomSpecies(): Promise<SpeciesDef[]> {
  try {
    const db = await openDb();
    return new Promise<SpeciesDef[]>((resolve, reject) => {
      const tx = db.transaction(STORE_CUSTOM_SPECIES, 'readonly');
      const req = tx.objectStore(STORE_CUSTOM_SPECIES).getAll();
      req.onsuccess = () => resolve((req.result as SpeciesDef[]) ?? []);
      req.onerror = () => reject(req.error);
    });
  } catch {
    return [];
  }
}

export async function deleteCustomSpecies(id: string): Promise<void> {
  try {
    const db = await openDb();
    await new Promise<void>((resolve, reject) => {
      const tx = db.transaction(STORE_CUSTOM_SPECIES, 'readwrite');
      tx.objectStore(STORE_CUSTOM_SPECIES).delete(id);
      tx.oncomplete = () => resolve();
      tx.onerror = () => reject(tx.error);
    });
  } catch {
    // non-fatal
  }
}

export function snapshotToMeta(snap: SimulationSnapshot): ExperimentMeta {
  const counts: Record<string, number> = {};
  for (const c of snap.cells) {
    counts[c.speciesId] = (counts[c.speciesId] ?? 0) + 1;
  }
  const { shannonH } = computeDiversityIndices(counts);
  const sizeBytes = new Blob([JSON.stringify(snap)]).size;
  return {
    id: snap.id,
    name: snap.name,
    notes: snap.notes,
    savedAt: snap.savedAt,
    simTime: snap.simTime,
    cellCount: snap.cells.length,
    speciesCount: snap.species.length,
    totalKills: totalKillCount(snap.kills),
    totalBirths: snap.totalBirths,
    shannonH,
    chamberLabel: `${snap.env.widthUm}×${snap.env.heightUm} μm`,
    sizeBytes,
  };
}

export function downloadJsonSnapshot(snap: SimulationSnapshot) {
  const blob = new Blob([JSON.stringify(snap, null, 2)], { type: 'application/json' });
  const url = URL.createObjectURL(blob);
  const a = document.createElement('a');
  a.href = url;
  a.download = `cytolab-${snap.name.toLowerCase().replace(/[^a-z0-9]+/g, '-')}-${new Date().toISOString().slice(0, 10)}.json`;
  a.click();
  URL.revokeObjectURL(url);
}

export function downloadTelemetryCsv(telemetry: TelemetryPoint[], species: SpeciesDef[]) {
  const headers = [
    'time_s',
    'total_cells',
    'total_biomass_pg',
    'mean_nutrient_mM',
    'mean_toxin_mM',
    'shannon_H',
    'simpson_D',
    'mean_mic_scale',
    'mean_speed_scale',
    'mean_defense_scale',
    'mean_generation',
    ...species.map((s) => `count_${s.id}`),
  ];
  const rows = telemetry.map((t) => [
    t.time,
    t.totalCells,
    t.totalBiomassPg,
    t.meanNutrient,
    t.meanToxin,
    t.shannonH,
    t.simpsonD,
    t.meanMicScale,
    t.meanSpeedScale,
    t.meanDefenseScale,
    t.meanGeneration,
    ...species.map((s) => t.counts[s.id] ?? 0),
  ]);
  const csv = [headers.join(','), ...rows.map((r) => r.join(','))].join('\n');
  const blob = new Blob([csv], { type: 'text/csv;charset=utf-8' });
  const url = URL.createObjectURL(blob);
  const a = document.createElement('a');
  a.href = url;
  a.download = `cytolab-telemetry-${new Date().toISOString().slice(0, 10)}.csv`;
  a.click();
  URL.revokeObjectURL(url);
}

export function formatBytes(bytes: number): string {
  if (bytes < 1024) return `${bytes} B`;
  if (bytes < 1024 * 1024) return `${(bytes / 1024).toFixed(1)} KB`;
  return `${(bytes / (1024 * 1024)).toFixed(2)} MB`;
}
