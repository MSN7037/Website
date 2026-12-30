import { useMemo, useState } from 'react';
import { Plus, Trash2, Check } from 'lucide-react';
import { ratkowskyGrowthFactor, rossoPhFactor } from '../sim/biophysics';
import { createCustomSpeciesTemplate } from '../sim/speciesPresets';
import type {
  CellMorphology,
  EnvironmentParams,
  OxygenProfile,
  SpeciesDef,
  TrophicGuild,
  WarfareMode,
} from '../sim/types';
import { SpeciesGlyph } from './SpeciesGlyph';

interface Props {
  species: SpeciesDef[];
  counts: Record<string, number>;
  env: EnvironmentParams;
  initialEditId?: string | null;
  onSaveSpecies: (def: SpeciesDef) => void;
  onDeleteSpecies: (id: string) => void;
  onSpawnBatch: (id: string, count: number) => void;
}

const MORPHOLOGIES: CellMorphology[] = [
  'bacillus',
  'coccus',
  'flagellate',
  'ciliate',
  'amoeba',
  'tetrad',
  'spirillum',
];
const GUILDS: TrophicGuild[] = ['heterotroph', 'predator', 'phototroph', 'extremophile'];
const OXYGEN_PROFILES: OxygenProfile[] = ['aerobe', 'facultative', 'anaerobe'];
const WARFARE_MODES: WarfareMode[] = ['none', 'phagocytosis', 't6ss', 'bacteriocin', 'hybrid'];
const COLOR_SWATCHES = ['#38BDF8', '#10B981', '#F59E0B', '#F43F5E', '#A78BFA', '#2DD4BF', '#FB7185', '#94A3B8'];

export function SpeciesStudioView({
  species,
  counts,
  env,
  initialEditId,
  onSaveSpecies,
  onDeleteSpecies,
  onSpawnBatch,
}: Props) {
  const [selectedId, setSelectedId] = useState<string>(initialEditId || species[0]?.id || '');
  const [draft, setDraft] = useState<SpeciesDef>(() => {
    const found = species.find((s) => s.id === (initialEditId || species[0]?.id));
    return found ? { ...found } : createCustomSpeciesTemplate(species.length);
  });
  const [savedNotice, setSavedNotice] = useState(false);

  const selectSpecies = (sp: SpeciesDef) => {
    setSelectedId(sp.id);
    setDraft({ ...sp });
    setSavedNotice(false);
  };

  const handleNew = () => {
    const created = createCustomSpeciesTemplate(species.length);
    setSelectedId(created.id);
    setDraft(created);
    setSavedNotice(false);
  };

  const handleSave = () => {
    const cleaned: SpeciesDef = {
      ...draft,
      name: draft.name.trim() || 'Unnamed organism',
      commonName: draft.commonName.trim() || 'Custom Species',
      tempOpt: Math.max(draft.tempMin + 2, Math.min(draft.tempMax - 2, draft.tempOpt)),
      phOpt: Math.max(draft.phMin + 0.3, Math.min(draft.phMax - 0.3, draft.phOpt)),
    };
    onSaveSpecies(cleaned);
    setDraft(cleaned);
    setSavedNotice(true);
    setTimeout(() => setSavedNotice(false), 2000);
  };

  // Precompute Ratkowsky & Rosso SVG curves
  const tempCurve = useMemo(() => {
    const pts: string[] = [];
    let maxG = 0.01;
    const raw: number[] = [];
    for (let t = 0; t <= 60; t += 1) {
      const y = ratkowskyGrowthFactor(t, draft.tempMin, draft.tempOpt, draft.tempMax).growth;
      raw.push(y);
      if (y > maxG) maxG = y;
    }
    for (let t = 0; t <= 60; t += 1) {
      const sx = (t / 60) * 260;
      const sy = 90 - (raw[t] / maxG) * 74;
      pts.push(`${sx.toFixed(1)},${sy.toFixed(1)}`);
    }
    return pts.join(' ');
  }, [draft.tempMin, draft.tempOpt, draft.tempMax]);

  const phCurve = useMemo(() => {
    const pts: string[] = [];
    for (let p = 3; p <= 10; p += 0.15) {
      const y = rossoPhFactor(p, draft.phMin, draft.phOpt, draft.phMax).factor;
      const sx = ((p - 3) / 7) * 260;
      const sy = 90 - Math.min(1, y) * 78;
      pts.push(`${sx.toFixed(1)},${sy.toFixed(1)}`);
    }
    return pts.join(' ');
  }, [draft.phMin, draft.phOpt, draft.phMax]);

  const envTempX = (env.temperatureC / 60) * 260;
  const envPhX = ((env.ph - 3) / 7) * 260;
  const isExisting = species.some((s) => s.id === draft.id);

  return (
    <div className="lab-view-enter grid grid-cols-1 lg:grid-cols-[290px_1fr] gap-4">
      {/* Species List Sidebar */}
      <div className="bg-[#0B1220] border border-slate-800 rounded-lg p-3.5 space-y-3 h-fit">
        <div className="flex items-center justify-between">
          <h2 className="text-sm font-semibold text-white">Species Library</h2>
          <button
            type="button"
            onClick={handleNew}
            className="flex items-center gap-1 px-2.5 py-1.5 rounded-md bg-sky-600 hover:bg-sky-500 text-white text-xs font-medium transition-colors whitespace-nowrap"
          >
            <Plus className="w-3.5 h-3.5" aria-hidden="true" />
            New Species
          </button>
        </div>

        <div className="space-y-1.5">
          {species.map((sp) => (
            <button
              key={sp.id}
              type="button"
              onClick={() => selectSpecies(sp)}
              className={`w-full flex items-center gap-2.5 p-2.5 rounded-md border text-left transition-colors ${
                selectedId === sp.id
                  ? 'bg-[#131F35] border-sky-500/60'
                  : 'bg-[#0E1626] border-slate-800/80 hover:border-slate-700'
              }`}
            >
              <SpeciesGlyph morphology={sp.morphology} color={sp.color} accentColor={sp.accentColor} size={28} />
              <div className="min-w-0 flex-1">
                <div className="text-xs font-medium text-slate-100 truncate">{sp.name}</div>
                <div className="text-[11px] text-slate-400 truncate capitalize">
                  {sp.guild} · {sp.warfare === 'none' ? 'passive' : sp.warfare}
                </div>
              </div>
              <span className="font-mono text-xs text-slate-300 tabular-nums">{counts[sp.id] ?? 0}</span>
            </button>
          ))}
        </div>
      </div>

      {/* Species Editor Workbench */}
      <div className="bg-[#0B1220] border border-slate-800 rounded-lg p-5 space-y-6">
        <div className="flex flex-wrap items-center justify-between gap-4 border-b border-slate-800 pb-4">
          <div className="flex items-center gap-4">
            <div className="w-16 h-16 rounded-lg bg-[#070B12] border border-slate-800 flex items-center justify-center">
              <SpeciesGlyph morphology={draft.morphology} color={draft.color} accentColor={draft.accentColor} size={46} />
            </div>
            <div>
              <h1 className="text-xl font-semibold text-white">{draft.name || 'New Species'}</h1>
              <p className="text-xs text-slate-400 capitalize">
                {draft.commonName} · {draft.morphology} · {draft.oxygenProfile}
                {draft.isCustom ? ' · custom' : ' · reference'}
              </p>
            </div>
          </div>

          <div className="flex flex-wrap items-center gap-2">
            {isExisting && (
              <button
                type="button"
                onClick={() => onSpawnBatch(draft.id, 12)}
                className="px-3 py-2 text-xs font-medium bg-[#101929] hover:bg-slate-800 text-slate-200 border border-slate-700 rounded-md transition-colors whitespace-nowrap"
              >
                Spawn +12
              </button>
            )}
            {isExisting && species.length > 1 && (
              <button
                type="button"
                onClick={() => {
                  const remaining = species.filter((s) => s.id !== draft.id);
                  onDeleteSpecies(draft.id);
                  if (remaining[0]) selectSpecies(remaining[0]);
                }}
                aria-label="Delete species"
                className="flex items-center gap-1 px-3 py-2 text-xs font-medium bg-[#101929] hover:bg-rose-950/60 text-slate-400 hover:text-rose-300 border border-slate-800 hover:border-rose-800 rounded-md transition-colors"
              >
                <Trash2 className="w-3.5 h-3.5" aria-hidden="true" />
                Delete
              </button>
            )}
            <button
              type="button"
              onClick={handleSave}
              className="flex items-center gap-1.5 px-4 py-2 text-xs font-medium bg-sky-600 hover:bg-sky-500 text-white rounded-md transition-colors whitespace-nowrap"
            >
              {savedNotice ? <Check className="w-3.5 h-3.5" aria-hidden="true" /> : null}
              {savedNotice ? 'Applied to Chamber' : isExisting ? 'Save Changes' : 'Add to Chamber'}
            </button>
          </div>
        </div>

        {/* Identity & Morphology */}
        <div className="grid grid-cols-1 md:grid-cols-2 lg:grid-cols-4 gap-4">
          <div className="space-y-1">
            <label htmlFor="sp-name" className="text-[11px] text-slate-400">Scientific Name</label>
            <input
              id="sp-name"
              type="text"
              value={draft.name}
              onChange={(e) => setDraft({ ...draft, name: e.target.value })}
              className="w-full bg-[#101929] border border-slate-700 rounded-md px-3 py-1.5 text-sm text-white focus:outline-none focus:border-sky-500"
            />
          </div>
          <div className="space-y-1">
            <label htmlFor="sp-common" className="text-[11px] text-slate-400">Ecological Label</label>
            <input
              id="sp-common"
              type="text"
              value={draft.commonName}
              onChange={(e) => setDraft({ ...draft, commonName: e.target.value })}
              className="w-full bg-[#101929] border border-slate-700 rounded-md px-3 py-1.5 text-sm text-white focus:outline-none focus:border-sky-500"
            />
          </div>
          <div className="space-y-1">
            <label htmlFor="sp-morph" className="text-[11px] text-slate-400">Cell Morphology</label>
            <select
              id="sp-morph"
              value={draft.morphology}
              onChange={(e) => setDraft({ ...draft, morphology: e.target.value as CellMorphology })}
              className="w-full bg-[#101929] border border-slate-700 rounded-md px-3 py-1.5 text-sm text-white capitalize focus:outline-none focus:border-sky-500"
            >
              {MORPHOLOGIES.map((m) => (
                <option key={m} value={m}>{m}</option>
              ))}
            </select>
          </div>
          <div className="space-y-1">
            <span className="text-[11px] text-slate-400 block">Stain Color</span>
            <div className="flex items-center gap-1.5 pt-1">
              {COLOR_SWATCHES.map((c) => (
                <button
                  key={c}
                  type="button"
                  onClick={() => setDraft({ ...draft, color: c })}
                  aria-label={`Select color ${c}`}
                  className={`w-6 h-6 rounded-full border-2 transition-transform ${
                    draft.color === c ? 'border-white scale-110' : 'border-transparent opacity-75 hover:opacity-100'
                  }`}
                  style={{ backgroundColor: c }}
                />
              ))}
            </div>
          </div>
        </div>

        <div className="grid grid-cols-1 md:grid-cols-3 gap-4">
          <div className="space-y-1">
            <label htmlFor="sp-guild" className="text-[11px] text-slate-400">Trophic Guild</label>
            <select
              id="sp-guild"
              value={draft.guild}
              onChange={(e) => {
                const guild = e.target.value as TrophicGuild;
                setDraft({
                  ...draft,
                  guild,
                  photoMaxRate: guild === 'phototroph' ? Math.max(0.9, draft.photoMaxRate || 1.2) : draft.photoMaxRate,
                });
              }}
              className="w-full bg-[#101929] border border-slate-700 rounded-md px-3 py-1.5 text-sm text-white capitalize focus:outline-none focus:border-sky-500"
            >
              {GUILDS.map((g) => (
                <option key={g} value={g}>{g}</option>
              ))}
            </select>
          </div>
          <div className="space-y-1">
            <label htmlFor="sp-o2" className="text-[11px] text-slate-400">Oxygen Metabolism</label>
            <select
              id="sp-o2"
              value={draft.oxygenProfile}
              onChange={(e) => setDraft({ ...draft, oxygenProfile: e.target.value as OxygenProfile })}
              className="w-full bg-[#101929] border border-slate-700 rounded-md px-3 py-1.5 text-sm text-white capitalize focus:outline-none focus:border-sky-500"
            >
              {OXYGEN_PROFILES.map((o) => (
                <option key={o} value={o}>{o}</option>
              ))}
            </select>
          </div>
          <div className="space-y-1">
            <label htmlFor="sp-war" className="text-[11px] text-slate-400">Warfare Mechanism</label>
            <select
              id="sp-war"
              value={draft.warfare}
              onChange={(e) => setDraft({ ...draft, warfare: e.target.value as WarfareMode })}
              className="w-full bg-[#101929] border border-slate-700 rounded-md px-3 py-1.5 text-sm text-white capitalize focus:outline-none focus:border-sky-500"
            >
              {WARFARE_MODES.map((w) => (
                <option key={w} value={w}>{w}</option>
              ))}
            </select>
          </div>
        </div>

        {/* Quantitative Traits Sliders */}
        <div className="grid grid-cols-1 md:grid-cols-3 gap-x-6 gap-y-4 pt-2">
          <ParamSlider label="Base Radius" value={draft.baseRadiusUm} min={1.0} max={9.5} step={0.1} unit="μm" onChange={(v) => setDraft({ ...draft, baseRadiusUm: v })} />
          <ParamSlider label="Swim Speed" value={draft.baseSpeedUmS} min={1} max={36} step={0.5} unit="μm/s" onChange={(v) => setDraft({ ...draft, baseSpeedUmS: v })} />
          <ParamSlider label="Replication Multiplier" value={draft.replicationMultiplier} min={0.1} max={3.5} step={0.05} unit="×" onChange={(v) => setDraft({ ...draft, replicationMultiplier: v })} />

          <ParamSlider label="Monod Vmax" value={draft.vMax} min={0.2} max={3.0} step={0.05} unit="pg/s" onChange={(v) => setDraft({ ...draft, vMax: v })} />
          <ParamSlider label="Monod Ks" value={draft.ks} min={0.4} max={6.0} step={0.1} unit="mM" onChange={(v) => setDraft({ ...draft, ks: v })} />
          <ParamSlider label="Adder ΔMass Fraction" value={draft.adderDeltaFraction} min={0.5} max={1.5} step={0.05} unit="m₀" onChange={(v) => setDraft({ ...draft, adderDeltaFraction: v })} />

          <ParamSlider label="Attack Power" value={draft.attackPower} min={0.05} max={1.6} step={0.05} unit="" onChange={(v) => setDraft({ ...draft, attackPower: v })} />
          <ParamSlider label="Cell Wall Armor" value={draft.defenseWall} min={0.05} max={0.95} step={0.02} unit="" onChange={(v) => setDraft({ ...draft, defenseWall: v })} />
          <ParamSlider label="Bacteriocin Emission" value={draft.toxinEmission} min={0} max={0.6} step={0.02} unit="mM/s" onChange={(v) => setDraft({ ...draft, toxinEmission: v })} />

          <ParamSlider label="Antibiotic MIC" value={draft.baseMicUgMl} min={4} max={90} step={1} unit="μg/mL" onChange={(v) => setDraft({ ...draft, baseMicUgMl: v })} />
          <ParamSlider label="UV DNA Repair" value={draft.uvRepairFactor} min={0.1} max={0.99} step={0.02} unit="" onChange={(v) => setDraft({ ...draft, uvRepairFactor: v })} />
          <ParamSlider label="Chemotaxis Gain" value={draft.chemotaxisGain} min={0.2} max={2.4} step={0.05} unit="" onChange={(v) => setDraft({ ...draft, chemotaxisGain: v })} />
        </div>

        {/* Cardinal Growth Curves */}
        <div className="grid grid-cols-1 md:grid-cols-2 gap-4 pt-3 border-t border-slate-800">
          <div className="bg-[#070B12] border border-slate-800 rounded-lg p-3.5 space-y-2">
            <div className="flex items-center justify-between text-xs">
              <span className="font-medium text-slate-200">Ratkowsky Temperature Curve</span>
              <span className="font-mono text-[11px] text-slate-400 tabular-nums">
                Topt {draft.tempOpt.toFixed(0)}°C · Live {env.temperatureC.toFixed(1)}°C
              </span>
            </div>
            <svg viewBox="0 0 260 100" className="w-full h-24 overflow-visible">
              <line x1="0" y1="90" x2="260" y2="90" stroke="#334155" strokeWidth="1" />
              <line x1={envTempX} y1="6" x2={envTempX} y2="90" stroke="#F59E0B" strokeWidth="1" strokeDasharray="3 3" />
              <polyline points={tempCurve} fill="none" stroke={draft.color} strokeWidth="2.2" />
            </svg>
            <div className="grid grid-cols-3 gap-2">
              <MiniNum label="Tmin (°C)" value={draft.tempMin} min={0} max={25} onChange={(v) => setDraft({ ...draft, tempMin: v })} />
              <MiniNum label="Topt (°C)" value={draft.tempOpt} min={10} max={50} onChange={(v) => setDraft({ ...draft, tempOpt: v })} />
              <MiniNum label="Tmax (°C)" value={draft.tempMax} min={25} max={65} onChange={(v) => setDraft({ ...draft, tempMax: v })} />
            </div>
          </div>

          <div className="bg-[#070B12] border border-slate-800 rounded-lg p-3.5 space-y-2">
            <div className="flex items-center justify-between text-xs">
              <span className="font-medium text-slate-200">Rosso Cardinal pH Curve</span>
              <span className="font-mono text-[11px] text-slate-400 tabular-nums">
                pHopt {draft.phOpt.toFixed(1)} · Live {env.ph.toFixed(1)}
              </span>
            </div>
            <svg viewBox="0 0 260 100" className="w-full h-24 overflow-visible">
              <line x1="0" y1="90" x2="260" y2="90" stroke="#334155" strokeWidth="1" />
              <line x1={envPhX} y1="6" x2={envPhX} y2="90" stroke="#0EA5E9" strokeWidth="1" strokeDasharray="3 3" />
              <polyline points={phCurve} fill="none" stroke={draft.color} strokeWidth="2.2" />
            </svg>
            <div className="grid grid-cols-3 gap-2">
              <MiniNum label="pHmin" value={draft.phMin} min={2} max={6.5} step={0.1} onChange={(v) => setDraft({ ...draft, phMin: v })} />
              <MiniNum label="pHopt" value={draft.phOpt} min={4.5} max={9} step={0.1} onChange={(v) => setDraft({ ...draft, phOpt: v })} />
              <MiniNum label="pHmax" value={draft.phMax} min={7} max={11} step={0.1} onChange={(v) => setDraft({ ...draft, phMax: v })} />
            </div>
          </div>
        </div>

        <div className="space-y-1">
          <label htmlFor="sp-desc" className="text-[11px] text-slate-400">Biological Description</label>
          <textarea
            id="sp-desc"
            rows={2}
            value={draft.description}
            onChange={(e) => setDraft({ ...draft, description: e.target.value })}
            className="w-full bg-[#101929] border border-slate-700 rounded-md px-3 py-2 text-xs text-slate-200 focus:outline-none focus:border-sky-500 resize-none"
          />
        </div>
      </div>
    </div>
  );
}

function ParamSlider({
  label,
  value,
  min,
  max,
  step,
  unit,
  onChange,
}: {
  label: string;
  value: number;
  min: number;
  max: number;
  step: number;
  unit: string;
  onChange: (v: number) => void;
}) {
  return (
    <div className="space-y-1">
      <div className="flex items-center justify-between text-[11px]">
        <span className="text-slate-400">{label}</span>
        <span className="font-mono text-slate-200 tabular-nums">
          {value.toFixed(step < 0.1 ? 2 : step < 1 ? 1 : 0)}{unit ? ` ${unit}` : ''}
        </span>
      </div>
      <input
        type="range"
        min={min}
        max={max}
        step={step}
        value={value}
        onChange={(e) => onChange(parseFloat(e.target.value))}
        className="w-full lab-slider"
      />
    </div>
  );
}

function MiniNum({
  label,
  value,
  min,
  max,
  step = 1,
  onChange,
}: {
  label: string;
  value: number;
  min: number;
  max: number;
  step?: number;
  onChange: (v: number) => void;
}) {
  return (
    <label className="block space-y-0.5">
      <span className="text-[10px] text-slate-500">{label}</span>
      <input
        type="number"
        min={min}
        max={max}
        step={step}
        value={value}
        onChange={(e) => {
          const v = parseFloat(e.target.value);
          if (!Number.isNaN(v)) onChange(v);
        }}
        className="w-full bg-[#101929] border border-slate-700 rounded px-2 py-1 text-[11px] font-mono tabular-nums text-slate-100"
      />
    </label>
  );
}
