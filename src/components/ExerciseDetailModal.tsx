import React, { useEffect, useMemo, useState } from 'react';
import { Check, Pencil, Plus, Trash2, X } from 'lucide-react';
import type { MathChapter, MathExercise, StudyLog } from '../types/math';
import { computeExerciseStats } from '../utils/mathMetrics';

export interface DailyExerciseQuestionsInput {
  date: string;
  questionsCompleted: number;
  accuracyPct: number;
  minutesSpent: number;
  notes: string;
}

interface ExerciseDetailModalProps {
  open: boolean;
  exercise: MathExercise | null;
  chapters: MathChapter[];
  logs: StudyLog[];
  todayIso: string;
  onAddDailyQuestions: (exerciseId: string, input: DailyExerciseQuestionsInput) => void;
  onEditExercise: (exercise: MathExercise) => void;
  onRequestDeleteExercise: (exercise: MathExercise) => void;
  onDeleteLog: (logId: string) => void;
  onClose: () => void;
}

const STATUS_LABEL = {
  not_started: 'Not Started',
  in_progress: 'In Progress',
  completed: 'Completed',
} as const;

export const ExerciseDetailModal: React.FC<ExerciseDetailModalProps> = ({
  open,
  exercise,
  chapters,
  logs,
  todayIso,
  onAddDailyQuestions,
  onEditExercise,
  onRequestDeleteExercise,
  onDeleteLog,
  onClose,
}) => {
  const [date, setDate] = useState(todayIso);
  const [questionsCompleted, setQuestionsCompleted] = useState('3');
  const [accuracyPct, setAccuracyPct] = useState('88');
  const [minutesSpent, setMinutesSpent] = useState('30');
  const [notes, setNotes] = useState('');
  const [error, setError] = useState<string | null>(null);
  const [savedNotice, setSavedNotice] = useState<string | null>(null);

  useEffect(() => {
    if (!open || !exercise) return;
    const remaining = Math.max(0, exercise.totalQuestions - exercise.completedQuestions);
    setDate(todayIso);
    setQuestionsCompleted(String(remaining > 0 ? Math.min(5, remaining) : 1));
    setAccuracyPct(String(exercise.masteryRating > 0 ? exercise.masteryRating : 85));
    setMinutesSpent('30');
    setNotes('');
    setError(null);
    setSavedNotice(null);
  }, [open, exercise?.id, todayIso]);

  const stats = useMemo(
    () => (exercise ? computeExerciseStats(exercise, logs) : null),
    [exercise, logs],
  );

  const exerciseLogs = useMemo(
    () =>
      exercise
        ? [...logs]
            .filter((l) => l.exerciseId === exercise.id)
            .sort((a, b) => b.date.localeCompare(a.date))
        : [],
    [exercise, logs],
  );

  if (!open || !exercise || !stats) return null;

  const linkedChapter = exercise.chapterId
    ? chapters.find((ch) => ch.id === exercise.chapterId)
    : undefined;

  const handleSubmitDaily = (e: React.FormEvent) => {
    e.preventDefault();
    const qs = Number.parseInt(questionsCompleted, 10);
    const acc = Number.parseInt(accuracyPct, 10);
    const mins = Number.parseInt(minutesSpent, 10);

    if (!/^\d{4}-\d{2}-\d{2}$/.test(date)) {
      setError('Date must use YYYY-MM-DD format.');
      return;
    }
    if (!Number.isInteger(qs) || qs < 1 || qs > 1000) {
      setError('Enter between 1 and 1,000 daily questions.');
      return;
    }
    if (!Number.isInteger(acc) || acc < 0 || acc > 100) {
      setError('Accuracy must be between 0 and 100.');
      return;
    }
    if (!Number.isInteger(mins) || mins < 1 || mins > 1440) {
      setError('Minutes spent must be between 1 and 1,440.');
      return;
    }

    onAddDailyQuestions(exercise.id, {
      date,
      questionsCompleted: qs,
      accuracyPct: acc,
      minutesSpent: mins,
      notes: notes.trim(),
    });
    setError(null);
    setSavedNotice(`Added ${qs} qs on ${date}`);
    setNotes('');
    setTimeout(() => setSavedNotice(null), 3500);
  };

  const barColor =
    stats.completionPct >= 100
      ? 'bg-emerald-600 dark:bg-emerald-500'
      : stats.completionPct > 0
        ? 'bg-indigo-600 dark:bg-indigo-500'
        : 'bg-slate-300 dark:bg-slate-700';

  return (
    <div
      className="pro-modal-backdrop fixed inset-0 z-50 flex items-center justify-center bg-slate-950/50 backdrop-blur-[2px] p-4"
      role="dialog"
      aria-modal="true"
      aria-labelledby="exercise-detail-title"
    >
      <div className="pro-modal-dialog max-w-2xl w-full max-h-[90vh] overflow-y-auto bg-white dark:bg-[#101726] border border-slate-200 dark:border-slate-800 rounded-xl shadow-xl">
        {/* Header */}
        <div className="px-6 py-4 border-b border-slate-200/80 dark:border-slate-800/80 flex flex-wrap items-start justify-between gap-3">
          <div className="min-w-0">
            <h3
              id="exercise-detail-title"
              className="text-lg font-semibold text-slate-900 dark:text-slate-100 truncate"
            >
              {exercise.title}
            </h3>
            <p className="text-xs text-slate-500 dark:text-slate-400 mt-0.5">
              {exercise.topic}
              {linkedChapter ? ` · ${linkedChapter.title}` : ''}
              {' · '}
              <span className="font-medium text-slate-700 dark:text-slate-300">
                {STATUS_LABEL[exercise.status]}
              </span>
              {' · Target '}
              <span className="font-mono">{exercise.targetDate}</span>
            </p>
          </div>

          <div className="flex items-center gap-2 shrink-0">
            <button
              type="button"
              onClick={() => onEditExercise(exercise)}
              className="pro-btn inline-flex items-center gap-1 px-2.5 py-1.5 text-xs font-medium border border-slate-200 dark:border-slate-700 text-slate-700 dark:text-slate-200 rounded-lg hover:bg-slate-50 dark:hover:bg-slate-800"
            >
              <Pencil className="w-3.5 h-3.5" aria-hidden="true" />
              Edit
            </button>
            <button
              type="button"
              onClick={() => onRequestDeleteExercise(exercise)}
              aria-label={`Delete ${exercise.title}`}
              className="pro-btn inline-flex items-center gap-1 px-2.5 py-1.5 text-xs font-medium border border-slate-200 dark:border-slate-700 text-rose-600 dark:text-rose-400 rounded-lg hover:bg-rose-50 dark:hover:bg-rose-950/40"
            >
              <Trash2 className="w-3.5 h-3.5" aria-hidden="true" />
            </button>
            <button
              type="button"
              onClick={onClose}
              aria-label="Close exercise statistics"
              className="p-1.5 rounded-lg text-slate-500 hover:bg-slate-100 dark:hover:bg-slate-800"
            >
              <X className="w-4 h-4" />
            </button>
          </div>
        </div>

        <div className="p-6 space-y-6">
          {/* Progress Bar + 4 Exercise Stat Cells */}
          <div className="space-y-4">
            <div className="space-y-1.5">
              <div className="flex items-center justify-between text-xs">
                <span className="font-medium text-slate-700 dark:text-slate-300">
                  Exercise Completion
                </span>
                <span
                  data-testid="exercise-detail-ratio"
                  className="font-mono font-semibold tabular-nums text-slate-900 dark:text-slate-100"
                >
                  {stats.completedQuestions} / {stats.totalQuestions} qs ({stats.completionPct.toFixed(1)}%)
                </span>
              </div>
              <div className="h-2.5 w-full bg-slate-100 dark:bg-slate-800 rounded-full overflow-hidden">
                <div
                  className={`pro-progress h-full ${barColor} rounded-full`}
                  style={{ width: `${Math.min(100, stats.completionPct)}%` }}
                />
              </div>
            </div>

            <div className="grid grid-cols-2 sm:grid-cols-4 border border-slate-200/80 dark:border-slate-800/80 rounded-lg overflow-hidden">
              <div className="p-3.5 border-b sm:border-b-0 border-r border-slate-200/80 dark:border-slate-800/80">
                <div className="text-[11px] text-slate-500 dark:text-slate-400">Remaining</div>
                <div className="text-base font-bold font-mono tabular-nums text-slate-900 dark:text-slate-50 mt-0.5">
                  {stats.remainingQuestions} qs
                </div>
              </div>
              <div className="p-3.5 border-b sm:border-b-0 sm:border-r border-slate-200/80 dark:border-slate-800/80">
                <div className="text-[11px] text-slate-500 dark:text-slate-400">Mastery</div>
                <div className="text-base font-bold font-mono tabular-nums text-slate-900 dark:text-slate-50 mt-0.5">
                  {exercise.masteryRating}%
                </div>
              </div>
              <div className="p-3.5 border-r border-slate-200/80 dark:border-slate-800/80">
                <div className="text-[11px] text-slate-500 dark:text-slate-400">Avg Accuracy</div>
                <div className="text-base font-bold font-mono tabular-nums text-slate-900 dark:text-slate-50 mt-0.5">
                  {stats.avgAccuracyPct.toFixed(1)}%
                </div>
              </div>
              <div className="p-3.5">
                <div className="text-[11px] text-slate-500 dark:text-slate-400">Time &amp; Sessions</div>
                <div className="text-base font-bold font-mono tabular-nums text-slate-900 dark:text-slate-50 mt-0.5">
                  {stats.totalMinutes}m · {stats.sessionsCount}
                </div>
              </div>
            </div>

            {exercise.notes && (
              <p className="text-xs text-slate-600 dark:text-slate-400">
                Notes: {exercise.notes}
              </p>
            )}
          </div>

          {/* Add Daily Questions Form */}
          <form
            onSubmit={handleSubmitDaily}
            className="p-4 rounded-xl border border-slate-200/90 dark:border-slate-800 bg-slate-50/70 dark:bg-slate-900/50 space-y-3"
          >
            <div className="flex flex-wrap items-center justify-between gap-2">
              <div className="text-xs font-semibold text-slate-900 dark:text-slate-100">
                Add Daily Questions (qs)
              </div>
              <div className="flex items-center gap-1.5">
                {[1, 3, 5, 10].map((preset) => (
                  <button
                    key={preset}
                    type="button"
                    onClick={() => setQuestionsCompleted(String(preset))}
                    className="pro-btn px-2 py-0.5 text-[11px] font-mono font-medium border border-slate-200 dark:border-slate-700 bg-white dark:bg-slate-900 text-slate-700 dark:text-slate-200 rounded hover:border-indigo-400 dark:hover:border-indigo-500"
                  >
                    +{preset} qs
                  </button>
                ))}
              </div>
            </div>

            {savedNotice && (
              <div
                role="status"
                className="inline-flex items-center gap-1 text-xs font-medium text-emerald-700 dark:text-emerald-400"
              >
                <Check className="w-3.5 h-3.5" aria-hidden="true" />
                {savedNotice}
              </div>
            )}

            {error && (
              <div
                role="alert"
                className="p-2.5 text-xs font-medium text-rose-700 dark:text-rose-300 bg-rose-50 dark:bg-rose-950/50 border border-rose-200 dark:border-rose-900 rounded-lg"
              >
                {error}
              </div>
            )}

            <div className="grid grid-cols-2 sm:grid-cols-4 gap-2.5">
              <div>
                <label
                  htmlFor="ex-daily-date"
                  className="block text-[11px] font-medium text-slate-600 dark:text-slate-400 mb-1"
                >
                  Date
                </label>
                <input
                  id="ex-daily-date"
                  type="date"
                  value={date}
                  onChange={(e) => setDate(e.target.value)}
                  className="w-full px-2.5 py-2 text-xs font-mono bg-white dark:bg-slate-900 border border-slate-300 dark:border-slate-700 rounded-lg text-slate-900 dark:text-slate-100 focus:outline-none focus:ring-2 focus:ring-indigo-500"
                />
              </div>

              <div>
                <label
                  htmlFor="ex-daily-qs"
                  className="block text-[11px] font-medium text-slate-600 dark:text-slate-400 mb-1"
                >
                  Daily qs
                </label>
                <input
                  id="ex-daily-qs"
                  type="number"
                  min={1}
                  max={1000}
                  value={questionsCompleted}
                  onChange={(e) => setQuestionsCompleted(e.target.value)}
                  className="w-full px-2.5 py-2 text-xs font-mono bg-white dark:bg-slate-900 border border-slate-300 dark:border-slate-700 rounded-lg text-slate-900 dark:text-slate-100 focus:outline-none focus:ring-2 focus:ring-indigo-500"
                />
              </div>

              <div>
                <label
                  htmlFor="ex-daily-acc"
                  className="block text-[11px] font-medium text-slate-600 dark:text-slate-400 mb-1"
                >
                  Accuracy (%)
                </label>
                <input
                  id="ex-daily-acc"
                  type="number"
                  min={0}
                  max={100}
                  value={accuracyPct}
                  onChange={(e) => setAccuracyPct(e.target.value)}
                  className="w-full px-2.5 py-2 text-xs font-mono bg-white dark:bg-slate-900 border border-slate-300 dark:border-slate-700 rounded-lg text-slate-900 dark:text-slate-100 focus:outline-none focus:ring-2 focus:ring-indigo-500"
                />
              </div>

              <div>
                <label
                  htmlFor="ex-daily-mins"
                  className="block text-[11px] font-medium text-slate-600 dark:text-slate-400 mb-1"
                >
                  Minutes
                </label>
                <input
                  id="ex-daily-mins"
                  type="number"
                  min={1}
                  max={1440}
                  value={minutesSpent}
                  onChange={(e) => setMinutesSpent(e.target.value)}
                  className="w-full px-2.5 py-2 text-xs font-mono bg-white dark:bg-slate-900 border border-slate-300 dark:border-slate-700 rounded-lg text-slate-900 dark:text-slate-100 focus:outline-none focus:ring-2 focus:ring-indigo-500"
                />
              </div>
            </div>

            <div className="flex flex-wrap items-center gap-2.5">
              <input
                aria-label="Daily session notes"
                type="text"
                value={notes}
                onChange={(e) => setNotes(e.target.value)}
                placeholder="Optional note (e.g., solved Q1–Q5)..."
                className="flex-1 min-w-[180px] px-3 py-2 text-xs bg-white dark:bg-slate-900 border border-slate-300 dark:border-slate-700 rounded-lg text-slate-900 dark:text-slate-100 focus:outline-none focus:ring-2 focus:ring-indigo-500"
              />
              <button
                type="submit"
                className="pro-btn inline-flex items-center gap-1.5 px-4 py-2 text-xs font-semibold bg-indigo-600 hover:bg-indigo-700 text-white rounded-lg shadow-xs whitespace-nowrap"
              >
                <Plus className="w-3.5 h-3.5" aria-hidden="true" />
                Add Daily qs
              </button>
            </div>
          </form>

          {/* Daily Log History for this Exercise */}
          <div className="space-y-2.5">
            <h4 className="text-xs font-semibold text-slate-700 dark:text-slate-300">
              Daily Progress History ({exerciseLogs.length})
            </h4>

            {exerciseLogs.length === 0 ? (
              <p className="text-xs text-slate-500 dark:text-slate-400 py-3">
                No daily entries logged for this exercise yet. Add your first set of questions above.
              </p>
            ) : (
              <div className="border border-slate-200/80 dark:border-slate-800/80 rounded-lg divide-y divide-slate-100 dark:divide-slate-800/70">
                {exerciseLogs.map((log) => (
                  <div
                    key={log.id}
                    className="px-3.5 py-2.5 flex items-center justify-between gap-3 text-xs"
                  >
                    <div className="min-w-0">
                      <div className="flex flex-wrap items-center gap-2">
                        <span className="font-mono text-slate-700 dark:text-slate-300">
                          {log.date}
                        </span>
                        <span aria-hidden="true" className="text-slate-300 dark:text-slate-700">
                          ·
                        </span>
                        <span className="font-mono font-semibold text-indigo-700 dark:text-indigo-400">
                          +{log.questionsCompleted} qs
                        </span>
                        <span aria-hidden="true" className="text-slate-300 dark:text-slate-700">
                          ·
                        </span>
                        <span className="font-mono text-slate-600 dark:text-slate-400">
                          {log.accuracyPct}% · {log.minutesSpent}m
                        </span>
                      </div>
                      {log.notes && (
                        <p className="text-[11px] text-slate-500 dark:text-slate-400 truncate mt-0.5">
                          {log.notes}
                        </p>
                      )}
                    </div>

                    <button
                      type="button"
                      onClick={() => onDeleteLog(log.id)}
                      aria-label={`Remove entry from ${log.date}`}
                      className="p-1 text-slate-400 hover:text-rose-600 dark:hover:text-rose-400 rounded shrink-0"
                    >
                      <Trash2 className="w-3.5 h-3.5" aria-hidden="true" />
                    </button>
                  </div>
                ))}
              </div>
            )}
          </div>
        </div>
      </div>
    </div>
  );
};
