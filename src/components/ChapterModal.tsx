import React, { useEffect, useState } from 'react';
import { X } from 'lucide-react';
import type { MathChapter } from '../types/math';
import { deriveChapterStatus, validateChapterDraft } from '../utils/mathMetrics';

interface ChapterModalProps {
  open: boolean;
  initialChapter: MathChapter | null;
  nextOrder: number;
  onSave: (chapter: MathChapter, isNew: boolean) => void;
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
];

export const ChapterModal: React.FC<ChapterModalProps> = ({
  open,
  initialChapter,
  nextOrder,
  onSave,
  onClose,
}) => {
  const isNew = !initialChapter;
  const [title, setTitle] = useState('');
  const [topic, setTopic] = useState('Calculus');
  const [totalQuestions, setTotalQuestions] = useState('20');
  const [completedQuestions, setCompletedQuestions] = useState('0');
  const [masteryRating, setMasteryRating] = useState('80');
  const [targetDate, setTargetDate] = useState('2026-12-15');
  const [notes, setNotes] = useState('');
  const [error, setError] = useState<string | null>(null);

  useEffect(() => {
    if (!open) return;
    if (initialChapter) {
      setTitle(initialChapter.title);
      setTopic(initialChapter.topic);
      setTotalQuestions(String(initialChapter.totalQuestions));
      setCompletedQuestions(String(initialChapter.completedQuestions));
      setMasteryRating(String(initialChapter.masteryRating));
      setTargetDate(initialChapter.targetDate);
      setNotes(initialChapter.notes);
    } else {
      setTitle('');
      setTopic('Calculus');
      setTotalQuestions('20');
      setCompletedQuestions('0');
      setMasteryRating('80');
      setTargetDate(new Date(Date.now() + 14 * 86400_000).toISOString().slice(0, 10));
      setNotes('');
    }
    setError(null);
  }, [open, initialChapter]);

  if (!open) return null;

  const handleSubmit = (e: React.FormEvent) => {
    e.preventDefault();
    const parsedTotal = Number.parseInt(totalQuestions, 10);
    const parsedCompleted = Number.parseInt(completedQuestions, 10);
    const parsedMastery = Number.parseInt(masteryRating, 10);

    const validationError = validateChapterDraft({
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

    const chapter: MathChapter = {
      id: initialChapter?.id ?? `ch_${Date.now().toString(36)}_${Math.random().toString(36).slice(2, 6)}`,
      order: initialChapter?.order ?? nextOrder,
      title: title.trim(),
      topic: topic.trim(),
      totalQuestions: parsedTotal,
      completedQuestions: parsedCompleted,
      masteryRating: parsedMastery,
      status: deriveChapterStatus(parsedCompleted, parsedTotal),
      targetDate,
      notes: notes.trim(),
    };

    onSave(chapter, isNew);
    onClose();
  };

  return (
    <div
      className="pro-modal-backdrop fixed inset-0 z-50 flex items-center justify-center bg-slate-950/50 backdrop-blur-[2px] p-4"
      role="dialog"
      aria-modal="true"
      aria-labelledby="chapter-modal-title"
    >
      <div className="pro-modal-dialog max-w-lg w-full bg-white dark:bg-[#101726] border border-slate-200 dark:border-slate-800 rounded-xl p-6 shadow-xl">
        <div className="flex items-center justify-between mb-5">
          <h3
            id="chapter-modal-title"
            className="text-lg font-semibold text-slate-900 dark:text-slate-100"
          >
            {isNew ? 'Add Mathematics Chapter' : 'Edit Chapter'}
          </h3>
          <button
            type="button"
            onClick={onClose}
            aria-label="Close chapter modal"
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
              htmlFor="ch-title"
              className="block text-xs font-medium text-slate-700 dark:text-slate-300 mb-1"
            >
              Chapter Title
            </label>
            <input
              id="ch-title"
              type="text"
              value={title}
              onChange={(e) => setTitle(e.target.value)}
              placeholder="e.g., 07. Differential Equations & Laplace Transforms"
              className="w-full px-3 py-2 text-sm bg-white dark:bg-slate-900 border border-slate-300 dark:border-slate-700 rounded-lg text-slate-900 dark:text-slate-100 focus:outline-none focus:ring-2 focus:ring-indigo-500"
            />
          </div>

          <div className="grid grid-cols-1 sm:grid-cols-2 gap-4">
            <div>
              <label
                htmlFor="ch-topic"
                className="block text-xs font-medium text-slate-700 dark:text-slate-300 mb-1"
              >
                Mathematics Topic
              </label>
              <select
                id="ch-topic"
                value={topic}
                onChange={(e) => setTopic(e.target.value)}
                className="w-full px-3 py-2 text-sm bg-white dark:bg-slate-900 border border-slate-300 dark:border-slate-700 rounded-lg text-slate-900 dark:text-slate-100 focus:outline-none focus:ring-2 focus:ring-indigo-500"
              >
                {TOPICS.map((t) => (
                  <option key={t} value={t}>
                    {t}
                  </option>
                ))}
              </select>
            </div>

            <div>
              <label
                htmlFor="ch-target-date"
                className="block text-xs font-medium text-slate-700 dark:text-slate-300 mb-1"
              >
                Target Date
              </label>
              <input
                id="ch-target-date"
                type="date"
                value={targetDate}
                onChange={(e) => setTargetDate(e.target.value)}
                className="w-full px-3 py-2 text-sm font-mono bg-white dark:bg-slate-900 border border-slate-300 dark:border-slate-700 rounded-lg text-slate-900 dark:text-slate-100 focus:outline-none focus:ring-2 focus:ring-indigo-500"
              />
            </div>
          </div>

          <div className="grid grid-cols-3 gap-3">
            <div>
              <label
                htmlFor="ch-total-qs"
                className="block text-xs font-medium text-slate-700 dark:text-slate-300 mb-1"
              >
                Total Questions
              </label>
              <input
                id="ch-total-qs"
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
                htmlFor="ch-completed-qs"
                className="block text-xs font-medium text-slate-700 dark:text-slate-300 mb-1"
              >
                Completed
              </label>
              <input
                id="ch-completed-qs"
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
                htmlFor="ch-mastery"
                className="block text-xs font-medium text-slate-700 dark:text-slate-300 mb-1"
              >
                Mastery (%)
              </label>
              <input
                id="ch-mastery"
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
              htmlFor="ch-notes"
              className="block text-xs font-medium text-slate-700 dark:text-slate-300 mb-1"
            >
              Study Notes &amp; Key Theorems
            </label>
            <textarea
              id="ch-notes"
              rows={3}
              value={notes}
              onChange={(e) => setNotes(e.target.value)}
              placeholder="Optional theorem references or question reminders..."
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
              {isNew ? 'Save Chapter' : 'Update Chapter'}
            </button>
          </div>
        </form>
      </div>
    </div>
  );
};
