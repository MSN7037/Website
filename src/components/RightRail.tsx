import { Copy, Plus, Radiation, Skull, X, Zap } from 'lucide-react';
import { surfaceToVolumeRatio } from '../sim/biophysics';
import type { Cell, EventLogEntry, SpeciesDef } from '../sim/types';
import { SpeciesGlyph } from './SpeciesGlyph';

interface Props {
  species: SpeciesDef[];
  counts: Record<string, number>;
  selectedCell: Cell | null;
  logs: EventLogEntry[];
  onClearSelection: () => void;
  onSpeciesReplicationChange: (speciesId: string, val: number) => void;
  onSpawnSpecies: (speciesId: string, count: number) => void;
  onKillSpecies: (speciesId: string) => void;
  onOpenSpeciesEditor: (speciesId: string) => void;
  onCellAction: (cellId: number, action: 'divide' | 'supercharge' | 'mutate' | 'kill') => void;
}

export function RightRail({
  species,
  counts,
  selectedCell,
  logs,
  onClearSelection,
  onSpeciesReplicationChange,
  onSpawnSpecies,
  onKillSpecies,
  onOpenSpeciesEditor,
  onCellAction,
}: Props) {
  const selectedSp = selectedCell ? species.find((s) => s.id === selectedCell.speciesId) : null;

  return (
    <aside className="w-full lg:w-[292px] shrink-0 bg-[#0B1220] border border-slate-800 rounded-lg flex flex-col overflow-hidden lg:max-h-[calc(100vh-80px)]">
      <div className="overflow-y-auto lab-scroll p-3.5 space-y-5">
        {/* Selected Cell Inspector */}
        {selectedCell && selectedSp ? (
          <section className="space-y-3 bg-[#101929] border border-sky-500/35 rounded-lg p-3">
            <div className="flex items-start justify-between gap-2">
              <div className="flex items-center gap-2 min-w-0">
                <SpeciesGlyph
                  morphology={selectedSp.morphology}
                  color={selectedSp.color}
                  accentColor={selectedSp.accentColor}
                  size={28}
                  className="shrink-0"
                />
                <div className="min-w-0">
                  <div className="text-xs font-semibold text-white truncate">{selectedSp.name}</div>
                  <div className="text-[11px] font-mono text-slate-400 tabular-nums">
                    Cell #{selectedCell.id} · Gen {selectedCell.generation}
                  </div>
                </div>
              </div>
              <button
                type="button"
                onClick={onClearSelection}
                aria-label="Close cell inspector"
                className="p-1 text-slate-400 hover:text-white rounded"
              >
                <X className="w-3.5 h-3.5" />
              </button>
            </div>

            <div className="grid grid-cols-2 gap-x-3 gap-y-1.5 text-[11px]">
              <StatPair label="Age" value={`${selectedCell.age.toFixed(1)} s`} />
              <StatPair label="Radius" value={`${selectedCell.radius.toFixed(2)} μm`} />
              <StatPair label="Mass" value={`${selectedCell.mass.toFixed(1)} pg`} />
              <StatPair label="SA:V" value={`${surfaceToVolumeRatio(selectedCell.radius).toFixed(2)} μm⁻¹`} />
              <StatPair label="Kills" value={`${selectedCell.kills}`} />
              <StatPair label="Offspring" value={`${selectedCell.offspring}`} />
              <StatPair label="Mutations" value={`${selectedCell.mutationCount}`} />
              <StatPair label="DNA Dmg" value={`${Math.round(selectedCell.dnaDamage * 100)} %`} />
            </div>

            <div className="space-y-1.5">
              <BarMeter label="Energy (ATP)" pct={(selectedCell.energy / 1.5) * 100} color="bg-emerald-500" />
              <BarMeter label="Health" pct={selectedCell.health * 100} color="bg-sky-500" />
              <BarMeter
                label="Adder Fission"
                pct={(selectedCell.addedMass / Math.max(0.2, selectedCell.birthMass * selectedSp.adderDeltaFraction)) * 100}
                color="bg-amber-500"
              />
            </div>

            <div className="pt-1 border-t border-slate-800 space-y-1">
              <div className="text-[11px] font-medium text-slate-300">Evolved Genome</div>
              <div className="grid grid-cols-2 gap-x-3 gap-y-0.5 text-[10px] font-mono tabular-nums text-slate-400">
                <span>MIC: {selectedCell.genome.micScale.toFixed(2)}×</span>
                <span>Spd: {selectedCell.genome.speedScale.toFixed(2)}×</span>
                <span>Vmax: {selectedCell.genome.vMaxScale.toFixed(2)}×</span>
                <span>Wall: {selectedCell.genome.defenseScale.toFixed(2)}×</span>
                <span>Atk: {selectedCell.genome.attackScale.toFixed(2)}×</span>
                <span>ΔTopt: {selectedCell.genome.tempOptShift >= 0 ? '+' : ''}{selectedCell.genome.tempOptShift.toFixed(1)}°C</span>
              </div>
            </div>

            <div className="grid grid-cols-2 gap-1.5 pt-1">
              <button
                type="button"
                onClick={() => onCellAction(selectedCell.id, 'divide')}
                className="flex items-center justify-center gap-1 py-1.5 px-2 rounded bg-sky-500/20 hover:bg-sky-500/30 text-sky-300 border border-sky-500/40 text-[11px] font-medium"
              >
                <Copy className="w-3 h-3" aria-hidden="true" />
                Divide
              </button>
              <button
                type="button"
                onClick={() => onCellAction(selectedCell.id, 'supercharge')}
                className="flex items-center justify-center gap-1 py-1.5 px-2 rounded bg-emerald-500/18 hover:bg-emerald-500/28 text-emerald-300 border border-emerald-500/40 text-[11px] font-medium"
              >
                <Zap className="w-3 h-3" aria-hidden="true" />
                Energize
              </button>
              <button
                type="button"
                onClick={() => onCellAction(selectedCell.id, 'mutate')}
                className="flex items-center justify-center gap-1 py-1.5 px-2 rounded bg-violet-500/18 hover:bg-violet-500/28 text-violet-300 border border-violet-500/40 text-[11px] font-medium"
              >
                <Radiation className="w-3 h-3" aria-hidden="true" />
                Mutate
              </button>
              <button
                type="button"
                onClick={() => onCellAction(selectedCell.id, 'kill')}
                className="flex items-center justify-center gap-1 py-1.5 px-2 rounded bg-rose-500/18 hover:bg-rose-500/28 text-rose-300 border border-rose-500/40 text-[11px] font-medium"
              >
                <Skull className="w-3 h-3" aria-hidden="true" />
                Lyse
              </button>
            </div>
          </section>
        ) : (
          <div className="text-[11px] text-slate-400 bg-[#070B12] border border-slate-800/80 rounded-md px-3 py-2">
            Select the Inspect tool and click any cell in the dish to examine its genome, Adder growth progress, or intervene directly.
          </div>
        )}

        {/* Active Species Roster */}
        <section className="space-y-2.5">
          <div className="flex items-center justify-between">
            <h2 className="text-xs font-semibold text-slate-200 tracking-tight">Species Roster</h2>
            <span className="text-[11px] font-mono text-slate-400 tabular-nums">{species.length} total</span>
          </div>

          <div className="space-y-2.5">
            {species.map((sp) => {
              const count = counts[sp.id] ?? 0;
              return (
                <div
                  key={sp.id}
                  className="bg-[#0E1626] border border-slate-800/90 rounded-lg p-2.5 space-y-2"
                >
                  <div className="flex items-center justify-between gap-2">
                    <button
                      type="button"
                      onClick={() => onOpenSpeciesEditor(sp.id)}
                      className="flex items-center gap-2 min-w-0 text-left group"
                    >
                      <SpeciesGlyph
                        morphology={sp.morphology}
                        color={sp.color}
                        accentColor={sp.accentColor}
                        size={24}
                        className="shrink-0"
                      />
                      <div className="min-w-0">
                        <div className="text-[12px] font-medium text-slate-100 group-hover:text-sky-300 truncate transition-colors">
                          {sp.name}
                        </div>
                        <div className="text-[10px] text-slate-400 truncate capitalize">
                          {sp.guild} · {sp.warfare === 'none' ? 'peaceful' : sp.warfare}
                        </div>
                      </div>
                    </button>
                    <span className="font-mono text-sm font-semibold tabular-nums text-white shrink-0">
                      {count}
                    </span>
                  </div>

                  {/* Per-species replication slider */}
                  <div className="space-y-1">
                    <div className="flex items-center justify-between text-[10px]">
                      <label htmlFor={`rep-${sp.id}`} className="text-slate-400">
                        Replication Rate
                      </label>
                      <span className="font-mono tabular-nums text-slate-300">
                        {sp.replicationMultiplier.toFixed(2)}×
                      </span>
                    </div>
                    <input
                      id={`rep-${sp.id}`}
                      type="range"
                      min={0.05}
                      max={3.5}
                      step={0.05}
                      value={sp.replicationMultiplier}
                      onChange={(e) => onSpeciesReplicationChange(sp.id, parseFloat(e.target.value))}
                      className="w-full lab-slider"
                    />
                  </div>

                  <div className="flex items-center justify-end gap-1.5">
                    <button
                      type="button"
                      onClick={() => onSpawnSpecies(sp.id, 10)}
                      aria-label={`Spawn 10 ${sp.name}`}
                      className="flex items-center gap-1 py-1 px-2 rounded bg-slate-800/80 hover:bg-sky-500/20 text-slate-300 hover:text-sky-300 text-[10px] font-medium transition-colors"
                    >
                      <Plus className="w-3 h-3" aria-hidden="true" />
                      10
                    </button>
                    <button
                      type="button"
                      onClick={() => onKillSpecies(sp.id)}
                      aria-label={`Cull all ${sp.name}`}
                      disabled={count === 0}
                      className="py-1 px-2 rounded bg-slate-800/80 hover:bg-rose-500/20 text-slate-400 hover:text-rose-300 disabled:opacity-35 text-[10px] font-medium transition-colors"
                    >
                      Cull
                    </button>
                  </div>
                </div>
              );
            })}
          </div>
        </section>

        <div className="border-t border-slate-800/80" />

        {/* Recent Event Feed */}
        <section className="space-y-2">
          <h2 className="text-xs font-semibold text-slate-200 tracking-tight">Observation Log</h2>
          <div className="space-y-1.5 max-h-44 overflow-y-auto lab-scroll pr-1">
            {logs.length === 0 ? (
              <p className="text-[11px] text-slate-500">No events logged yet.</p>
            ) : (
              logs.slice(0, 14).map((entry) => (
                <div key={entry.id} className="text-[11px] leading-snug text-slate-400 flex gap-2">
                  <span className="font-mono text-[10px] text-slate-500 tabular-nums shrink-0">
                    {entry.time.toFixed(0)}s
                  </span>
                  <span
                    className={
                      entry.kind === 'extinction'
                        ? 'text-rose-300'
                        : entry.kind === 'evolution'
                          ? 'text-violet-300'
                          : entry.kind === 'god'
                            ? 'text-amber-200'
                            : 'text-slate-300'
                    }
                  >
                    {entry.message}
                  </span>
                </div>
              ))
            )}
          </div>
        </section>
      </div>
    </aside>
  );
}

function StatPair({ label, value }: { label: string; value: string }) {
  return (
    <div className="flex items-center justify-between gap-1">
      <span className="text-slate-500">{label}</span>
      <span className="font-mono text-slate-200 tabular-nums">{value}</span>
    </div>
  );
}

function BarMeter({ label, pct, color }: { label: string; pct: number; color: string }) {
  const clamped = Math.max(0, Math.min(100, pct));
  return (
    <div className="space-y-0.5">
      <div className="flex justify-between text-[10px] text-slate-400">
        <span>{label}</span>
        <span className="font-mono tabular-nums">{clamped.toFixed(0)}%</span>
      </div>
      <div className="h-1.5 w-full bg-slate-800 rounded-full overflow-hidden">
        <div className={`h-full ${color} transition-all duration-150`} style={{ width: `${clamped}%` }} />
      </div>
    </div>
  );
}
