import React, { useEffect, useState } from 'react';
import { X } from 'lucide-react';
import type { MathChapter, MathExercise } from '../types/math';
import { deriveChapterStatus, validateExerciseDraft } from '../utils/mathMetrics';

interface ExerciseModalProps {
  open: boolean;
  initialExercise: MathExercise | null;
  chapters: MathChapter[];
  nextOrder: number;
  onSave: (exercise: MathExercise, isNew: boolean) => void;
  onClose: () => void;
}

const TOPICS = [
  'Calculus',
  'Linear Algebra',
  'Real Analysis',
  'Differential Equations',
  'Multivariable Calculus',
  'Probability & Statistics',
  'Abstract Algebra',
  'Discrete Mathematics',
  'Number Theory',
  'Trigonometry',
  'Geometry',
];

export const ExerciseModal: React.FC<ExerciseModalProps> = ({
  open,
  initialExercise,
  chapters,
  nextOrder,
  onSave,
  onClose,
}) => {
  const isNew = !initialExercise;
  const [title, setTitle] = useState('');
  const [topic, setTopic] = useState('Calculus');
  const [chapterId, setChapterId] = useState('');
  const [totalQuestions, setTotalQuestions] = useState('15');
  const [completedQuestions, setCompletedQuestions] = useState('0');
  const [masteryRating, setMasteryRating] = useState('80');
  const [targetDate, setTargetDate] = useState('2026-12-15');
  const [notes, setNotes] = useState('');
  const [error, setError] = useState<string | null>(null);

  useEffect(() => {
    if (!open) return;
    if (initialExercise) {
      setTitle(initialExercise.title);
      setTopic(initialExercise.topic);
      setChapterId(initialExercise.chapterId ?? '');
      setTotalQuestions(String(initialExercise.totalQuestions));
      setCompletedQuestions(String(initialExercise.completedQuestions));
      setMasteryRating(String(initialExercise.masteryRating));
      setTargetDate(initialExercise.targetDate);
      setNotes(initialExercise.notes);
    } else {
      setTitle('');
      setTopic(chapters[0]?.topic ?? 'Calculus');
      setChapterId('');
      setTotalQuestions('15');
      setCompletedQuestions('0');
      setMasteryRating('80');
      setTargetDate(new Date(Date.now() + 14 * 86400_000).toISOString().slice(0, 10));
      setNotes('');
    }
    setError(null);
  }, [open, initialExercise, chapters]);

  if (!open) return null;

  const handleSubmit = (e: React.FormEvent) => {
    e.preventDefault();
    const parsedTotal = Number.parseInt(totalQuestions, 10);
    const parsedCompleted = Number.parseInt(completedQuestions, 10);
    const parsedMastery = Number.parseInt(masteryRating, 10);

    const validationError = validateExerciseDraft({
      title,
      topic,
      totalQuestions: parsedTotal,
      completedQuestions: parsedCompleted,
      masteryRating: parsedMastery,
      targetDate,
      notes,
    });

    if (validationError) {
      setError(validationError);
      return;
    }

    const exercise: MathExercise = {
      id: initialExercise?.id ?? `ex_${Date.now().toString(36)}_${Math.random().toString(36).slice(2, 6)}`,
      order: initialExercise?.order ?? nextOrder,
      title: title.trim(),
      topic: topic.trim(),
      chapterId: chapterId || undefined,
      totalQuestions: parsedTotal,
      completedQuestions: parsedCompleted,
      masteryRating: parsedMastery,
      status: deriveChapterStatus(parsedCompleted, parsedTotal),
      targetDate,
      notes: notes.trim(),
    };

    onSave(exercise, isNew);
    onClose();
  };

  const topicOptions = TOPICS.includes(topic) ? TOPICS : [topic, ...TOPICS];

  return (
    <div
      className="pro-modal-backdrop fixed inset-0 z-50 flex items-center justify-center bg-slate-950/50 backdrop-blur-[2px] p-4"
      role="dialog"
      aria-modal="true"
      aria-labelledby="exercise-modal-title"
    >
      <div className="pro-modal-dialog max-w-lg w-full bg-white dark:bg-[#101726] border border-slate-200 dark:border-slate-800 rounded-xl p-6 shadow-xl">
        <div className="flex items-center justify-between mb-5">
          <h3
            id="exercise-modal-title"
            className="text-lg font-semibold text-slate-900 dark:text-slate-100"
          >
            {isNew ? 'Add Exercise' : 'Edit Exercise'}
          </h3>
          <button
            type="button"
            onClick={onClose}
            aria-label="Close exercise modal"
            className="p-1.5 rounded-lg text-slate-500 hover:bg-slate-100 dark:hover:bg-slate-800"
          >
            <X className="w-4 h-4" />
          </button>
        </div>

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
              htmlFor="ex-title"
              className="block text-xs font-medium text-slate-700 dark:text-slate-300 mb-1"
            >
              Exercise Name
            </label>
            <input
              id="ex-title"
              type="text"
              value={title}
              onChange={(e) => setTitle(e.target.value)}
              placeholder="e.g., Exercise 1.1 — Limits & Continuity"
              className="w-full px-3 py-2 text-sm bg-white dark:bg-slate-900 border border-slate-300 dark:border-slate-700 rounded-lg text-slate-900 dark:text-slate-100 focus:outline-none focus:ring-2 focus:ring-indigo-500"
            />
          </div>

          <div className="grid grid-cols-1 sm:grid-cols-2 gap-4">
            <div>
              <label
                htmlFor="ex-topic"
                className="block text-xs font-medium text-slate-700 dark:text-slate-300 mb-1"
              >
                Mathematics Topic
              </label>
              <select
                id="ex-topic"
                value={topic}
                onChange={(e) => setTopic(e.target.value)}
                className="w-full px-3 py-2 text-sm bg-white dark:bg-slate-900 border border-slate-300 dark:border-slate-700 rounded-lg text-slate-900 dark:text-slate-100 focus:outline-none focus:ring-2 focus:ring-indigo-500"
              >
                {topicOptions.map((t) => (
                  <option key={t} value={t}>
                    {t}
                  </option>
                ))}
              </select>
            </div>

            <div>
              <label
                htmlFor="ex-target-date"
                className="block text-xs font-medium text-slate-700 dark:text-slate-300 mb-1"
              >
                Target Date
              </label>
              <input
                id="ex-target-date"
                type="date"
                value={targetDate}
                onChange={(e) => setTargetDate(e.target.value)}
                className="w-full px-3 py-2 text-sm font-mono bg-white dark:bg-slate-900 border border-slate-300 dark:border-slate-700 rounded-lg text-slate-900 dark:text-slate-100 focus:outline-none focus:ring-2 focus:ring-indigo-500"
              />
            </div>
          </div>

          {chapters.length > 0 && (
            <div>
              <label
                htmlFor="ex-chapter"
                className="block text-xs font-medium text-slate-700 dark:text-slate-300 mb-1"
              >
                Linked Chapter (optional)
              </label>
              <select
                id="ex-chapter"
                value={chapterId}
                onChange={(e) => setChapterId(e.target.value)}
                className="w-full px-3 py-2 text-sm bg-white dark:bg-slate-900 border border-slate-300 dark:border-slate-700 rounded-lg text-slate-900 dark:text-slate-100 focus:outline-none focus:ring-2 focus:ring-indigo-500"
              >
                <option value="">Standalone exercise</option>
                {chapters.map((ch) => (
                  <option key={ch.id} value={ch.id}>
                    {ch.title}
                  </option>
                ))}
              </select>
            </div>
          )}

          <div className="grid grid-cols-3 gap-3">
            <div>
              <label
                htmlFor="ex-total-qs"
                className="block text-xs font-medium text-slate-700 dark:text-slate-300 mb-1"
              >
                Total qs
              </label>
              <input
                id="ex-total-qs"
                type="number"
                min={1}
                max={10000}
                value={totalQuestions}
                onChange={(e) => setTotalQuestions(e.target.value)}
                className="w-full px-3 py-2 text-sm font-mono bg-white dark:bg-slate-900 border border-slate-300 dark:border-slate-700 rounded-lg text-slate-900 dark:text-slate-100 focus:outline-none focus:ring-2 focus:ring-indigo-500"
              />
            </div>

            <div>
              <label
                htmlFor="ex-completed-qs"
                className="block text-xs font-medium text-slate-700 dark:text-slate-300 mb-1"
              >
                Solved qs
              </label>
              <input
                id="ex-completed-qs"
                type="number"
                min={0}
                max={10000}
                value={completedQuestions}
                onChange={(e) => setCompletedQuestions(e.target.value)}
                className="w-full px-3 py-2 text-sm font-mono bg-white dark:bg-slate-900 border border-slate-300 dark:border-slate-700 rounded-lg text-slate-900 dark:text-slate-100 focus:outline-none focus:ring-2 focus:ring-indigo-500"
              />
            </div>

            <div>
              <label
                htmlFor="ex-mastery"
                className="block text-xs font-medium text-slate-700 dark:text-slate-300 mb-1"
              >
                Mastery (%)
              </label>
              <input
                id="ex-mastery"
                type="number"
                min={0}
                max={100}
                value={masteryRating}
                onChange={(e) => setMasteryRating(e.target.value)}
                className="w-full px-3 py-2 text-sm font-mono bg-white dark:bg-slate-900 border border-slate-300 dark:border-slate-700 rounded-lg text-slate-900 dark:text-slate-100 focus:outline-none focus:ring-2 focus:ring-indigo-500"
              />
            </div>
          </div>

          <div>
            <label
              htmlFor="ex-notes"
              className="block text-xs font-medium text-slate-700 dark:text-slate-300 mb-1"
            >
              Notes (optional)
            </label>
            <textarea
              id="ex-notes"
              rows={2}
              value={notes}
              onChange={(e) => setNotes(e.target.value)}
              placeholder="Tricky questions or method reminders..."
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
              {isNew ? 'Save Exercise' : 'Update Exercise'}
            </button>
          </div>
        </form>
      </div>
    </div>
  );
};
