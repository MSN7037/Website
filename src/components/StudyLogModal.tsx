import React, { useEffect, useState } from 'react';
import { X } from 'lucide-react';
import type { MathChapter, StudyLog } from '../types/math';
import { validateStudyLogDraft } from '../utils/mathMetrics';

interface StudyLogModalProps {
  open: boolean;
  chapters: MathChapter[];
  defaultChapterId?: string;
  onSave: (log: StudyLog) => void;
  onClose: () => void;
}

export const StudyLogModal: React.FC<StudyLogModalProps> = ({
  open,
  chapters,
  defaultChapterId,
  onSave,
  onClose,
}) => {
  const [chapterId, setChapterId] = useState('');
  const [date, setDate] = useState(new Date().toISOString().slice(0, 10));
  const [questionsCompleted, setQuestionsCompleted] = useState('5');
  const [accuracyPct, setAccuracyPct] = useState('88');
  const [minutesSpent, setMinutesSpent] = useState('45');
  const [notes, setNotes] = useState('');
  const [error, setError] = useState<string | null>(null);

  useEffect(() => {
    if (!open) return;
    const firstValid =
      defaultChapterId ||
      chapters.find((c) => c.completedQuestions < c.totalQuestions)?.id ||
      chapters[0]?.id ||
      '';
    setChapterId(firstValid);
    setDate(new Date().toISOString().slice(0, 10));
    setQuestionsCompleted('5');
    setAccuracyPct('88');
    setMinutesSpent('45');
    setNotes('');
    setError(null);
  }, [open, chapters, defaultChapterId]);

  if (!open) return null;

  const handleSubmit = (e: React.FormEvent) => {
    e.preventDefault();
    const qs = Number.parseInt(questionsCompleted, 10);
    const acc = Number.parseInt(accuracyPct, 10);
    const mins = Number.parseInt(minutesSpent, 10);

    const validationError = validateStudyLogDraft({
      chapterId,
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

    const chapter = chapters.find((c) => c.id === chapterId);
    if (!chapter) {
      setError('Selected chapter could not be found.');
      return;
    }

    onSave({
      id: `log_${Date.now().toString(36)}_${Math.random().toString(36).slice(2, 6)}`,
      chapterId,
      chapterTitle: chapter.title,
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

        {chapters.length === 0 ? (
          <div className="space-y-4">
            <p className="text-sm text-slate-600 dark:text-slate-400">
              Add at least one chapter before logging a study session.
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
                htmlFor="log-chapter"
                className="block text-xs font-medium text-slate-700 dark:text-slate-300 mb-1"
              >
                Chapter
              </label>
              <select
                id="log-chapter"
                value={chapterId}
                onChange={(e) => setChapterId(e.target.value)}
                className="w-full px-3 py-2 text-sm bg-white dark:bg-slate-900 border border-slate-300 dark:border-slate-700 rounded-lg text-slate-900 dark:text-slate-100 focus:outline-none focus:ring-2 focus:ring-indigo-500"
              >
                {chapters.map((ch) => (
                  <option key={ch.id} value={ch.id}>
                    {ch.title} ({ch.completedQuestions}/{ch.totalQuestions})
                  </option>
                ))}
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
