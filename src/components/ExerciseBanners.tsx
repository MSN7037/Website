import React from 'react';
import { ChevronRight, Pencil, Plus } from 'lucide-react';
import type { MathChapter, MathExercise } from '../types/math';
import { roundToOneDecimal } from '../utils/mathMetrics';
import { ScrollReveal } from './ScrollReveal';
import { MathTrackLogo } from './MathTrackLogo';

interface ExerciseBannersProps {
  exercises: MathExercise[];
  chapters: MathChapter[];
  onAddExercise: () => void;
  onEditExercise: (exercise: MathExercise) => void;
  onSelectExercise: (exercise: MathExercise) => void;
}

const STATUS_LABEL = {
  not_started: 'Not Started',
  in_progress: 'In Progress',
  completed: 'Completed',
} as const;

export const ExerciseBanners: React.FC<ExerciseBannersProps> = ({
  exercises,
  chapters,
  onAddExercise,
  onEditExercise,
  onSelectExercise,
}) => {
  const sortedExercises = [...exercises].sort((a, b) => a.order - b.order);
  const totalQuestions = sortedExercises.reduce((sum, ex) => sum + Math.max(0, ex.totalQuestions), 0);
  const completedQuestions = sortedExercises.reduce(
    (sum, ex) => sum + Math.min(Math.max(0, ex.completedQuestions), Math.max(0, ex.totalQuestions)),
    0,
  );

  return (
    <section aria-label="Exercises" className="space-y-4">
      <div className="flex flex-wrap items-center justify-between gap-3">
        <div>
          <h3 className="text-base font-semibold text-slate-900 dark:text-slate-100">
            Exercises
          </h3>
          <p className="text-xs text-slate-500 dark:text-slate-400 mt-0.5">
            {sortedExercises.length === 0
              ? 'Add each exercise with its own question count (qs)'
              : `${sortedExercises.length} exercise${sortedExercises.length === 1 ? '' : 's'} · ${completedQuestions} / ${totalQuestions} qs solved · Click any banner for stats & daily qs`}
          </p>
        </div>

        <button
          type="button"
          onClick={onAddExercise}
          className="pro-btn inline-flex items-center gap-1.5 px-3.5 py-2 text-xs font-medium bg-indigo-600 hover:bg-indigo-700 text-white rounded-lg shadow-xs whitespace-nowrap"
        >
          <Plus className="w-3.5 h-3.5" aria-hidden="true" />
          Add Exercise
        </button>
      </div>

      {sortedExercises.length === 0 ? (
        <ScrollReveal variant="up" delayMs={40}>
          <div className="pro-card bg-white dark:bg-[#101726] border border-slate-200/90 dark:border-slate-800/90 rounded-xl p-8 sm:p-10 text-center">
            <div className="max-w-md mx-auto space-y-4">
              <div className="flex justify-center">
                <MathTrackLogo size={42} />
              </div>
              <h4 className="text-base font-semibold text-slate-900 dark:text-slate-100">
                No exercises added yet
              </h4>
              <p className="text-sm text-slate-500 dark:text-slate-400">
                Create an exercise banner with its total qs count. Click any exercise banner anytime to inspect its statistics and add daily qs.
              </p>
              <div className="pt-1">
                <button
                  type="button"
                  onClick={onAddExercise}
                  className="pro-btn inline-flex items-center gap-1.5 px-4 py-2.5 text-sm font-medium bg-indigo-600 hover:bg-indigo-700 text-white rounded-lg shadow-xs whitespace-nowrap"
                >
                  <Plus className="w-4 h-4" aria-hidden="true" />
                  Add First Exercise
                </button>
              </div>
            </div>
          </div>
        </ScrollReveal>
      ) : (
        <div className="grid grid-cols-1 md:grid-cols-2 gap-4">
          {sortedExercises.map((ex, idx) => {
            const pct =
              ex.totalQuestions > 0
                ? roundToOneDecimal((ex.completedQuestions / ex.totalQuestions) * 100)
                : 0;
            const linkedChapter = ex.chapterId
              ? chapters.find((ch) => ch.id === ex.chapterId)
              : undefined;
            const barColor =
              pct >= 100
                ? 'bg-emerald-600 dark:bg-emerald-500'
                : pct > 0
                  ? 'bg-indigo-600 dark:bg-indigo-500'
                  : 'bg-slate-300 dark:bg-slate-700';

            return (
              <ScrollReveal key={ex.id} variant="up" delayMs={Math.min(idx * 40, 200)}>
                <div
                  role="button"
                  tabIndex={0}
                  data-testid={`exercise-banner-${ex.id}`}
                  onClick={() => onSelectExercise(ex)}
                  onKeyDown={(e) => {
                    if (e.key === 'Enter' || e.key === ' ') {
                      e.preventDefault();
                      onSelectExercise(ex);
                    }
                  }}
                  className="pro-card group bg-white dark:bg-[#101726] border border-slate-200/90 dark:border-slate-800/90 hover:border-indigo-400/80 dark:hover:border-indigo-500/70 rounded-xl p-5 space-y-3.5 cursor-pointer transition-colors focus:outline-none focus:ring-2 focus:ring-indigo-500"
                >
                  <div className="flex items-start justify-between gap-3">
                    <div className="min-w-0">
                      <h4 className="text-sm font-semibold text-slate-900 dark:text-slate-100 truncate group-hover:text-indigo-600 dark:group-hover:text-indigo-400 transition-colors">
                        {ex.title}
                      </h4>
                      <p className="text-xs text-slate-500 dark:text-slate-400 mt-0.5 truncate">
                        {ex.topic}
                        {linkedChapter ? ` · ${linkedChapter.title}` : ''}
                        {' · '}
                        <span
                          className={
                            ex.status === 'completed'
                              ? 'text-emerald-700 dark:text-emerald-400 font-medium'
                              : ex.status === 'in_progress'
                                ? 'text-indigo-700 dark:text-indigo-400 font-medium'
                                : ''
                          }
                        >
                          {STATUS_LABEL[ex.status]}
                        </span>
                      </p>
                    </div>

                    <button
                      type="button"
                      onClick={(e) => {
                        e.stopPropagation();
                        onEditExercise(ex);
                      }}
                      aria-label={`Edit ${ex.title}`}
                      className="pro-btn inline-flex items-center gap-1 px-2.5 py-1 text-xs font-medium border border-slate-200 dark:border-slate-700 text-slate-700 dark:text-slate-300 rounded-md hover:bg-slate-50 dark:hover:bg-slate-800 shrink-0"
                    >
                      <Pencil className="w-3 h-3" aria-hidden="true" />
                      Edit
                    </button>
                  </div>

                  <div className="space-y-1.5">
                    <div className="flex items-center justify-between text-xs">
                      <span className="font-mono tabular-nums font-semibold text-slate-800 dark:text-slate-200">
                        {ex.completedQuestions} / {ex.totalQuestions} qs
                      </span>
                      <span className="font-mono tabular-nums text-slate-600 dark:text-slate-400">
                        {pct.toFixed(1)}%
                      </span>
                    </div>
                    <div className="h-2 w-full bg-slate-100 dark:bg-slate-800 rounded-full overflow-hidden">
                      <div
                        className={`pro-progress h-full ${barColor} rounded-full`}
                        style={{ width: `${Math.min(100, pct)}%` }}
                      />
                    </div>
                  </div>

                  <div className="flex items-center justify-between text-[11px] text-slate-500 dark:text-slate-400 pt-0.5">
                    <span className="font-mono tabular-nums">
                      Mastery {ex.masteryRating}% · Target {ex.targetDate}
                    </span>
                    <span className="inline-flex items-center gap-0.5 font-medium text-indigo-600 dark:text-indigo-400">
                      Stats &amp; daily qs
                      <ChevronRight className="w-3.5 h-3.5" aria-hidden="true" />
                    </span>
                  </div>
                </div>
              </ScrollReveal>
            );
          })}
        </div>
      )}
    </section>
  );
};
