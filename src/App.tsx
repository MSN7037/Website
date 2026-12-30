import { useCallback, useEffect, useRef, useState } from 'react';
import {
  Droplets,
  Pause,
  Play,
  SkipForward,
} from 'lucide-react';
import { AnalyticsView } from './components/AnalyticsView';
import { ControlRail } from './components/ControlRail';
import { ExperimentsView } from './components/ExperimentsView';
import { MicroscopeCanvas } from './components/MicroscopeCanvas';
import { RightRail } from './components/RightRail';
import { SpeciesStudioView } from './components/SpeciesStudioView';
import { totalKillCount } from './sim/biophysics';
import { CytolabEngine } from './sim/engine';
import {
  deleteCustomSpecies,
  deleteExperiment,
  downloadJsonSnapshot,
  getExperiment,
  listExperiments,
  loadAutosave,
  loadCustomSpecies,
  saveAutosave,
  saveCustomSpecies,
  saveEmergencyLocalStorage,
  saveExperiment,
} from './sim/storage';
import type {
  ActiveTab,
  EnvironmentParams,
  ExperimentMeta,
  FieldOverlays,
  GodTool,
  OpticsMode,
  SimulationSnapshot,
  SpeciesDef,
} from './sim/types';

const SPEED_OPTIONS = [0.5, 1, 2, 4, 8];

export default function App() {
  const engineRef = useRef<CytolabEngine>(new CytolabEngine());
  const [hydrated, setHydrated] = useState(false);
  const [activeTab, setActiveTab] = useState<ActiveTab>('chamber');
  const [editingSpeciesId, setEditingSpeciesId] = useState<string | null>(null);

  const [isRunning, setIsRunning] = useState(true);
  const [speedMultiplier, setSpeedMultiplier] = useState(1);
  const [activeTool, setActiveTool] = useState<GodTool>('feed');
  const [brushRadius, setBrushRadius] = useState(22);
  const [spawnSpeciesId, setSpawnSpeciesId] = useState('ecoli');
  const [selectedCellId, setSelectedCellId] = useState<number | null>(null);
  const [optics, setOptics] = useState<OpticsMode>('darkfield');
  const [overlays, setOverlays] = useState<FieldOverlays>({
    nutrient: true,
    toxin: true,
    flow: false,
    trails: false,
    grid: true,
    events: true,
  });

  const [experiments, setExperiments] = useState<ExperimentMeta[]>([]);
  const [lastAutosaveLabel, setLastAutosaveLabel] = useState('Starting...');
  const [toast, setToast] = useState<string | null>(null);
  const [uiTick, setUiTick] = useState(0);

  const showToast = useCallback((msg: string) => {
    setToast(msg);
    setTimeout(() => {
      setToast((curr) => (curr === msg ? null : curr));
    }, 2400);
  }, []);

  const syncUi = useCallback(() => {
    setUiTick((t) => t + 1);
  }, []);

  // Hydrate saved state & custom species from IndexedDB on boot
  useEffect(() => {
    let cancelled = false;
    (async () => {
      try {
        const [saved, customList, expList] = await Promise.all([
          loadAutosave(),
          loadCustomSpecies(),
          listExperiments(),
        ]);
        if (cancelled) return;
        const engine = engineRef.current;
        if (saved && Array.isArray(saved.cells) && Array.isArray(saved.species)) {
          engine.loadSnapshot(saved);
          setOptics(engine.optics);
          setOverlays({ ...engine.overlays });
          setLastAutosaveLabel(new Date(saved.savedAt).toLocaleTimeString([], { hour: '2-digit', minute: '2-digit', second: '2-digit' }));
        } else {
          setLastAutosaveLabel('ready');
        }
        for (const sp of customList) {
          if (!engine.species.some((s) => s.id === sp.id)) {
            engine.upsertSpecies(sp);
          }
        }
        if (engine.species[0]) setSpawnSpeciesId(engine.species[0].id);
        setExperiments(expList);
      } catch {
        setLastAutosaveLabel('Local ready');
      } finally {
        if (!cancelled) {
          setHydrated(true);
          syncUi();
        }
      }
    })();
    return () => {
      cancelled = true;
    };
  }, [syncUi]);

  // Keep body data-state updated for accessibility & inspection
  useEffect(() => {
    document.body.dataset.state = isRunning ? 'running' : 'paused';
  }, [isRunning]);

  // Periodic UI telemetry sync (4 Hz — never 60 Hz setState!)
  useEffect(() => {
    const id = window.setInterval(() => {
      if (isRunning) syncUi();
    }, 250);
    return () => window.clearInterval(id);
  }, [isRunning, syncUi]);

  // Helper to commit autosave cleanly
  const performAutosave = useCallback(async () => {
    const snap = engineRef.current.toSnapshot('active_session', 'Active Autosave');
    await saveAutosave(snap);
    setLastAutosaveLabel(
      new Date(snap.savedAt).toLocaleTimeString([], {
        hour: '2-digit',
        minute: '2-digit',
        second: '2-digit',
      })
    );
  }, []);

  // Automatic IndexedDB save every 4 seconds + instant flush when tab hides or shuts down
  useEffect(() => {
    if (!hydrated) return;
    const interval = window.setInterval(() => {
      void performAutosave();
    }, 4000);

    const handleVisibility = () => {
      if (document.visibilityState === 'hidden') {
        const snap = engineRef.current.toSnapshot('active_session', 'Active Autosave');
        saveEmergencyLocalStorage(snap);
        void saveAutosave(snap);
      }
    };
    const handleUnload = () => {
      const snap = engineRef.current.toSnapshot('active_session', 'Active Autosave');
      saveEmergencyLocalStorage(snap);
    };

    document.addEventListener('visibilitychange', handleVisibility);
    window.addEventListener('beforeunload', handleUnload);
    window.addEventListener('pagehide', handleUnload);
    return () => {
      window.clearInterval(interval);
      document.removeEventListener('visibilitychange', handleVisibility);
      window.removeEventListener('beforeunload', handleUnload);
      window.removeEventListener('pagehide', handleUnload);
    };
  }, [hydrated, performAutosave]);

  const handleEnvChange = (patch: Partial<EnvironmentParams>) => {
    engineRef.current.updateEnvironment(patch);
    syncUi();
  };

  const handleOpticsChange = (mode: OpticsMode) => {
    engineRef.current.optics = mode;
    setOptics(mode);
    void performAutosave();
  };

  const handleToggleOverlay = (key: keyof FieldOverlays) => {
    const next = { ...overlays, [key]: !overlays[key] };
    engineRef.current.overlays = next;
    setOverlays(next);
  };

  const handleStepFrame = () => {
    setIsRunning(false);
    engineRef.current.step(0.05);
    syncUi();
  };

  const handleGodAction = (
    action:
      | 'feed_pulse'
      | 'purge_nutrient'
      | 'purge_toxin'
      | 'antibiotic_shock'
      | 'mutagenesis'
      | 'cataclysm'
      | 'reseed'
      | 'clear'
  ) => {
    const engine = engineRef.current;
    if (action === 'feed_pulse') {
      engine.feedPulse(8);
      showToast('Dispensed +8 mM glucose across chamber');
    } else if (action === 'purge_nutrient') {
      engine.nutrientPurge();
      showToast('Medium nutrients purged');
    } else if (action === 'purge_toxin') {
      engine.toxinPurge();
      showToast('Flushed bacteriocins and waste');
    } else if (action === 'antibiotic_shock') {
      engine.antibioticShock(38);
      showToast('Antibiotic shock set to 38 μg/mL');
    } else if (action === 'mutagenesis') {
      engine.mutagenesisBurst();
      showToast('Applied mutagenic UV-C pulse');
    } else if (action === 'cataclysm') {
      engine.cataclysmExtinction(0.5);
      showToast('50% extinction event executed');
    } else if (action === 'reseed') {
      engine.seedInitialEcosystem();
      setSelectedCellId(null);
      showToast('Ecosystem reseeded');
    } else if (action === 'clear') {
      engine.clearDish();
      setSelectedCellId(null);
      showToast('Chamber cleared');
    }
    syncUi();
    void performAutosave();
  };

  const handleSpeciesReplicationChange = (speciesId: string, val: number) => {
    const sp = engineRef.current.getSpecies(speciesId);
    if (!sp) return;
    engineRef.current.upsertSpecies({ ...sp, replicationMultiplier: val });
    syncUi();
  };

  const handleSpawnSpecies = (speciesId: string, count: number) => {
    const added = engineRef.current.spawnSpeciesBatch(speciesId, count);
    if (added > 0) showToast(`Inoculated +${added} organisms`);
    syncUi();
    void performAutosave();
  };

  const handleKillSpecies = (speciesId: string) => {
    engineRef.current.killSpecies(speciesId);
    syncUi();
    void performAutosave();
  };

  const handleCellAction = (cellId: number, action: 'divide' | 'supercharge' | 'mutate' | 'kill') => {
    const engine = engineRef.current;
    if (action === 'divide') {
      const child = engine.forceDivideCell(cellId);
      if (child) showToast(`Forced binary fission (Cell #${child.id})`);
    } else if (action === 'supercharge') {
      engine.superchargeCell(cellId);
      showToast('Cell ATP restored and DNA repaired');
    } else if (action === 'mutate') {
      engine.mutateCell(cellId);
      showToast('Induced targeted DNA mutation');
    } else if (action === 'kill') {
      engine.killCell(cellId);
      setSelectedCellId(null);
      showToast('Cell lysed');
    }
    syncUi();
    void performAutosave();
  };

  const handleSaveSpeciesDef = async (def: SpeciesDef) => {
    const isNew = !engineRef.current.species.some((s) => s.id === def.id);
    engineRef.current.upsertSpecies(def);
    if (def.isCustom) {
      await saveCustomSpecies(def);
    }
    if (isNew) {
      engineRef.current.spawnSpeciesBatch(def.id, 10);
      setSpawnSpeciesId(def.id);
      showToast(`Added ${def.name} and spawned 10 cells`);
    } else {
      showToast(`Updated ${def.name}`);
    }
    syncUi();
    await performAutosave();
  };

  const handleDeleteSpeciesDef = async (id: string) => {
    engineRef.current.removeSpecies(id);
    await deleteCustomSpecies(id);
    if (spawnSpeciesId === id && engineRef.current.species[0]) {
      setSpawnSpeciesId(engineRef.current.species[0].id);
    }
    syncUi();
    await performAutosave();
  };

  const handleQuickSaveSnapshot = async () => {
    const engine = engineRef.current;
    const id = `exp_${Date.now().toString(36)}`;
    const name = `Snapshot ${new Date().toLocaleTimeString([], { hour: '2-digit', minute: '2-digit' })} (${engine.cells.length} cells)`;
    const snap = engine.toSnapshot(id, name, `T=${engine.env.temperatureC}°C, pH ${engine.env.ph.toFixed(1)}`);
    await saveExperiment(snap);
    await saveAutosave(engine.toSnapshot('active_session', 'Active Autosave'));
    setExperiments(await listExperiments());
    setLastAutosaveLabel(new Date().toLocaleTimeString([], { hour: '2-digit', minute: '2-digit', second: '2-digit' }));
    showToast(`Saved "${name}" locally`);
  };

  const handleSaveExperimentAs = async (name: string, notes: string) => {
    const snap = engineRef.current.toSnapshot(`exp_${Date.now().toString(36)}`, name, notes);
    await saveExperiment(snap);
    await saveAutosave(engineRef.current.toSnapshot('active_session', 'Active Autosave'));
    setExperiments(await listExperiments());
    showToast(`Saved "${name}"`);
  };

  const handleLoadExperiment = async (id: string) => {
    const snap = await getExperiment(id);
    if (!snap) return;
    engineRef.current.loadSnapshot(snap);
    setOptics(engineRef.current.optics);
    setOverlays({ ...engineRef.current.overlays });
    setSelectedCellId(null);
    setActiveTab('chamber');
    syncUi();
    await performAutosave();
    showToast(`Loaded "${snap.name}"`);
  };

  const handleDeleteExperiment = async (id: string) => {
    await deleteExperiment(id);
    setExperiments(await listExperiments());
    showToast('Deleted experiment snapshot');
  };

  const handleExportExperiment = async (id: string) => {
    const snap = await getExperiment(id);
    if (snap) downloadJsonSnapshot(snap);
  };

  const handleImportJson = async (file: File) => {
    const text = await file.text();
    const parsed = JSON.parse(text) as SimulationSnapshot;
    if (!parsed || !Array.isArray(parsed.cells) || !Array.isArray(parsed.species)) {
      throw new Error('Invalid CytoLab snapshot format.');
    }
    const importedId = `exp_${Date.now().toString(36)}`;
    parsed.id = importedId;
    parsed.savedAt = new Date().toISOString();
    await saveExperiment(parsed);
    engineRef.current.loadSnapshot(parsed);
    setOptics(engineRef.current.optics);
    setOverlays({ ...engineRef.current.overlays });
    setExperiments(await listExperiments());
    syncUi();
    await performAutosave();
    showToast(`Imported "${parsed.name || file.name}"`);
  };

  const engine = engineRef.current;
  const counts = engine.getSpeciesCounts();
  const selectedCell =
    selectedCellId !== null
      ? engine.cells.find((c) => c.id === selectedCellId) ?? null
      : null;
  const latestTelemetry = engine.telemetry[engine.telemetry.length - 1];
  const totalDeaths = totalKillCount(engine.kills);

  // Build compact sparkline points for bottom chamber strip
  const sparkSlice = engine.telemetry.slice(-80);
  const sparkMax = Math.max(
    10,
    ...sparkSlice.flatMap((t) => engine.species.map((s) => t.counts[s.id] ?? 0))
  );

  return (
    <div className="min-h-screen bg-[#070B12] text-slate-100 flex flex-col">
      {/* Top Bar Contract: 3 zones — Wordmark | 4 Nav Links | 1 Primary CTA */}
      <header className="sticky top-0 z-30 h-12 bg-[#070B12]/95 backdrop-blur border-b border-slate-800 px-4 lg:px-6 flex items-center justify-between gap-6">
        <button
          type="button"
          onClick={() => setActiveTab('chamber')}
          className="text-base font-display font-bold tracking-tight text-white whitespace-nowrap shrink-0"
        >
          CytoLab
        </button>

        <nav className="flex items-center gap-5 md:gap-7 text-xs md:text-sm font-medium overflow-x-auto no-scrollbar" aria-label="Primary navigation">
          {(
            [
              ['chamber', 'Chamber'],
              ['species', 'Species'],
              ['analytics', 'Analytics'],
              ['experiments', 'Experiments'],
            ] as Array<[ActiveTab, string]>
          ).map(([id, label]) => (
            <button
              key={id}
              type="button"
              onClick={() => setActiveTab(id)}
              className={`py-1 whitespace-nowrap shrink-0 border-b-2 transition-colors ${
                activeTab === id
                  ? 'text-white border-sky-500'
                  : 'text-slate-400 border-transparent hover:text-slate-200'
              }`}
            >
              {label}
            </button>
          ))}
        </nav>

        <button
          type="button"
          onClick={() => void handleQuickSaveSnapshot()}
          className="px-3.5 py-1.5 text-xs font-medium bg-sky-600 hover:bg-sky-500 text-white rounded-md transition-colors whitespace-nowrap shrink-0"
        >
          Save Snapshot
        </button>
      </header>

      {/* Main Content Area */}
      <main className="flex-1 p-3 lg:p-4 max-w-[1680px] w-full mx-auto">
        {activeTab === 'chamber' && (
          <div className="flex flex-col lg:flex-row gap-3.5 items-stretch lg:min-h-[calc(100vh-80px)]">
            <ControlRail
              env={engine.env}
              species={engine.species}
              activeTool={activeTool}
              brushRadius={brushRadius}
              spawnSpeciesId={spawnSpeciesId}
              onToolChange={setActiveTool}
              onBrushRadiusChange={setBrushRadius}
              onSpawnSpeciesChange={setSpawnSpeciesId}
              onEnvChange={handleEnvChange}
              onGodAction={handleGodAction}
            />

            {/* Center Stage: Dominant Microscopy Viewport */}
            <div className="flex-1 min-w-0 flex flex-col gap-3">
              {/* Stage Toolbar */}
              <div className="flex flex-wrap items-center justify-between gap-2 bg-[#0B1220] border border-slate-800 rounded-lg px-3 py-2">
                <div className="flex items-center gap-1.5">
                  <button
                    type="button"
                    onClick={() => setIsRunning((r) => !r)}
                    aria-label={isRunning ? 'Pause simulation' : 'Play simulation'}
                    className={`flex items-center gap-1.5 px-3 py-1.5 rounded-md text-xs font-medium transition-colors whitespace-nowrap ${
                      isRunning
                        ? 'bg-sky-500/20 text-sky-300 border border-sky-500/50'
                        : 'bg-emerald-500/20 text-emerald-300 border border-emerald-500/50'
                    }`}
                  >
                    {isRunning ? <Pause className="w-3.5 h-3.5" aria-hidden="true" /> : <Play className="w-3.5 h-3.5" aria-hidden="true" />}
                    {isRunning ? 'Pause' : 'Play'}
                  </button>
                  <button
                    type="button"
                    onClick={handleStepFrame}
                    aria-label="Step single frame"
                    className="p-1.5 rounded-md bg-[#101929] hover:bg-slate-800 text-slate-300 border border-slate-700 transition-colors"
                  >
                    <SkipForward className="w-3.5 h-3.5" />
                  </button>

                  <div className="flex items-center gap-0.5 bg-[#070B12] border border-slate-800 rounded-md p-0.5 ml-1">
                    {SPEED_OPTIONS.map((sp) => (
                      <button
                        key={sp}
                        type="button"
                        onClick={() => setSpeedMultiplier(sp)}
                        className={`px-1.5 py-0.5 text-[11px] font-mono tabular-nums rounded transition-colors ${
                          speedMultiplier === sp ? 'bg-slate-700 text-white' : 'text-slate-400 hover:text-slate-200'
                        }`}
                      >
                        {sp}×
                      </button>
                    ))}
                  </div>
                </div>

                <div className="flex flex-wrap items-center gap-2">
                  <button
                    type="button"
                    onClick={() => handleGodAction('feed_pulse')}
                    className="flex items-center gap-1 px-2.5 py-1.5 rounded-md bg-emerald-500/15 hover:bg-emerald-500/25 text-emerald-300 border border-emerald-500/40 text-xs font-medium transition-colors whitespace-nowrap"
                  >
                    <Droplets className="w-3.5 h-3.5" aria-hidden="true" />
                    Feed Pulse
                  </button>

                  <div className="flex items-center gap-0.5 bg-[#070B12] border border-slate-800 rounded-md p-0.5">
                    {(
                      [
                        ['darkfield', 'Dark'],
                        ['brightfield', 'Bright'],
                        ['phase', 'Phase'],
                      ] as Array<[OpticsMode, string]>
                    ).map(([mode, lbl]) => (
                      <button
                        key={mode}
                        type="button"
                        onClick={() => handleOpticsChange(mode)}
                        className={`px-2 py-0.5 text-[11px] font-medium rounded transition-colors whitespace-nowrap ${
                          optics === mode ? 'bg-slate-700 text-white' : 'text-slate-400 hover:text-slate-200'
                        }`}
                      >
                        {lbl}
                      </button>
                    ))}
                  </div>
                </div>
              </div>

              {/* Microscopy Canvas */}
              <MicroscopeCanvas
                engineRef={engineRef}
                isRunning={isRunning}
                speedMultiplier={speedMultiplier}
                activeTool={activeTool}
                brushRadius={brushRadius}
                spawnSpeciesId={spawnSpeciesId}
                selectedCellId={selectedCellId}
                optics={optics}
                overlays={overlays}
                onSelectCell={(id) => {
                  setSelectedCellId(id);
                  syncUi();
                }}
                onMutated={syncUi}
                frameVersion={uiTick}
              />

              {/* Compact Overlay Bar + Live Population Sparkline Strip */}
              <div className="bg-[#0B1220] border border-slate-800 rounded-lg px-3.5 py-2.5 space-y-2.5">
                <div className="flex flex-wrap items-center justify-between gap-2 text-[11px]">
                  <div className="flex flex-wrap items-center gap-1.5">
                    {(
                      [
                        ['nutrient', 'Nutrients'],
                        ['toxin', 'Toxins'],
                        ['flow', 'Flow'],
                        ['trails', 'Trails'],
                        ['grid', 'Grid'],
                        ['events', 'Combat FX'],
                      ] as Array<[keyof FieldOverlays, string]>
                    ).map(([k, label]) => (
                      <button
                        key={k}
                        type="button"
                        onClick={() => handleToggleOverlay(k)}
                        aria-pressed={overlays[k]}
                        className={`px-2 py-0.5 rounded border text-[11px] transition-colors whitespace-nowrap ${
                          overlays[k]
                            ? 'bg-slate-800 text-sky-300 border-slate-600'
                            : 'bg-transparent text-slate-500 border-slate-800 hover:text-slate-300'
                        }`}
                      >
                        {label}
                      </button>
                    ))}
                  </div>

                  <div className="flex items-center gap-3 font-mono tabular-nums text-slate-400">
                    <span>t = {engine.simTime.toFixed(1)}s</span>
                    <span aria-hidden="true">·</span>
                    <span className="text-slate-200">{engine.cells.length} cells</span>
                    <span aria-hidden="true">·</span>
                    <span>{engine.totalBirths} births</span>
                    <span aria-hidden="true">·</span>
                    <span>{totalDeaths} deaths</span>
                    <span aria-hidden="true">·</span>
                    <span>H′ {(latestTelemetry?.shannonH ?? 0).toFixed(2)}</span>
                    <span className="hidden xl:inline" aria-hidden="true">·</span>
                    <span className="hidden xl:inline text-emerald-400">Saved {lastAutosaveLabel}</span>
                  </div>
                </div>

                {/* Live Multi-Species Sparkline */}
                <svg
                  viewBox="0 0 600 54"
                  preserveAspectRatio="none"
                  className="w-full h-12 bg-[#070B12] border border-slate-800/80 rounded"
                  aria-label="Live population trend chart"
                >
                  {sparkSlice.length > 1 &&
                    engine.species.map((sp) => {
                      const pts = sparkSlice
                        .map((pt, i) => {
                          const x = (i / Math.max(1, sparkSlice.length - 1)) * 600;
                          const y = 50 - ((pt.counts[sp.id] ?? 0) / sparkMax) * 44;
                          return `${x.toFixed(1)},${y.toFixed(1)}`;
                        })
                        .join(' ');
                      return <polyline key={sp.id} points={pts} fill="none" stroke={sp.color} strokeWidth="1.7" />;
                    })}
                </svg>
              </div>
            </div>

            <RightRail
              species={engine.species}
              counts={counts}
              selectedCell={selectedCell}
              logs={engine.logs}
              onClearSelection={() => setSelectedCellId(null)}
              onSpeciesReplicationChange={handleSpeciesReplicationChange}
              onSpawnSpecies={handleSpawnSpecies}
              onKillSpecies={handleKillSpecies}
              onOpenSpeciesEditor={(id) => {
                setEditingSpeciesId(id);
                setActiveTab('species');
              }}
              onCellAction={handleCellAction}
            />
          </div>
        )}

        {activeTab === 'species' && (
          <SpeciesStudioView
            species={engine.species}
            counts={counts}
            env={engine.env}
            initialEditId={editingSpeciesId}
            onSaveSpecies={handleSaveSpeciesDef}
            onDeleteSpecies={handleDeleteSpeciesDef}
            onSpawnBatch={handleSpawnSpecies}
          />
        )}

        {activeTab === 'analytics' && (
          <AnalyticsView
            telemetry={engine.telemetry}
            species={engine.species}
            kills={engine.kills}
            totalBirths={engine.totalBirths}
            totalMutations={engine.totalMutations}
            env={engine.env}
          />
        )}

        {activeTab === 'experiments' && (
          <ExperimentsView
            experiments={experiments}
            lastAutosaveLabel={lastAutosaveLabel}
            currentCellCount={engine.cells.length}
            currentSimTime={engine.simTime}
            onSaveAs={handleSaveExperimentAs}
            onLoadExperiment={handleLoadExperiment}
            onDeleteExperiment={handleDeleteExperiment}
            onExportExperiment={handleExportExperiment}
            onExportCurrent={() =>
              downloadJsonSnapshot(engine.toSnapshot('export', `CytoLab Run ${engine.simTime.toFixed(0)}s`))
            }
            onImportJson={handleImportJson}
            onNewDish={() => {
              engine.seedInitialEcosystem();
              setSelectedCellId(null);
              setActiveTab('chamber');
              syncUi();
              void performAutosave();
              showToast('Started fresh micro-chamber');
            }}
          />
        )}
      </main>

      {/* Non-intrusive bottom toast */}
      {toast && (
        <div
          role="status"
          className="fixed bottom-4 left-1/2 -translate-x-1/2 z-50 px-4 py-2 rounded-md bg-[#101929] border border-slate-700 text-xs text-slate-100 shadow-lg"
        >
          {toast}
        </div>
      )}
    </div>
  );
}
