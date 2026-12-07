import React, { useEffect, useMemo, useState } from 'react';
import { Check, Plus, Trash2, X } from 'lucide-react';
import type { MathChapter, MathExercise } from '../types/math';
import { deriveChapterStatus } from '../utils/mathMetrics';

interface DraftExerciseItem {
  tempId: string;
  title: string;
  totalQuestions: number;
}

interface ChapterModalProps {
  open: boolean;
  initialChapter: MathChapter | null;
  chapters: MathChapter[];
  exercises: MathExercise[];
  nextOrder: number;
  onSave: (
    chapter: MathChapter,
    isNew: boolean,
    selectedExerciseIds: string[],
    newExercises: MathExercise[],
  ) => void;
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

export const ChapterModal: React.FC<ChapterModalProps> = ({
  open,
  initialChapter,
  chapters,
  exercises,
  nextOrder,
  onSave,
  onClose,
}) => {
  const isNew = !initialChapter;
  const [title, setTitle] = useState('');
  const [topic, setTopic] = useState('Calculus');
  const [targetDate, setTargetDate] = useState('2026-12-15');
  const [notes, setNotes] = useState('');
  const [selectedExerciseIds, setSelectedExerciseIds] = useState<string[]>([]);
  const [draftExercises, setDraftExercises] = useState<DraftExerciseItem[]>([]);
  const [newExTitle, setNewExTitle] = useState('');
  const [newExQs, setNewExQs] = useState('15');
  const [error, setError] = useState<string | null>(null);

  useEffect(() => {
    if (!open) return;
    if (initialChapter) {
      setTitle(initialChapter.title);
      setTopic(initialChapter.topic);
      setTargetDate(initialChapter.targetDate);
      setNotes(initialChapter.notes);
      setSelectedExerciseIds(
        exercises.filter((ex) => ex.chapterId === initialChapter.id).map((ex) => ex.id),
      );
    } else {
      setTitle('');
      setTopic(exercises[0]?.topic ?? 'Calculus');
      setTargetDate(new Date(Date.now() + 14 * 86400_000).toISOString().slice(0, 10));
      setNotes('');
      setSelectedExerciseIds([]);
    }
    setDraftExercises([]);
    setNewExTitle('');
    setNewExQs('15');
    setError(null);
  }, [open, initialChapter, exercises]);

  const sortedExercises = useMemo(
    () => [...exercises].sort((a, b) => a.order - b.order),
    [exercises],
  );

  const selectedSummary = useMemo(() => {
    const picked = sortedExercises.filter((ex) => selectedExerciseIds.includes(ex.id));
    const totalCount = picked.length + draftExercises.length;
    const totalQs =
      picked.reduce((sum, ex) => sum + Math.max(0, ex.totalQuestions), 0) +
      draftExercises.reduce((sum, d) => sum + d.totalQuestions, 0);
    const completedQs = picked.reduce(
      (sum, ex) => sum + Math.min(Math.max(0, ex.completedQuestions), Math.max(0, ex.totalQuestions)),
      0,
    );
    return { picked, totalCount, totalQs, completedQs };
  }, [sortedExercises, selectedExerciseIds, draftExercises]);

  if (!open) return null;

  const toggleExercise = (id: string) => {
    setSelectedExerciseIds((prev) =>
      prev.includes(id) ? prev.filter((item) => item !== id) : [...prev, id],
    );
  };

  const handleAddInlineExercise = () => {
    const trimmed = newExTitle.trim();
    const parsedQs = Number.parseInt(newExQs, 10);
    if (!trimmed) {
      setError('Enter an exercise name before adding it to this chapter.');
      return;
    }
    if (!Number.isInteger(parsedQs) || parsedQs < 1 || parsedQs > 10000) {
      setError('Exercise question count must be between 1 and 10,000.');
      return;
    }
    setDraftExercises((prev) => [
      ...prev,
      {
        tempId: `draft_${Date.now().toString(36)}_${Math.random().toString(36).slice(2, 6)}`,
        title: trimmed,
        totalQuestions: parsedQs,
      },
    ]);
    setNewExTitle('');
    setNewExQs('15');
    setError(null);
  };

  const handleSubmit = (e: React.FormEvent) => {
    e.preventDefault();
    const trimmedTitle = title.trim();
    const trimmedTopic = topic.trim();

    if (trimmedTitle.length === 0 || trimmedTitle.length > 140) {
      setError('Chapter title must be between 1 and 140 characters.');
      return;
    }
    if (trimmedTopic.length === 0 || trimmedTopic.length > 60) {
      setError('Topic branch must be between 1 and 60 characters.');
      return;
    }
    if (!/^\d{4}-\d{2}-\d{2}$/.test(targetDate)) {
      setError('Target date must use YYYY-MM-DD format.');
      return;
    }
    if (notes.length > 1000) {
      setError('Notes cannot exceed 1,000 characters.');
      return;
    }

    const chapterId =
      initialChapter?.id ?? `ch_${Date.now().toString(36)}_${Math.random().toString(36).slice(2, 6)}`;

    const createdExercises: MathExercise[] = draftExercises.map((d, idx) => ({
      id: `ex_${Date.now().toString(36)}_${idx}_${Math.random().toString(36).slice(2, 5)}`,
      order: exercises.length + idx,
      title: d.title,
      topic: trimmedTopic,
      chapterId,
      totalQuestions: d.totalQuestions,
      completedQuestions: 0,
      masteryRating: 80,
      status: 'not_started',
      targetDate,
      notes: '',
    }));

    const allLinkedCount = selectedSummary.picked.length + createdExercises.length;
    const totalQuestions =
      allLinkedCount > 0
        ? selectedSummary.totalQs
        : (initialChapter?.totalQuestions ?? 0);
    const completedQuestions =
      allLinkedCount > 0
        ? selectedSummary.completedQs
        : (initialChapter?.completedQuestions ?? 0);

    const weightedMastery =
      selectedSummary.picked.length > 0
        ? selectedSummary.completedQs > 0
          ? Math.round(
              selectedSummary.picked.reduce(
                (sum, ex) => sum + ex.completedQuestions * ex.masteryRating,
                0,
              ) / selectedSummary.completedQs,
            )
          : Math.round(
              selectedSummary.picked.reduce((sum, ex) => sum + ex.masteryRating, 0) /
                selectedSummary.picked.length,
            )
        : (initialChapter?.masteryRating ?? 80);

    const chapter: MathChapter = {
      id: chapterId,
      order: initialChapter?.order ?? nextOrder,
      title: trimmedTitle,
      topic: trimmedTopic,
      totalQuestions,
      completedQuestions,
      masteryRating: weightedMastery,
      status: deriveChapterStatus(completedQuestions, totalQuestions),
      targetDate,
      notes: notes.trim(),
    };

    onSave(chapter, isNew, selectedExerciseIds, createdExercises);
    onClose();
  };

  const topicOptions = TOPICS.includes(topic) ? TOPICS : [topic, ...TOPICS];

  return (
    <div
      className="pro-modal-backdrop fixed inset-0 z-50 flex items-center justify-center bg-slate-950/50 backdrop-blur-[2px] p-4"
      role="dialog"
      aria-modal="true"
      aria-labelledby="chapter-modal-title"
    >
      <div className="pro-modal-dialog max-w-lg w-full max-h-[90vh] overflow-y-auto bg-white dark:bg-[#101726] border border-slate-200 dark:border-slate-800 rounded-xl p-6 shadow-xl">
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
              placeholder="e.g., 01. Limits & Continuity"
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
                {topicOptions.map((t) => (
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

          {/* Exercises Option (synchronized with Home tab exercises) */}
          <div className="space-y-2.5 pt-1">
            <div className="flex items-center justify-between gap-2">
              <span className="text-xs font-medium text-slate-700 dark:text-slate-300">
                Exercises in this Chapter
              </span>
              <span className="text-[11px] font-mono tabular-nums text-slate-500 dark:text-slate-400">
                {selectedSummary.totalCount} selected · {selectedSummary.totalQs} qs
              </span>
            </div>

            {sortedExercises.length > 0 && (
              <div className="max-h-40 overflow-y-auto border border-slate-200 dark:border-slate-800 rounded-lg divide-y divide-slate-100 dark:divide-slate-800/80 bg-slate-50/50 dark:bg-slate-900/40">
                {sortedExercises.map((ex) => {
                  const checked = selectedExerciseIds.includes(ex.id);
                  const otherChapter =
                    ex.chapterId && ex.chapterId !== initialChapter?.id
                      ? chapters.find((c) => c.id === ex.chapterId)
                      : undefined;

                  return (
                    <label
                      key={ex.id}
                      className="flex items-center justify-between gap-3 px-3 py-2 text-xs cursor-pointer hover:bg-white dark:hover:bg-slate-800/50 transition-colors"
                    >
                      <span className="flex items-center gap-2.5 min-w-0">
                        <input
                          type="checkbox"
                          checked={checked}
                          onChange={() => toggleExercise(ex.id)}
                          className="w-3.5 h-3.5 rounded border-slate-300 dark:border-slate-700 text-indigo-600 focus:ring-indigo-500"
                        />
                        <span className="font-medium text-slate-800 dark:text-slate-200 truncate">
                          {ex.title}
                        </span>
                        {otherChapter && (
                          <span className="text-[11px] text-slate-400 dark:text-slate-500 truncate">
                            ({otherChapter.title})
                          </span>
                        )}
                      </span>
                      <span className="font-mono tabular-nums text-[11px] text-slate-500 dark:text-slate-400 shrink-0">
                        {ex.completedQuestions}/{ex.totalQuestions} qs
                      </span>
                    </label>
                  );
                })}
              </div>
            )}

            {/* Pending new exercises created inside modal */}
            {draftExercises.length > 0 && (
              <div className="border border-indigo-200/80 dark:border-indigo-900/60 rounded-lg divide-y divide-indigo-100 dark:divide-indigo-900/40 bg-indigo-50/40 dark:bg-indigo-950/20">
                {draftExercises.map((d) => (
                  <div
                    key={d.tempId}
                    className="flex items-center justify-between gap-2 px-3 py-1.5 text-xs"
                  >
                    <span className="inline-flex items-center gap-1.5 font-medium text-indigo-900 dark:text-indigo-200 truncate">
                      <Check className="w-3.5 h-3.5 text-indigo-600 dark:text-indigo-400 shrink-0" aria-hidden="true" />
                      {d.title}
                    </span>
                    <div className="flex items-center gap-2 shrink-0">
                      <span className="font-mono tabular-nums text-[11px] text-indigo-700 dark:text-indigo-300">
                        {d.totalQuestions} qs
                      </span>
                      <button
                        type="button"
                        onClick={() =>
                          setDraftExercises((prev) => prev.filter((item) => item.tempId !== d.tempId))
                        }
                        aria-label={`Remove ${d.title}`}
                        className="p-0.5 text-slate-400 hover:text-rose-600 dark:hover:text-rose-400"
                      >
                        <Trash2 className="w-3 h-3" aria-hidden="true" />
                      </button>
                    </div>
                  </div>
                ))}
              </div>
            )}

            {/* Quick-add new exercise right from Chapter modal (syncs to Home tab) */}
            <div className="p-3 rounded-lg border border-dashed border-slate-300 dark:border-slate-700 space-y-2">
              <div className="text-[11px] font-medium text-slate-600 dark:text-slate-400">
                Or create a new exercise for this chapter (syncs to Home tab)
              </div>
              <div className="flex items-center gap-2">
                <input
                  aria-label="New exercise name"
                  type="text"
                  value={newExTitle}
                  onChange={(e) => setNewExTitle(e.target.value)}
                  placeholder="Exercise name (e.g., Exercise 1.1)"
                  className="flex-1 min-w-0 px-2.5 py-1.5 text-xs bg-white dark:bg-slate-900 border border-slate-300 dark:border-slate-700 rounded-md text-slate-900 dark:text-slate-100 focus:outline-none focus:ring-2 focus:ring-indigo-500"
                />
                <input
                  aria-label="New exercise questions count"
                  type="number"
                  min={1}
                  max={10000}
                  value={newExQs}
                  onChange={(e) => setNewExQs(e.target.value)}
                  className="w-20 px-2.5 py-1.5 text-xs font-mono bg-white dark:bg-slate-900 border border-slate-300 dark:border-slate-700 rounded-md text-slate-900 dark:text-slate-100 focus:outline-none focus:ring-2 focus:ring-indigo-500"
                  title="Total qs"
                />
                <button
                  type="button"
                  onClick={handleAddInlineExercise}
                  className="pro-btn inline-flex items-center gap-1 px-2.5 py-1.5 text-xs font-medium bg-slate-900 dark:bg-slate-100 text-white dark:text-slate-900 rounded-md hover:opacity-90 whitespace-nowrap"
                >
                  <Plus className="w-3 h-3" aria-hidden="true" />
                  Add
                </button>
              </div>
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
              rows={2}
              value={notes}
              onChange={(e) => setNotes(e.target.value)}
              placeholder="Optional theorem references or reminders..."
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
