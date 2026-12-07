import React, { useMemo, useState } from 'react';
import type { MathChapter, MathExercise, TrendPoint } from '../types/math';
import { roundToOneDecimal } from '../utils/mathMetrics';

interface TrendChartsProps {
  points: TrendPoint[];
  chapters: MathChapter[];
  exercises?: MathExercise[];
  timeframe: '7d' | '14d' | 'all';
  onTimeframeChange: (tf: '7d' | '14d' | 'all') => void;
}

export const TrendCharts: React.FC<TrendChartsProps> = ({
  points,
  chapters,
  exercises = [],
  timeframe,
  onTimeframeChange,
}) => {
  const [hoveredIdx, setHoveredIdx] = useState<number | null>(null);

  const chartGeometry = useMemo(() => {
    const width = 680;
    const height = 250;
    const padLeft = 42;
    const padRight = 18;
    const padTop = 20;
    const padBottom = 34;
    const innerW = width - padLeft - padRight;
    const innerH = height - padTop - padBottom;

    if (points.length === 0) {
      return { width, height, padLeft, padTop, innerW, innerH, coords: [], maxDaily: 10 };
    }

    const maxDaily = Math.max(10, ...points.map((p) => p.questionsSolved));
    const stepX = points.length > 1 ? innerW / (points.length - 1) : innerW / 2;

    const coords = points.map((pt, idx) => {
      const x = points.length > 1 ? padLeft + idx * stepX : padLeft + innerW / 2;
      const yPct = padTop + innerH - (pt.cumulativePct / 100) * innerH;
      const barH = (pt.questionsSolved / maxDaily) * (innerH * 0.65);
      const barY = padTop + innerH - barH;
      return { x, yPct, barH, barY, pt };
    });

    return { width, height, padLeft, padTop, innerW, innerH, coords, maxDaily };
  }, [points]);

  const breakdownItems = useMemo(() => {
    const linkedChapterIds = new Set(
      exercises.map((ex) => ex.chapterId).filter((id): id is string => Boolean(id)),
    );
    const sortedExercises = [...exercises]
      .sort((a, b) => a.order - b.order)
      .map((ex) => ({
        id: `ex-${ex.id}`,
        title: ex.title,
        subtitle: ex.topic,
        totalQuestions: ex.totalQuestions,
        completedQuestions: ex.completedQuestions,
      }));
    const unlinkedChapters = [...chapters]
      .filter((ch) => !linkedChapterIds.has(ch.id))
      .sort((a, b) => a.order - b.order)
      .map((ch) => ({
        id: `ch-${ch.id}`,
        title: ch.title,
        subtitle: ch.topic,
        totalQuestions: ch.totalQuestions,
        completedQuestions: ch.completedQuestions,
      }));
    return [...sortedExercises, ...unlinkedChapters];
  }, [chapters, exercises]);

  const activePoint =
    hoveredIdx !== null && chartGeometry.coords[hoveredIdx]
      ? chartGeometry.coords[hoveredIdx]
      : chartGeometry.coords[chartGeometry.coords.length - 1] ?? null;

  const polylinePath = chartGeometry.coords
    .map((c, idx) => `${idx === 0 ? 'M' : 'L'} ${c.x.toFixed(1)} ${c.yPct.toFixed(1)}`)
    .join(' ');

  const areaPath =
    chartGeometry.coords.length > 0
      ? `${polylinePath} L ${chartGeometry.coords[chartGeometry.coords.length - 1].x.toFixed(1)} ${(chartGeometry.padTop + chartGeometry.innerH).toFixed(1)} L ${chartGeometry.coords[0].x.toFixed(1)} ${(chartGeometry.padTop + chartGeometry.innerH).toFixed(1)} Z`
      : '';

  return (
    <div className="grid grid-cols-1 xl:grid-cols-12 gap-6">
      {/* Left: Time-Series Syllabus & Velocity Trend Chart */}
      <div className="xl:col-span-7 pro-card bg-white dark:bg-[#101726] border border-slate-200/90 dark:border-slate-800/90 rounded-xl p-5 flex flex-col justify-between">
        <div className="flex flex-wrap items-start justify-between gap-4 mb-4">
          <div>
            <h3 className="text-base font-semibold text-slate-900 dark:text-slate-100">
              Syllabus Velocity &amp; Completion Trend
            </h3>
            <p className="text-xs text-slate-500 dark:text-slate-400 mt-0.5">
              Cumulative syllabus % (line) and daily questions solved (bars)
            </p>
          </div>

          <div
            role="group"
            aria-label="Trend Timeframe"
            className="flex items-center gap-1 p-1 bg-slate-100 dark:bg-slate-900 border border-slate-200/70 dark:border-slate-800 rounded-lg"
          >
            {(['7d', '14d', 'all'] as const).map((tf) => (
              <button
                key={tf}
                type="button"
                onClick={() => onTimeframeChange(tf)}
                className={`px-2.5 py-1 text-xs font-medium rounded-md whitespace-nowrap shrink-0 ${
                  timeframe === tf
                    ? 'bg-white dark:bg-slate-700 text-slate-900 dark:text-white shadow-xs'
                    : 'text-slate-600 dark:text-slate-400 hover:text-slate-900 dark:hover:text-slate-100'
                }`}
              >
                {tf === '7d' ? '7 Days' : tf === '14d' ? '14 Days' : 'All Time'}
              </button>
            ))}
          </div>
        </div>

        {/* Active Inspection Strip */}
        <div className="flex flex-wrap items-center gap-x-5 gap-y-1 text-xs mb-3 min-h-[20px] text-slate-600 dark:text-slate-300">
          {activePoint ? (
            <>
              <span className="font-medium text-slate-900 dark:text-slate-100">
                {activePoint.pt.date}
              </span>
              <span className="font-mono tabular-nums">
                Syllabus: {activePoint.pt.cumulativePct.toFixed(1)}%
              </span>
              <span className="font-mono tabular-nums">
                Solved: {activePoint.pt.questionsSolved} qs
              </span>
              <span className="font-mono tabular-nums">
                Duration: {activePoint.pt.minutesSpent} min
              </span>
              {activePoint.pt.accuracyPct !== null && (
                <span className="font-mono tabular-nums">
                  Accuracy: {activePoint.pt.accuracyPct.toFixed(1)}%
                </span>
              )}
            </>
          ) : (
            <span className="text-slate-500 dark:text-slate-400">
              Log a study session to plot your historical trend line.
            </span>
          )}
        </div>

        {points.length > 0 ? (
          <div className="w-full overflow-x-auto">
            <svg
              viewBox={`0 0 ${chartGeometry.width} ${chartGeometry.height}`}
              className="w-full h-auto min-w-[460px]"
              role="img"
              aria-label="Mathematics progress trend chart over time"
            >
              <defs>
                <linearGradient id="eulerAreaGrad" x1="0" y1="0" x2="0" y2="1">
                  <stop offset="0%" stopColor="#4F46E5" stopOpacity="0.24" />
                  <stop offset="100%" stopColor="#4F46E5" stopOpacity="0.01" />
                </linearGradient>
              </defs>

              {/* Y-Axis Gridlines (0%, 25%, 50%, 75%, 100%) */}
              {[0, 25, 50, 75, 100].map((tick) => {
                const y =
                  chartGeometry.padTop +
                  chartGeometry.innerH -
                  (tick / 100) * chartGeometry.innerH;
                return (
                  <g key={tick}>
                    <line
                      x1={chartGeometry.padLeft}
                      x2={chartGeometry.width - 18}
                      y1={y}
                      y2={y}
                      stroke="currentColor"
                      className="text-slate-200 dark:text-slate-800"
                      strokeDasharray={tick === 0 ? undefined : '3 3'}
                    />
                    <text
                      x={chartGeometry.padLeft - 8}
                      y={y + 3.5}
                      textAnchor="end"
                      className="fill-slate-400 dark:fill-slate-500 text-[10px] font-mono"
                    >
                      {tick}%
                    </text>
                  </g>
                );
              })}

              {/* Area Fill */}
              {areaPath && <path d={areaPath} fill="url(#eulerAreaGrad)" />}

              {/* Daily Questions Bars */}
              {chartGeometry.coords.map((c, idx) => {
                const barWidth = Math.max(8, Math.min(20, chartGeometry.innerW / Math.max(1, points.length) * 0.42));
                const isActive = hoveredIdx === idx;
                return (
                  <rect
                    key={c.pt.date}
                    x={c.x - barWidth / 2}
                    y={c.barY}
                    width={barWidth}
                    height={c.barH > 0 ? Math.max(2, c.barH) : 0}
                    rx={3}
                    className={
                      isActive
                        ? 'fill-indigo-500/55 dark:fill-indigo-400/60 transition-colors'
                        : 'fill-slate-300/75 dark:fill-slate-700/80 transition-colors'
                    }
                  />
                );
              })}

              {/* Cumulative Syllabus Line */}
              {polylinePath && (
                <path
                  d={polylinePath}
                  fill="none"
                  stroke="currentColor"
                  strokeWidth={2.5}
                  strokeLinecap="round"
                  strokeLinejoin="round"
                  className="text-indigo-600 dark:text-indigo-400"
                />
              )}

              {/* Data Points + Hover Hit Targets */}
              {chartGeometry.coords.map((c, idx) => {
                const isActive = hoveredIdx === idx;
                const showLabel =
                  points.length <= 8 || idx === 0 || idx === points.length - 1 || idx % 2 === 0;
                return (
                  <g
                    key={c.pt.date}
                    onMouseEnter={() => setHoveredIdx(idx)}
                    onMouseLeave={() => setHoveredIdx(null)}
                    className="cursor-pointer"
                  >
                    <rect
                      x={c.x - 16}
                      y={chartGeometry.padTop}
                      width={32}
                      height={chartGeometry.innerH + 22}
                      fill="transparent"
                    />
                    <circle
                      cx={c.x}
                      cy={c.yPct}
                      r={isActive ? 5.5 : 3.5}
                      className="fill-white dark:fill-slate-900 stroke-indigo-600 dark:stroke-indigo-400 transition-all duration-150"
                      strokeWidth={2.2}
                    />
                    {showLabel && (
                      <text
                        x={c.x}
                        y={chartGeometry.height - 10}
                        textAnchor="middle"
                        className="fill-slate-500 dark:fill-slate-400 text-[10px] font-mono"
                      >
                        {c.pt.label}
                      </text>
                    )}
                  </g>
                );
              })}
            </svg>
          </div>
        ) : (
          <div className="h-56 flex items-center justify-center border border-dashed border-slate-200 dark:border-slate-800 rounded-lg text-sm text-slate-500 dark:text-slate-400">
            No study logs recorded yet.
          </div>
        )}
      </div>

      {/* Right: Exercise & Chapter Completion Graphical Bars */}
      <div className="xl:col-span-5 pro-card bg-white dark:bg-[#101726] border border-slate-200/90 dark:border-slate-800/90 rounded-xl p-5 flex flex-col">
        <div className="mb-4">
          <h3 className="text-base font-semibold text-slate-900 dark:text-slate-100">
            {exercises.length > 0 ? 'Exercise Completion Breakdown' : 'Chapter Completion Breakdown'}
          </h3>
          <p className="text-xs text-slate-500 dark:text-slate-400 mt-0.5">
            Question completion across {exercises.length > 0 ? 'exercises and syllabus items' : 'chapters'}
          </p>
        </div>

        {breakdownItems.length === 0 ? (
          <div className="flex-1 flex items-center justify-center text-sm text-slate-500 dark:text-slate-400 py-10">
            Add exercises or chapters to visualize completion.
          </div>
        ) : (
          <div className="space-y-3.5 overflow-y-auto max-h-[280px] pr-1">
            {breakdownItems.map((item) => {
              const pct =
                item.totalQuestions > 0
                  ? roundToOneDecimal((item.completedQuestions / item.totalQuestions) * 100)
                  : 0;
              const barColor =
                pct >= 100
                  ? 'bg-emerald-600 dark:bg-emerald-500'
                  : pct > 0
                    ? 'bg-indigo-600 dark:bg-indigo-500'
                    : 'bg-slate-300 dark:bg-slate-700';

              return (
                <div key={item.id} className="space-y-1.5">
                  <div className="flex items-center justify-between gap-2 text-xs">
                    <span className="font-medium text-slate-800 dark:text-slate-200 truncate">
                      {item.title}
                    </span>
                    <span className="font-mono tabular-nums text-slate-600 dark:text-slate-400 shrink-0">
                      {item.completedQuestions}/{item.totalQuestions} qs · {pct}%
                    </span>
                  </div>
                  <div className="h-2 w-full bg-slate-100 dark:bg-slate-800 rounded-full overflow-hidden">
                    <div
                      className={`pro-progress h-full ${barColor} rounded-full`}
                      style={{ width: `${Math.min(100, pct)}%` }}
                    />
                  </div>
                </div>
              );
            })}
          </div>
        )}
      </div>
    </div>
  );
};
