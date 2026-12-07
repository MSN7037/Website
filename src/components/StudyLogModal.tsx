import React, { useEffect, useState } from 'react';
import { X } from 'lucide-react';
import type { MathChapter, MathExercise, StudyLog } from '../types/math';
import { validateStudyLogDraft } from '../utils/mathMetrics';

interface StudyLogModalProps {
  open: boolean;
  chapters: MathChapter[];
  exercises?: MathExercise[];
  defaultChapterId?: string;
  defaultExerciseId?: string;
  onSave: (log: StudyLog) => void;
  onClose: () => void;
}

export const StudyLogModal: React.FC<StudyLogModalProps> = ({
  open,
  chapters,
  exercises = [],
  defaultChapterId,
  defaultExerciseId,
  onSave,
  onClose,
}) => {
  const [targetKey, setTargetKey] = useState('');
  const [date, setDate] = useState(new Date().toISOString().slice(0, 10));
  const [questionsCompleted, setQuestionsCompleted] = useState('5');
  const [accuracyPct, setAccuracyPct] = useState('88');
  const [minutesSpent, setMinutesSpent] = useState('45');
  const [notes, setNotes] = useState('');
  const [error, setError] = useState<string | null>(null);

  useEffect(() => {
    if (!open) return;
    let initialKey = '';
    if (defaultExerciseId && exercises.some((ex) => ex.id === defaultExerciseId)) {
      initialKey = `ex:${defaultExerciseId}`;
    } else if (defaultChapterId && chapters.some((c) => c.id === defaultChapterId)) {
      initialKey = `ch:${defaultChapterId}`;
    } else if (exercises.length > 0) {
      const nextEx =
        exercises.find((ex) => ex.completedQuestions < ex.totalQuestions) ?? exercises[0];
      initialKey = `ex:${nextEx.id}`;
    } else if (chapters.length > 0) {
      const nextCh =
        chapters.find((c) => c.completedQuestions < c.totalQuestions) ?? chapters[0];
      initialKey = `ch:${nextCh.id}`;
    }

    setTargetKey(initialKey);
    setDate(new Date().toISOString().slice(0, 10));
    setQuestionsCompleted('5');
    setAccuracyPct('88');
    setMinutesSpent('45');
    setNotes('');
    setError(null);
  }, [open, chapters, exercises, defaultChapterId, defaultExerciseId]);

  if (!open) return null;

  const hasTargets = exercises.length > 0 || chapters.length > 0;

  const handleSubmit = (e: React.FormEvent) => {
    e.preventDefault();
    const qs = Number.parseInt(questionsCompleted, 10);
    const acc = Number.parseInt(accuracyPct, 10);
    const mins = Number.parseInt(minutesSpent, 10);

    const isExercise = targetKey.startsWith('ex:');
    const rawId = targetKey.replace(/^(ex|ch):/, '');
    const selectedExercise = isExercise ? exercises.find((ex) => ex.id === rawId) : undefined;
    const selectedChapter = isExercise
      ? chapters.find((ch) => ch.id === selectedExercise?.chapterId)
      : chapters.find((ch) => ch.id === rawId);

    const validationError = validateStudyLogDraft({
      chapterId: selectedChapter?.id ?? '',
      exerciseId: selectedExercise?.id,
      date,
      questionsCompleted: qs,
      accuracyPct: acc,
      minutesSpent: mins,
      notes,
    });

    if (validationError) {
      setError(validationError);
      return;
    }

    if (!selectedExercise && !selectedChapter) {
      setError('Selected exercise or chapter could not be found.');
      return;
    }

    onSave({
      id: `log_${Date.now().toString(36)}_${Math.random().toString(36).slice(2, 6)}`,
      chapterId: selectedChapter?.id ?? '',
      chapterTitle: selectedChapter?.title ?? '',
      exerciseId: selectedExercise?.id,
      exerciseTitle: selectedExercise?.title,
      date,
      questionsCompleted: qs,
      accuracyPct: acc,
      minutesSpent: mins,
      notes: notes.trim(),
    });
    onClose();
  };

  return (
    <div
      className="pro-modal-backdrop fixed inset-0 z-50 flex items-center justify-center bg-slate-950/50 backdrop-blur-[2px] p-4"
      role="dialog"
      aria-modal="true"
      aria-labelledby="study-log-modal-title"
    >
      <div className="pro-modal-dialog max-w-md w-full bg-white dark:bg-[#101726] border border-slate-200 dark:border-slate-800 rounded-xl p-6 shadow-xl">
        <div className="flex items-center justify-between mb-5">
          <h3
            id="study-log-modal-title"
            className="text-lg font-semibold text-slate-900 dark:text-slate-100"
          >
            Log Study Session
          </h3>
          <button
            type="button"
            onClick={onClose}
            aria-label="Close study log modal"
            className="p-1.5 rounded-lg text-slate-500 hover:bg-slate-100 dark:hover:bg-slate-800"
          >
            <X className="w-4 h-4" />
          </button>
        </div>

        {!hasTargets ? (
          <div className="space-y-4">
            <p className="text-sm text-slate-600 dark:text-slate-400">
              Add at least one exercise or chapter before logging a study session.
            </p>
            <div className="flex justify-end">
              <button
                type="button"
                onClick={onClose}
                className="pro-btn px-4 py-2 text-xs font-medium text-white bg-indigo-600 hover:bg-indigo-700 rounded-lg"
              >
                Close
              </button>
            </div>
          </div>
        ) : (
          <form onSubmit={handleSubmit} className="space-y-4">
            {error && (
              <div
                role="alert"
                className="p-3 text-xs font-medium text-rose-700 dark:text-rose-300 bg-rose-50 dark:bg-rose-950/50 border border-rose-200 dark:border-rose-900 rounded-lg"
              >
                {error}
              </div>
            )}

            <div>
              <label
                htmlFor="log-target"
                className="block text-xs font-medium text-slate-700 dark:text-slate-300 mb-1"
              >
                Exercise / Chapter
              </label>
              <select
                id="log-target"
                value={targetKey}
                onChange={(e) => setTargetKey(e.target.value)}
                className="w-full px-3 py-2 text-sm bg-white dark:bg-slate-900 border border-slate-300 dark:border-slate-700 rounded-lg text-slate-900 dark:text-slate-100 focus:outline-none focus:ring-2 focus:ring-indigo-500"
              >
                {exercises.length > 0 && (
                  <optgroup label="Exercises">
                    {exercises.map((ex) => (
                      <option key={ex.id} value={`ex:${ex.id}`}>
                        {ex.title} ({ex.completedQuestions}/{ex.totalQuestions} qs)
                      </option>
                    ))}
                  </optgroup>
                )}
                {chapters.length > 0 && (
                  <optgroup label="Chapters">
                    {chapters.map((ch) => (
                      <option key={ch.id} value={`ch:${ch.id}`}>
                        {ch.title} ({ch.completedQuestions}/{ch.totalQuestions} qs)
                      </option>
                    ))}
                  </optgroup>
                )}
              </select>
            </div>

            <div className="grid grid-cols-2 gap-3">
              <div>
                <label
                  htmlFor="log-date"
                  className="block text-xs font-medium text-slate-700 dark:text-slate-300 mb-1"
                >
                  Session Date
                </label>
                <input
                  id="log-date"
                  type="date"
                  value={date}
                  onChange={(e) => setDate(e.target.value)}
                  className="w-full px-3 py-2 text-sm font-mono bg-white dark:bg-slate-900 border border-slate-300 dark:border-slate-700 rounded-lg text-slate-900 dark:text-slate-100 focus:outline-none focus:ring-2 focus:ring-indigo-500"
                />
              </div>

              <div>
                <label
                  htmlFor="log-questions"
                  className="block text-xs font-medium text-slate-700 dark:text-slate-300 mb-1"
                >
                  Questions Solved
                </label>
                <input
                  id="log-questions"
                  type="number"
                  min={0}
                  max={1000}
                  value={questionsCompleted}
                  onChange={(e) => setQuestionsCompleted(e.target.value)}
                  className="w-full px-3 py-2 text-sm font-mono bg-white dark:bg-slate-900 border border-slate-300 dark:border-slate-700 rounded-lg text-slate-900 dark:text-slate-100 focus:outline-none focus:ring-2 focus:ring-indigo-500"
                />
              </div>
            </div>

            <div className="grid grid-cols-2 gap-3">
              <div>
                <label
                  htmlFor="log-accuracy"
                  className="block text-xs font-medium text-slate-700 dark:text-slate-300 mb-1"
                >
                  Accuracy (%)
                </label>
                <input
                  id="log-accuracy"
                  type="number"
                  min={0}
                  max={100}
                  value={accuracyPct}
                  onChange={(e) => setAccuracyPct(e.target.value)}
                  className="w-full px-3 py-2 text-sm font-mono bg-white dark:bg-slate-900 border border-slate-300 dark:border-slate-700 rounded-lg text-slate-900 dark:text-slate-100 focus:outline-none focus:ring-2 focus:ring-indigo-500"
                />
              </div>

              <div>
                <label
                  htmlFor="log-minutes"
                  className="block text-xs font-medium text-slate-700 dark:text-slate-300 mb-1"
                >
                  Minutes Spent
                </label>
                <input
                  id="log-minutes"
                  type="number"
                  min={1}
                  max={1440}
                  value={minutesSpent}
                  onChange={(e) => setMinutesSpent(e.target.value)}
                  className="w-full px-3 py-2 text-sm font-mono bg-white dark:bg-slate-900 border border-slate-300 dark:border-slate-700 rounded-lg text-slate-900 dark:text-slate-100 focus:outline-none focus:ring-2 focus:ring-indigo-500"
                />
              </div>
            </div>

            <div>
              <label
                htmlFor="log-notes"
                className="block text-xs font-medium text-slate-700 dark:text-slate-300 mb-1"
              >
                Session Notes
              </label>
              <input
                id="log-notes"
                type="text"
                value={notes}
                onChange={(e) => setNotes(e.target.value)}
                placeholder="Which proof technique or problem set did you cover?"
                className="w-full px-3 py-2 text-sm bg-white dark:bg-slate-900 border border-slate-300 dark:border-slate-700 rounded-lg text-slate-900 dark:text-slate-100 focus:outline-none focus:ring-2 focus:ring-indigo-500"
              />
            </div>

            <div className="flex items-center justify-end gap-3 pt-2">
              <button
                type="button"
                onClick={onClose}
                className="px-4 py-2 text-xs font-medium text-slate-700 dark:text-slate-300 border border-slate-200 dark:border-slate-700 rounded-lg hover:bg-slate-50 dark:hover:bg-slate-800 transition-colors"
              >
                Cancel
              </button>
              <button
                type="submit"
                className="pro-btn px-4 py-2 text-xs font-medium text-white bg-indigo-600 hover:bg-indigo-700 rounded-lg shadow-xs"
              >
                Save Session
              </button>
            </div>
          </form>
        )}
      </div>
    </div>
  );
};
