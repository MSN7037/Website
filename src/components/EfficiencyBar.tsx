import React, { useState } from 'react';
import { SlidersHorizontal } from 'lucide-react';
import type { CourseMetrics } from '../types/math';

interface EfficiencyBarProps {
  metrics: CourseMetrics;
  dailyGoal: number;
  onUpdateGoal: (nextGoal: number) => void;
}

export const EfficiencyBar: React.FC<EfficiencyBarProps> = ({
  metrics,
  dailyGoal,
  onUpdateGoal,
}) => {
  const [editingGoal, setEditingGoal] = useState(false);
  const [goalDraft, setGoalDraft] = useState(String(dailyGoal));

  const score = metrics.academicEfficiencyScore;
  const bandColor =
    score >= 85
      ? 'bg-emerald-600 dark:bg-emerald-500'
      : score >= 70
        ? 'bg-indigo-600 dark:bg-indigo-500'
        : score >= 45
          ? 'bg-amber-600 dark:bg-amber-500'
          : 'bg-rose-600 dark:bg-rose-500';

  const bandTextColor =
    score >= 85
      ? 'text-emerald-700 dark:text-emerald-400'
      : score >= 70
        ? 'text-indigo-700 dark:text-indigo-400'
        : score >= 45
          ? 'text-amber-700 dark:text-amber-400'
          : 'text-rose-700 dark:text-rose-400';

  const handleSaveGoal = (e: React.FormEvent) => {
    e.preventDefault();
    const parsed = Number.parseInt(goalDraft, 10);
    if (Number.isInteger(parsed) && parsed >= 1 && parsed <= 500) {
      onUpdateGoal(parsed);
      setEditingGoal(false);
    }
  };

  return (
    <section
      aria-label="Total Academic Efficiency"
      className="pro-card bg-white dark:bg-[#101726] border border-slate-200/90 dark:border-slate-800/90 rounded-xl p-5"
    >
      <div className="flex flex-wrap items-center justify-between gap-4 mb-3">
        <div>
          <div className="flex items-center gap-2.5">
            <h2 className="text-base font-semibold text-slate-900 dark:text-slate-100">
              Total Academic Efficiency
            </h2>
            <span aria-hidden="true" className="text-slate-300 dark:text-slate-700">
              ·
            </span>
            <span className={`text-sm font-semibold ${bandTextColor}`}>
              {metrics.efficiencyBand}
            </span>
          </div>
          <p className="text-xs text-slate-500 dark:text-slate-400 mt-0.5">
            Composite index combining pace vs. daily goal ({dailyGoal} question(s)/day), mastery accuracy, and study consistency
          </p>
        </div>

        <div className="flex items-center gap-4">
          {!editingGoal ? (
            <button
              type="button"
              onClick={() => {
                setGoalDraft(String(dailyGoal));
                setEditingGoal(true);
              }}
              className="inline-flex items-center gap-1.5 px-3 py-1.5 text-xs font-medium text-slate-700 dark:text-slate-300 border border-slate-200 dark:border-slate-700 rounded-lg hover:bg-slate-50 dark:hover:bg-slate-800 transition-colors whitespace-nowrap shrink-0"
            >
              <SlidersHorizontal className="w-3.5 h-3.5" aria-hidden="true" />
              Daily Target: <span className="font-mono">{dailyGoal}</span>
            </button>
          ) : (
            <form onSubmit={handleSaveGoal} className="flex items-center gap-2">
              <label htmlFor="daily-goal-input" className="sr-only">
                Daily exercise target
              </label>
              <input
                id="daily-goal-input"
                type="number"
                min={1}
                max={500}
                value={goalDraft}
                onChange={(e) => setGoalDraft(e.target.value)}
                className="w-20 px-2.5 py-1 text-xs font-mono bg-white dark:bg-slate-900 border border-slate-300 dark:border-slate-700 rounded-md text-slate-900 dark:text-slate-100"
              />
              <button
                type="submit"
                className="pro-btn px-2.5 py-1 text-xs font-medium bg-indigo-600 text-white rounded-md hover:bg-indigo-700 whitespace-nowrap"
              >
                Save
              </button>
              <button
                type="button"
                onClick={() => setEditingGoal(false)}
                className="px-2 py-1 text-xs text-slate-500 hover:text-slate-800 dark:hover:text-slate-200"
              >
                Cancel
              </button>
            </form>
          )}

          <div className="text-right">
            <span
              data-testid="efficiency-score"
              className="text-2xl font-bold font-mono tabular-nums text-slate-900 dark:text-slate-50"
            >
              {score.toFixed(1)}%
            </span>
          </div>
        </div>
      </div>

      {/* Main Academic Efficiency Progress Bar */}
      <div
        role="progressbar"
        aria-valuenow={Math.round(score)}
        aria-valuemin={0}
        aria-valuemax={100}
        aria-label="Total Academic Efficiency Progress"
        className="w-full h-3.5 bg-slate-100 dark:bg-slate-800/90 rounded-full overflow-hidden border border-slate-200/70 dark:border-slate-700/60"
      >
        <div
          className={`pro-progress h-full ${bandColor} rounded-full`}
          style={{ width: `${Math.min(100, Math.max(0, score))}%` }}
        />
      </div>

      {/* Component Breakdown */}
      <div className="grid grid-cols-1 sm:grid-cols-3 gap-4 mt-4 pt-4 border-t border-slate-100 dark:border-slate-800/80 text-xs">
        <div className="flex items-center justify-between">
          <span className="text-slate-500 dark:text-slate-400">Pace vs. Daily Goal (40%)</span>
          <span className="font-mono font-semibold tabular-nums text-slate-900 dark:text-slate-100">
            {metrics.efficiencyBreakdown.paceScore.toFixed(1)}%
          </span>
        </div>
        <div className="flex items-center justify-between">
          <span className="text-slate-500 dark:text-slate-400">Mastery &amp; Accuracy (35%)</span>
          <span className="font-mono font-semibold tabular-nums text-slate-900 dark:text-slate-100">
            {metrics.efficiencyBreakdown.masteryScore.toFixed(1)}%
          </span>
        </div>
        <div className="flex items-center justify-between">
          <span className="text-slate-500 dark:text-slate-400">Momentum &amp; Consistency (25%)</span>
          <span className="font-mono font-semibold tabular-nums text-slate-900 dark:text-slate-100">
            {metrics.efficiencyBreakdown.consistencyScore.toFixed(1)}%
          </span>
        </div>
      </div>
    </section>
  );
};
