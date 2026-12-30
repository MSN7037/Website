import {
  Crosshair,
  Droplets,
  Flame,
  PlusCircle,
  Radiation,
  RefreshCw,
  Skull,
  Sparkles,
  Trash2,
  Waves,
  Zap,
  Beaker,
} from 'lucide-react';
import type { BoundaryMode, EnvironmentParams, GodTool, SpeciesDef } from '../sim/types';

interface Props {
  env: EnvironmentParams;
  species: SpeciesDef[];
  activeTool: GodTool;
  brushRadius: number;
  spawnSpeciesId: string;
  onToolChange: (tool: GodTool) => void;
  onBrushRadiusChange: (r: number) => void;
  onSpawnSpeciesChange: (id: string) => void;
  onEnvChange: (patch: Partial<EnvironmentParams>) => void;
  onGodAction: (
    action:
      | 'feed_pulse'
      | 'purge_nutrient'
      | 'purge_toxin'
      | 'antibiotic_shock'
      | 'mutagenesis'
      | 'cataclysm'
      | 'reseed'
      | 'clear'
  ) => void;
}

const TOOLS: Array<{ id: GodTool; label: string; icon: typeof Crosshair; activeClass: string }> = [
  { id: 'inspect', label: 'Inspect', icon: Crosshair, activeClass: 'bg-sky-500/20 text-sky-300 border-sky-500/60' },
  { id: 'feed', label: 'Feed', icon: Droplets, activeClass: 'bg-emerald-500/20 text-emerald-300 border-emerald-500/60' },
  { id: 'spawn', label: 'Spawn', icon: PlusCircle, activeClass: 'bg-sky-500/20 text-sky-300 border-sky-500/60' },
  { id: 'toxin', label: 'Toxin', icon: Beaker, activeClass: 'bg-amber-500/20 text-amber-300 border-amber-500/60' },
  { id: 'heat', label: 'Heat', icon: Flame, activeClass: 'bg-rose-500/20 text-rose-300 border-rose-500/60' },
  { id: 'uv', label: 'UV-C', icon: Radiation, activeClass: 'bg-violet-500/20 text-violet-300 border-violet-500/60' },
  { id: 'vortex', label: 'Stir', icon: Waves, activeClass: 'bg-cyan-500/20 text-cyan-300 border-cyan-500/60' },
  { id: 'lyse', label: 'Lyse', icon: Skull, activeClass: 'bg-rose-500/20 text-rose-300 border-rose-500/60' },
];

export function ControlRail({
  env,
  species,
  activeTool,
  brushRadius,
  spawnSpeciesId,
  onToolChange,
  onBrushRadiusChange,
  onSpawnSpeciesChange,
  onEnvChange,
  onGodAction,
}: Props) {
  return (
    <aside className="w-full lg:w-[292px] shrink-0 bg-[#0B1220] border border-slate-800 rounded-lg flex flex-col overflow-hidden lg:max-h-[calc(100vh-80px)]">
      <div className="overflow-y-auto lab-scroll p-3.5 space-y-5">
        {/* Pointer Tool Palette */}
        <section className="space-y-2.5">
          <div className="flex items-center justify-between">
            <h2 className="text-xs font-semibold text-slate-200 tracking-tight">Pointer Tools</h2>
            <span className="text-[11px] font-mono text-slate-400 capitalize">{activeTool}</span>
          </div>
          <div className="grid grid-cols-4 gap-1.5">
            {TOOLS.map((t) => {
              const Icon = t.icon;
              const isActive = activeTool === t.id;
              return (
                <button
                  key={t.id}
                  type="button"
                  onClick={() => onToolChange(t.id)}
                  aria-pressed={isActive}
                  className={`flex flex-col items-center justify-center gap-1 py-2 px-1 rounded-md border text-[11px] font-medium transition-colors whitespace-nowrap ${
                    isActive
                      ? t.activeClass
                      : 'bg-[#101929] text-slate-400 border-slate-800 hover:text-slate-200 hover:border-slate-700'
                  }`}
                >
                  <Icon className="w-3.5 h-3.5" aria-hidden="true" />
                  <span>{t.label}</span>
                </button>
              );
            })}
          </div>

          {activeTool !== 'inspect' && (
            <div className="pt-1 space-y-2">
              <SliderRow
                id="brush-radius"
                label="Brush Radius"
                value={brushRadius}
                min={6}
                max={50}
                step={1}
                display={`${brushRadius} μm`}
                onChange={onBrushRadiusChange}
              />
              {activeTool === 'spawn' && (
                <div className="space-y-1">
                  <label htmlFor="spawn-species-select" className="text-[11px] text-slate-400">
                    Inoculate Species
                  </label>
                  <select
                    id="spawn-species-select"
                    value={spawnSpeciesId}
                    onChange={(e) => onSpawnSpeciesChange(e.target.value)}
                    className="w-full bg-[#101929] border border-slate-700 rounded-md px-2.5 py-1.5 text-xs text-slate-100 focus:outline-none focus:border-sky-500"
                  >
                    {species.map((s) => (
                      <option key={s.id} value={s.id}>
                        {s.name} ({s.commonName})
                      </option>
                    ))}
                  </select>
                </div>
              )}
            </div>
          )}
        </section>

        <div className="border-t border-slate-800/80" />

        {/* Chamber Dimensions & Boundary */}
        <section className="space-y-3">
          <h2 className="text-xs font-semibold text-slate-200 tracking-tight">Chamber Space</h2>
          <SliderRow
            id="chamber-width"
            label="Width"
            value={env.widthUm}
            min={140}
            max={600}
            step={20}
            display={`${env.widthUm} μm`}
            onChange={(v) => onEnvChange({ widthUm: v })}
          />
          <SliderRow
            id="chamber-height"
            label="Height"
            value={env.heightUm}
            min={100}
            max={400}
            step={20}
            display={`${env.heightUm} μm`}
            onChange={(v) => onEnvChange({ heightUm: v })}
          />
          <div className="space-y-1.5">
            <span className="text-[11px] text-slate-400 block">Boundary Condition</span>
            <div className="grid grid-cols-3 gap-1 p-0.5 bg-[#070B12] border border-slate-800 rounded-md">
              {(['reflective', 'agar', 'periodic'] as BoundaryMode[]).map((mode) => (
                <button
                  key={mode}
                  type="button"
                  onClick={() => onEnvChange({ boundary: mode })}
                  className={`py-1 px-1.5 text-[11px] font-medium rounded capitalize transition-colors whitespace-nowrap ${
                    env.boundary === mode
                      ? 'bg-slate-800 text-sky-300'
                      : 'text-slate-400 hover:text-slate-200'
                  }`}
                >
                  {mode}
                </button>
              ))}
            </div>
          </div>
        </section>

        <div className="border-t border-slate-800/80" />

        {/* Medium & Physics Conditions */}
        <section className="space-y-3">
          <h2 className="text-xs font-semibold text-slate-200 tracking-tight">Medium Conditions</h2>
          <SliderRow
            id="env-temp"
            label="Temperature"
            value={env.temperatureC}
            min={0}
            max={60}
            step={0.5}
            display={`${env.temperatureC.toFixed(1)} °C`}
            accent="amber"
            onChange={(v) => onEnvChange({ temperatureC: v })}
          />
          <SliderRow
            id="env-ph"
            label="pH Level"
            value={env.ph}
            min={3.0}
            max={10.0}
            step={0.1}
            display={`pH ${env.ph.toFixed(1)}`}
            onChange={(v) => onEnvChange({ ph: v })}
          />
          <SliderRow
            id="env-o2"
            label="Dissolved O₂"
            value={env.oxygenPct}
            min={0}
            max={100}
            step={1}
            display={`${env.oxygenPct.toFixed(0)} %`}
            onChange={(v) => onEnvChange({ oxygenPct: v })}
          />
          <SliderRow
            id="env-salinity"
            label="Salinity (NaCl)"
            value={env.salinityPct}
            min={0}
            max={10}
            step={0.1}
            display={`${env.salinityPct.toFixed(1)} %`}
            onChange={(v) => onEnvChange({ salinityPct: v })}
          />
          <SliderRow
            id="env-light"
            label="Light Irradiance"
            value={env.lightPct}
            min={0}
            max={100}
            step={1}
            display={`${env.lightPct.toFixed(0)} %`}
            accent="emerald"
            onChange={(v) => onEnvChange({ lightPct: v })}
          />
          <SliderRow
            id="env-antibiotic"
            label="Antibiotic Conc."
            value={env.antibioticUgMl}
            min={0}
            max={100}
            step={1}
            display={`${env.antibioticUgMl.toFixed(0)} μg/mL`}
            accent="rose"
            onChange={(v) => onEnvChange({ antibioticUgMl: v })}
          />
          <SliderRow
            id="env-uv"
            label="UV-C Flux"
            value={env.uvFlux}
            min={0}
            max={10}
            step={0.2}
            display={`${env.uvFlux.toFixed(1)} mW/cm²`}
            accent="rose"
            onChange={(v) => onEnvChange({ uvFlux: v })}
          />
          <SliderRow
            id="env-flow"
            label="Laminar Flow"
            value={env.flowSpeedUmS}
            min={0}
            max={8}
            step={0.2}
            display={`${env.flowSpeedUmS.toFixed(1)} μm/s`}
            onChange={(v) => onEnvChange({ flowSpeedUmS: v })}
          />
        </section>

        <div className="border-t border-slate-800/80" />

        {/* Kinetics, Replication & Evolution */}
        <section className="space-y-3">
          <h2 className="text-xs font-semibold text-slate-200 tracking-tight">Growth & Evolution</h2>
          <SliderRow
            id="env-repl"
            label="Global Replication"
            value={env.globalReplicationRate}
            min={0.1}
            max={4.0}
            step={0.05}
            display={`${env.globalReplicationRate.toFixed(2)}×`}
            accent="emerald"
            onChange={(v) => onEnvChange({ globalReplicationRate: v })}
          />
          <SliderRow
            id="env-chemo"
            label="Chemostat Drip"
            value={env.chemostatFeedRate}
            min={0}
            max={0.5}
            step={0.01}
            display={`${env.chemostatFeedRate.toFixed(2)} mM/s`}
            accent="emerald"
            onChange={(v) => onEnvChange({ chemostatFeedRate: v })}
          />
          <SliderRow
            id="env-mut"
            label="Mutation Rate"
            value={env.mutationRate}
            min={0}
            max={0.5}
            step={0.01}
            display={`${Math.round(env.mutationRate * 100)} %`}
            accent="amber"
            onChange={(v) => onEnvChange({ mutationRate: v })}
          />
          <SliderRow
            id="env-cap"
            label="Carrying Capacity"
            value={env.carryingCapacityCap}
            min={100}
            max={900}
            step={20}
            display={`${env.carryingCapacityCap} cells`}
            onChange={(v) => onEnvChange({ carryingCapacityCap: v })}
          />
        </section>

        <div className="border-t border-slate-800/80" />

        {/* Global God Interventions */}
        <section className="space-y-2.5">
          <h2 className="text-xs font-semibold text-slate-200 tracking-tight">Global Controls</h2>
          <div className="grid grid-cols-2 gap-1.5">
            <button
              type="button"
              onClick={() => onGodAction('feed_pulse')}
              className="flex items-center justify-center gap-1.5 py-2 px-2 rounded-md bg-emerald-500/15 hover:bg-emerald-500/25 text-emerald-300 border border-emerald-500/35 text-[11px] font-medium transition-colors whitespace-nowrap"
            >
              <Droplets className="w-3.5 h-3.5" aria-hidden="true" />
              Feed All
            </button>
            <button
              type="button"
              onClick={() => onGodAction('purge_toxin')}
              className="flex items-center justify-center gap-1.5 py-2 px-2 rounded-md bg-[#101929] hover:bg-slate-800 text-slate-200 border border-slate-700 text-[11px] font-medium transition-colors whitespace-nowrap"
            >
              <Sparkles className="w-3.5 h-3.5" aria-hidden="true" />
              Flush Toxins
            </button>
            <button
              type="button"
              onClick={() => onGodAction('antibiotic_shock')}
              className="flex items-center justify-center gap-1.5 py-2 px-2 rounded-md bg-rose-500/12 hover:bg-rose-500/22 text-rose-300 border border-rose-500/35 text-[11px] font-medium transition-colors whitespace-nowrap"
            >
              <Zap className="w-3.5 h-3.5" aria-hidden="true" />
              Antibiotic
            </button>
            <button
              type="button"
              onClick={() => onGodAction('mutagenesis')}
              className="flex items-center justify-center gap-1.5 py-2 px-2 rounded-md bg-violet-500/15 hover:bg-violet-500/25 text-violet-300 border border-violet-500/35 text-[11px] font-medium transition-colors whitespace-nowrap"
            >
              <Radiation className="w-3.5 h-3.5" aria-hidden="true" />
              Mutate All
            </button>
            <button
              type="button"
              onClick={() => onGodAction('purge_nutrient')}
              className="flex items-center justify-center gap-1.5 py-2 px-2 rounded-md bg-[#101929] hover:bg-slate-800 text-slate-300 border border-slate-700 text-[11px] font-medium transition-colors whitespace-nowrap"
            >
              Starve
            </button>
            <button
              type="button"
              onClick={() => onGodAction('cataclysm')}
              className="flex items-center justify-center gap-1.5 py-2 px-2 rounded-md bg-amber-500/12 hover:bg-amber-500/22 text-amber-300 border border-amber-500/35 text-[11px] font-medium transition-colors whitespace-nowrap"
            >
              Cull 50%
            </button>
            <button
              type="button"
              onClick={() => onGodAction('reseed')}
              className="flex items-center justify-center gap-1.5 py-2 px-2 rounded-md bg-[#101929] hover:bg-slate-800 text-slate-200 border border-slate-700 text-[11px] font-medium transition-colors whitespace-nowrap"
            >
              <RefreshCw className="w-3.5 h-3.5" aria-hidden="true" />
              Reseed
            </button>
            <button
              type="button"
              onClick={() => onGodAction('clear')}
              className="flex items-center justify-center gap-1.5 py-2 px-2 rounded-md bg-[#101929] hover:bg-rose-950/50 text-slate-400 hover:text-rose-300 border border-slate-800 hover:border-rose-800/60 text-[11px] font-medium transition-colors whitespace-nowrap"
            >
              <Trash2 className="w-3.5 h-3.5" aria-hidden="true" />
              Clear Dish
            </button>
          </div>
        </section>
      </div>
    </aside>
  );
}

function SliderRow({
  id,
  label,
  value,
  min,
  max,
  step,
  display,
  accent,
  onChange,
}: {
  id: string;
  label: string;
  value: number;
  min: number;
  max: number;
  step: number;
  display: string;
  accent?: 'amber' | 'rose' | 'emerald';
  onChange: (value: number) => void;
}) {
  return (
    <div className="space-y-1">
      <div className="flex items-center justify-between text-[11px]">
        <label htmlFor={id} className="text-slate-400">
          {label}
        </label>
        <span className="font-mono text-slate-200 tabular-nums">{display}</span>
      </div>
      <input
        id={id}
        type="range"
        min={min}
        max={max}
        step={step}
        value={value}
        onChange={(e) => onChange(parseFloat(e.target.value))}
        className={`w-full lab-slider ${accent ? `accent-${accent}` : ''}`}
      />
    </div>
  );
}
