import { useState } from 'react';
import { Download } from 'lucide-react';
import {
  causeOfDeathLabel,
  computeEnvironmentSummary,
  totalKillCount,
} from '../sim/biophysics';
import { downloadTelemetryCsv } from '../sim/storage';
import type { CauseOfDeath, EnvironmentParams, KillStats, SpeciesDef, TelemetryPoint } from '../sim/types';

interface Props {
  telemetry: TelemetryPoint[];
  species: SpeciesDef[];
  kills: KillStats;
  totalBirths: number;
  totalMutations: number;
  env: EnvironmentParams;
}

export function AnalyticsView({
  telemetry,
  species,
  kills,
  totalBirths,
  totalMutations,
  env,
}: Props) {
  const [hoverIdx, setHoverIdx] = useState<number | null>(null);
  const latest = telemetry[telemetry.length - 1];
  const envSum = computeEnvironmentSummary(env);
  const allKills = totalKillCount(kills);

  const w = 720;
  const h = 230;
  const padL = 42;
  const padR = 16;
  const padT = 14;
  const padB = 26;
  const innerW = w - padL - padR;
  const innerH = h - padT - padB;

  const maxCount = Math.max(
    10,
    ...telemetry.flatMap((t) => species.map((s) => t.counts[s.id] ?? 0))
  );
  const minTime = telemetry[0]?.time ?? 0;
  const maxTime = Math.max(minTime + 1, telemetry[telemetry.length - 1]?.time ?? 1);

  const xOf = (t: number) => padL + ((t - minTime) / (maxTime - minTime)) * innerW;
  const yOf = (val: number, maxV: number) => padT + innerH - (val / Math.max(1e-4, maxV)) * innerH;

  const maxTrait = Math.max(
    1.6,
    ...telemetry.map((t) => Math.max(t.meanMicScale, t.meanSpeedScale, t.meanDefenseScale))
  );

  const activePoint =
    hoverIdx !== null && telemetry[hoverIdx] ? telemetry[hoverIdx] : latest;

  const killRows = (Object.entries(kills) as Array<[CauseOfDeath, number]>)
    .filter(([, n]) => n > 0)
    .sort((a, b) => b[1] - a[1]);

  return (
    <div className="lab-view-enter space-y-4">
      {/* Top KPI Row */}
      <div className="grid grid-cols-2 md:grid-cols-4 lg:grid-cols-6 gap-3">
        <KpiCard label="Living Cells" value={String(latest?.totalCells ?? 0)} unit="cells" />
        <KpiCard label="Total Biomass" value={(latest?.totalBiomassPg ?? 0).toFixed(0)} unit="pg" />
        <KpiCard label="Shannon H′" value={(latest?.shannonH ?? 0).toFixed(3)} unit="nats" />
        <KpiCard label="Simpson 1−D" value={(latest?.simpsonD ?? 0).toFixed(3)} unit="idx" />
        <KpiCard label="Births / Mut." value={`${totalBirths} / ${totalMutations}`} unit="" />
        <KpiCard label="Total Deaths" value={String(allKills)} unit="lysed" />
      </div>

      {/* Population Dynamics Time-Series */}
      <div className="bg-[#0B1220] border border-slate-800 rounded-lg p-5 space-y-3">
        <div className="flex flex-wrap items-center justify-between gap-3">
          <div>
            <h2 className="text-base font-semibold text-white">Population Dynamics</h2>
            <p className="text-xs text-slate-400">
              Lotka-Volterra predation, competitive exclusion, and resource oscillations over simulated time.
            </p>
          </div>
          <button
            type="button"
            onClick={() => downloadTelemetryCsv(telemetry, species)}
            className="flex items-center gap-1.5 px-3 py-1.5 text-xs font-medium bg-[#101929] hover:bg-slate-800 text-slate-200 border border-slate-700 rounded-md transition-colors whitespace-nowrap"
          >
            <Download className="w-3.5 h-3.5" aria-hidden="true" />
            Export CSV
          </button>
        </div>

        <div className="relative">
          <svg
            viewBox={`0 0 ${w} ${h}`}
            className="w-full h-56 md:h-64 overflow-visible"
            onMouseMove={(e) => {
              if (telemetry.length < 2) return;
              const rect = e.currentTarget.getBoundingClientRect();
              const rx = ((e.clientX - rect.left) / rect.width) * w;
              const frac = Math.max(0, Math.min(1, (rx - padL) / innerW));
              setHoverIdx(Math.round(frac * (telemetry.length - 1)));
            }}
            onMouseLeave={() => setHoverIdx(null)}
          >
            {/* Horizontal grid lines */}
            {[0, 0.25, 0.5, 0.75, 1].map((f) => {
              const y = padT + innerH * (1 - f);
              return (
                <g key={f}>
                  <line x1={padL} y1={y} x2={w - padR} y2={y} stroke="#1E293B" strokeWidth="1" />
                  <text x={padL - 8} y={y + 4} textAnchor="end" fill="#64748B" fontSize="10" fontFamily="JetBrains Mono, monospace">
                    {Math.round(maxCount * f)}
                  </text>
                </g>
              );
            })}

            {/* Time axis labels */}
            {[0, 0.5, 1].map((f) => {
              const tVal = minTime + (maxTime - minTime) * f;
              return (
                <text
                  key={f}
                  x={xOf(tVal)}
                  y={h - 6}
                  textAnchor="middle"
                  fill="#64748B"
                  fontSize="10"
                  fontFamily="JetBrains Mono, monospace"
                >
                  {tVal.toFixed(0)}s
                </text>
              );
            })}

            {/* Species curves */}
            {telemetry.length > 1 &&
              species.map((sp) => {
                const pts = telemetry
                  .map((pt) => `${xOf(pt.time).toFixed(1)},${yOf(pt.counts[sp.id] ?? 0, maxCount).toFixed(1)}`)
                  .join(' ');
                return (
                  <polyline
                    key={sp.id}
                    points={pts}
                    fill="none"
                    stroke={sp.color}
                    strokeWidth="2"
                    strokeLinejoin="round"
                  />
                );
              })}

            {activePoint && hoverIdx !== null && (
              <line
                x1={xOf(activePoint.time)}
                y1={padT}
                x2={xOf(activePoint.time)}
                y2={padT + innerH}
                stroke="#475569"
                strokeWidth="1"
                strokeDasharray="3 3"
              />
            )}
          </svg>
        </div>

        {/* Inline Species Legend with readout at hovered time */}
        <div className="flex flex-wrap items-center gap-x-4 gap-y-1.5 pt-2 border-t border-slate-800/80 text-xs">
          <span className="font-mono text-[11px] text-slate-400 tabular-nums">
            t = {(activePoint?.time ?? 0).toFixed(1)} s
          </span>
          {species.map((sp) => (
            <div key={sp.id} className="flex items-center gap-1.5">
              <span className="w-2.5 h-0.5 inline-block" style={{ backgroundColor: sp.color }} />
              <span className="text-slate-300">{sp.name}</span>
              <span className="font-mono tabular-nums text-slate-400">
                {activePoint?.counts[sp.id] ?? 0}
              </span>
            </div>
          ))}
        </div>
      </div>

      {/* Trait Evolution & Cause of Death Split */}
      <div className="grid grid-cols-1 lg:grid-cols-2 gap-4">
        <div className="bg-[#0B1220] border border-slate-800 rounded-lg p-5 space-y-3">
          <div>
            <h2 className="text-base font-semibold text-white">Evolutionary Trait Drift</h2>
            <p className="text-xs text-slate-400">
              Population-wide mean heritable trait multipliers (relative to founding ancestors = 1.00×).
            </p>
          </div>
          <svg viewBox="0 0 420 175" className="w-full h-44">
            {[0.8, 1.0, 1.25, 1.5].map((val) => {
              const y = 148 - ((val - 0.6) / Math.max(1.0, maxTrait - 0.6)) * 128;
              if (y < 10 || y > 152) return null;
              return (
                <g key={val}>
                  <line x1="36" y1={y} x2="408" y2={y} stroke={val === 1 ? '#334155' : '#1E293B'} strokeDasharray={val === 1 ? '3 3' : undefined} />
                  <text x="30" y={y + 3} textAnchor="end" fill="#64748B" fontSize="9" fontFamily="JetBrains Mono, monospace">
                    {val.toFixed(2)}
                  </text>
                </g>
              );
            })}
            {telemetry.length > 1 && (
              <>
                <polyline
                  points={telemetry
                    .map((t, i) => {
                      const x = 36 + (i / Math.max(1, telemetry.length - 1)) * 372;
                      const y = 148 - ((t.meanMicScale - 0.6) / Math.max(1.0, maxTrait - 0.6)) * 128;
                      return `${x.toFixed(1)},${Math.max(8, Math.min(152, y)).toFixed(1)}`;
                    })
                    .join(' ')}
                  fill="none"
                  stroke="#F43F5E"
                  strokeWidth="2"
                />
                <polyline
                  points={telemetry
                    .map((t, i) => {
                      const x = 36 + (i / Math.max(1, telemetry.length - 1)) * 372;
                      const y = 148 - ((t.meanSpeedScale - 0.6) / Math.max(1.0, maxTrait - 0.6)) * 128;
                      return `${x.toFixed(1)},${Math.max(8, Math.min(152, y)).toFixed(1)}`;
                    })
                    .join(' ')}
                  fill="none"
                  stroke="#38BDF8"
                  strokeWidth="2"
                />
                <polyline
                  points={telemetry
                    .map((t, i) => {
                      const x = 36 + (i / Math.max(1, telemetry.length - 1)) * 372;
                      const y = 148 - ((t.meanDefenseScale - 0.6) / Math.max(1.0, maxTrait - 0.6)) * 128;
                      return `${x.toFixed(1)},${Math.max(8, Math.min(152, y)).toFixed(1)}`;
                    })
                    .join(' ')}
                  fill="none"
                  stroke="#10B981"
                  strokeWidth="2"
                />
              </>
            )}
          </svg>
          <div className="flex flex-wrap gap-4 text-[11px] font-mono tabular-nums text-slate-300">
            <span><span className="inline-block w-2.5 h-0.5 bg-rose-500 mr-1.5 align-middle" />MIC {(latest?.meanMicScale ?? 1).toFixed(2)}×</span>
            <span><span className="inline-block w-2.5 h-0.5 bg-sky-400 mr-1.5 align-middle" />Speed {(latest?.meanSpeedScale ?? 1).toFixed(2)}×</span>
            <span><span className="inline-block w-2.5 h-0.5 bg-emerald-500 mr-1.5 align-middle" />Armor {(latest?.meanDefenseScale ?? 1).toFixed(2)}×</span>
            <span className="text-slate-400">Mean Gen {(latest?.meanGeneration ?? 0).toFixed(1)}</span>
          </div>
        </div>

        {/* Ecological Mortality Breakdown */}
        <div className="bg-[#0B1220] border border-slate-800 rounded-lg p-5 space-y-3">
          <div>
            <h2 className="text-base font-semibold text-white">Causes of Mortality</h2>
            <p className="text-xs text-slate-400">
              Ecological predation, chemical warfare, and abiotic stress deaths recorded since chamber start.
            </p>
          </div>
          {killRows.length === 0 ? (
            <div className="h-44 flex items-center justify-center text-xs text-slate-500 border border-dashed border-slate-800 rounded-md">
              No deaths recorded yet.
            </div>
          ) : (
            <div className="space-y-2.5 pt-1">
              {killRows.map(([cause, count]) => {
                const pct = allKills > 0 ? (count / allKills) * 100 : 0;
                const barColor =
                  cause === 'phagocytosis'
                    ? 'bg-rose-500'
                    : cause === 't6ss'
                      ? 'bg-amber-400'
                      : cause === 'toxin' || cause === 'antibiotic'
                        ? 'bg-orange-500'
                        : 'bg-sky-500';
                return (
                  <div key={cause} className="space-y-1">
                    <div className="flex justify-between text-xs">
                      <span className="text-slate-300">{causeOfDeathLabel(cause)}</span>
                      <span className="font-mono tabular-nums text-slate-400">
                        {count} ({pct.toFixed(1)}%)
                      </span>
                    </div>
                    <div className="h-1.5 bg-slate-800 rounded-full overflow-hidden">
                      <div className={`h-full ${barColor}`} style={{ width: `${Math.max(2, pct)}%` }} />
                    </div>
                  </div>
                );
              })}
            </div>
          )}
        </div>
      </div>

      {/* Active Biophysical Laws & Live Equations Sheet */}
      <div className="bg-[#0B1220] border border-slate-800 rounded-lg p-5 space-y-4">
        <div>
          <h2 className="text-base font-semibold text-white">Active Mathematical & Biophysical Models</h2>
          <p className="text-xs text-slate-400">
            Peer-reviewed equations governing metabolism, diffusion, cell-size division, and warfare in this chamber.
          </p>
        </div>

        <div className="grid grid-cols-1 md:grid-cols-2 lg:grid-cols-3 gap-4 text-xs">
          <EquationCard
            title="Monod Substrate Uptake"
            formula="V = Vmax · S / (Ks + S)"
            note={`Live mean [Glc] = ${(latest?.meanNutrient ?? 0).toFixed(2)} mM`}
          />
          <EquationCard
            title="Ratkowsky Temperature (1983)"
            formula="√μ = b(T − Tmin)(1 − e^{c(T − Tmax)})"
            note={`Chamber T = ${env.temperatureC.toFixed(1)} °C`}
          />
          <EquationCard
            title="Rosso Cardinal pH (1995)"
            formula="f(pH) = (pH−min)(pH−max) / [(pH−min)(pH−max)−(pH−opt)²]"
            note={`Chamber pH = ${env.ph.toFixed(1)}`}
          />
          <EquationCard
            title="Stokes-Einstein Diffusion"
            formula="Dt = kB·T / (6π·η(T)·r)"
            note={`η = ${envSum.viscosity.toFixed(3)} mPa·s · D(1μm) = ${envSum.diff1um.toFixed(3)} μm²/s`}
          />
          <EquationCard
            title="Adder Cell-Size Control (2015)"
            formula="Divide when Δm = m(t) − m₀ ≥ Δm*"
            note={`Global replication = ${env.globalReplicationRate.toFixed(2)}×`}
          />
          <EquationCard
            title="Regoes Antibiotic Hill Curve"
            formula="E(c) = (c/MIC)^κ / (1 + (c/MIC)^κ), κ=3.2"
            note={`Ambient [AB] = ${env.antibioticUgMl.toFixed(0)} μg/mL`}
          />
        </div>
      </div>
    </div>
  );
}

function KpiCard({ label, value, unit }: { label: string; value: string; unit: string }) {
  return (
    <div className="bg-[#0B1220] border border-slate-800 rounded-lg p-3.5">
      <div className="text-[11px] text-slate-400">{label}</div>
      <div className="mt-1 flex items-baseline gap-1.5">
        <span className="text-xl font-mono font-semibold text-white tabular-nums">{value}</span>
        {unit && <span className="text-[10px] font-mono text-slate-500">{unit}</span>}
      </div>
    </div>
  );
}

function EquationCard({ title, formula, note }: { title: string; formula: string; note: string }) {
  return (
    <div className="bg-[#070B12] border border-slate-800 rounded-lg p-3.5 space-y-1.5">
      <div className="font-medium text-slate-200">{title}</div>
      <div className="font-mono text-[11px] text-sky-300 leading-relaxed">{formula}</div>
      <div className="font-mono text-[10px] text-slate-400 tabular-nums">{note}</div>
    </div>
  );
}
