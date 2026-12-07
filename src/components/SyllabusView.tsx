import React, { useMemo, useState } from 'react';
import { Edit3, Minus, Plus, Search, Trash2 } from 'lucide-react';
import type { ChapterStatus, MathChapter, MathExercise } from '../types/math';
import { getChapterAggregatedStats } from '../utils/mathMetrics';
import { ScrollReveal } from './ScrollReveal';

interface SyllabusViewProps {
  chapters: MathChapter[];
  exercises: MathExercise[];
  onAddChapter: () => void;
  onEditChapter: (chapter: MathChapter) => void;
  onRequestDeleteChapter: (chapter: MathChapter) => void;
  onStepQuestions: (chapterId: string, delta: number) => void;
  onQuickLogSession: (chapterId: string) => void;
}

const STATUS_LABEL: Record<ChapterStatus, string> = {
  not_started: 'Not Started',
  in_progress: 'In Progress',
  completed: 'Completed',
};

const STATUS_CLASS: Record<ChapterStatus, string> = {
  not_started: 'text-slate-500 dark:text-slate-400',
  in_progress: 'text-indigo-600 dark:text-indigo-400',
  completed: 'text-emerald-700 dark:text-emerald-400',
};

export const SyllabusView: React.FC<SyllabusViewProps> = ({
  chapters,
  exercises,
  onAddChapter,
  onEditChapter,
  onRequestDeleteChapter,
  onStepQuestions,
  onQuickLogSession,
}) => {
  const [search, setSearch] = useState('');
  const [statusFilter, setStatusFilter] = useState<'all' | ChapterStatus>('all');
  const [viewMode, setViewMode] = useState<'table' | 'cards'>('table');

  const chaptersWithStats = useMemo(
    () =>
      [...chapters]
        .sort((a, b) => a.order - b.order)
        .map((ch) => ({
          chapter: ch,
          stats: getChapterAggregatedStats(ch, exercises),
        })),
    [chapters, exercises],
  );

  const filteredChapters = useMemo(() => {
    const q = search.trim().toLowerCase();
    return chaptersWithStats.filter(({ chapter: ch, stats }) => {
      if (statusFilter !== 'all' && stats.status !== statusFilter) return false;
      if (q) {
        const matchesChapter =
          ch.title.toLowerCase().includes(q) || ch.topic.toLowerCase().includes(q);
        const matchesExercise = stats.linkedExercises.some((ex) =>
          ex.title.toLowerCase().includes(q),
        );
        if (!matchesChapter && !matchesExercise) return false;
      }
      return true;
    });
  }, [chaptersWithStats, search, statusFilter]);

  return (
    <div className="space-y-5">
      {/* Toolbar */}
      <ScrollReveal variant="up">
      <div className="pro-card bg-white dark:bg-[#101726] border border-slate-200/90 dark:border-slate-800/90 rounded-xl p-4 flex flex-wrap items-center justify-between gap-4">
        <div className="flex flex-wrap items-center gap-3 flex-1 min-w-[240px]">
          <div className="relative flex-1 max-w-xs min-w-[200px]">
            <Search
              className="w-4 h-4 text-slate-400 absolute left-3 top-1/2 -translate-y-1/2 pointer-events-none"
              aria-hidden="true"
            />
            <label htmlFor="syllabus-search" className="sr-only">
              Search chapters or topics
            </label>
            <input
              id="syllabus-search"
              type="search"
              value={search}
              onChange={(e) => setSearch(e.target.value)}
              placeholder="Filter chapters or topics..."
              className="w-full pl-9 pr-3 py-1.5 text-sm bg-slate-50 dark:bg-slate-900 border border-slate-200 dark:border-slate-700 rounded-lg text-slate-900 dark:text-slate-100 focus:outline-none focus:ring-2 focus:ring-indigo-500"
            />
          </div>

          <div
            role="group"
            aria-label="Filter by chapter status"
            className="flex items-center gap-1 p-1 bg-slate-100 dark:bg-slate-900 border border-slate-200/70 dark:border-slate-800 rounded-lg"
          >
            {(
              [
                ['all', 'All'],
                ['in_progress', 'In Progress'],
                ['completed', 'Completed'],
                ['not_started', 'Not Started'],
              ] as const
            ).map(([key, label]) => (
              <button
                key={key}
                type="button"
                onClick={() => setStatusFilter(key)}
                className={`px-2.5 py-1 text-xs font-medium rounded-md whitespace-nowrap shrink-0 ${
                  statusFilter === key
                    ? 'bg-white dark:bg-slate-700 text-slate-900 dark:text-white shadow-xs'
                    : 'text-slate-600 dark:text-slate-400 hover:text-slate-900 dark:hover:text-slate-100'
                }`}
              >
                {label}
              </button>
            ))}
          </div>
        </div>

        <div className="flex items-center gap-3 shrink-0">
          <div
            role="group"
            aria-label="Syllabus Display Mode"
            className="flex items-center gap-1 p-1 bg-slate-100 dark:bg-slate-900 border border-slate-200/70 dark:border-slate-800 rounded-lg"
          >
            <button
              type="button"
              onClick={() => setViewMode('table')}
              className={`px-2.5 py-1 text-xs font-medium rounded-md whitespace-nowrap ${
                viewMode === 'table'
                  ? 'bg-white dark:bg-slate-700 text-slate-900 dark:text-white shadow-xs'
                  : 'text-slate-600 dark:text-slate-400 hover:text-slate-900 dark:hover:text-slate-200'
              }`}
            >
              Tabular
            </button>
            <button
              type="button"
              onClick={() => setViewMode('cards')}
              className={`px-2.5 py-1 text-xs font-medium rounded-md whitespace-nowrap ${
                viewMode === 'cards'
                  ? 'bg-white dark:bg-slate-700 text-slate-900 dark:text-white shadow-xs'
                  : 'text-slate-600 dark:text-slate-400 hover:text-slate-900 dark:hover:text-slate-200'
              }`}
            >
              Visual Grid
            </button>
          </div>

          <button
            type="button"
            onClick={onAddChapter}
            className="pro-btn inline-flex items-center gap-1.5 px-4 py-2 text-xs font-medium bg-indigo-600 hover:bg-indigo-700 text-white rounded-lg shadow-xs whitespace-nowrap shrink-0"
          >
            <Plus className="w-3.5 h-3.5" aria-hidden="true" />
            Add Chapter
          </button>
        </div>
      </div>
      </ScrollReveal>

      {/* Empty State */}
      {chapters.length === 0 ? (
        <ScrollReveal variant="scale" delayMs={60}>
        <div className="pro-card bg-white dark:bg-[#101726] border border-slate-200/90 dark:border-slate-800/90 rounded-xl p-10 text-center space-y-3">
          <h3 className="text-base font-semibold text-slate-900 dark:text-slate-100">
            No mathematics chapters yet
          </h3>
          <p className="text-sm text-slate-500 dark:text-slate-400 max-w-md mx-auto">
            Add your course chapters and link exercises from your home tab to track synchronized completion, mastery, and study trends.
          </p>
          <button
            type="button"
            onClick={onAddChapter}
            className="pro-btn px-4 py-2 text-xs font-medium bg-indigo-600 hover:bg-indigo-700 text-white rounded-lg shadow-xs"
          >
            Add First Chapter
          </button>
        </div>
        </ScrollReveal>
      ) : filteredChapters.length === 0 ? (
        <ScrollReveal variant="up" delayMs={50}>
        <div className="pro-card bg-white dark:bg-[#101726] border border-slate-200/90 dark:border-slate-800/90 rounded-xl p-8 text-center text-sm text-slate-500 dark:text-slate-400">
          No chapters match your current search or filter.
        </div>
        </ScrollReveal>
      ) : viewMode === 'table' ? (
        <ScrollReveal variant="up" delayMs={60}>
        <div className="pro-card bg-white dark:bg-[#101726] border border-slate-200/90 dark:border-slate-800/90 rounded-xl overflow-hidden">
          <div className="overflow-x-auto">
            <table className="w-full text-left border-collapse">
              <thead>
                <tr className="border-b border-slate-200 dark:border-slate-800 text-xs font-medium text-slate-500 dark:text-slate-400 bg-slate-50/70 dark:bg-slate-900/60">
                  <th className="py-3 px-4">Chapter</th>
                  <th className="py-3 px-4">Topic</th>
                  <th className="py-3 px-4">Status</th>
                  <th className="py-3 px-4 text-right">Exercises</th>
                  <th className="py-3 px-4 text-right">Syllabus %</th>
                  <th className="py-3 px-4 text-right">Mastery</th>
                  <th className="py-3 px-4 text-right">Target Date</th>
                  <th className="py-3 px-4 text-right">Actions</th>
                </tr>
              </thead>
              <tbody className="divide-y divide-slate-100 dark:divide-slate-800/80 text-sm">
                {filteredChapters.map(({ chapter: ch, stats }) => {
                  const pct = stats.completionPct;
                  return (
                    <tr
                      key={ch.id}
                      className="hover:bg-slate-50/80 dark:hover:bg-slate-800/40 transition-colors"
                    >
                      <td className="py-2.5 px-4 max-w-[280px]">
                        <div className="font-medium text-slate-900 dark:text-slate-100 truncate">
                          {ch.title}
                        </div>
                        {stats.linkedExercises.length > 0 ? (
                          <div className="text-xs text-slate-500 dark:text-slate-400 truncate">
                            {stats.linkedExercises.map((ex) => ex.title).join(' · ')}
                          </div>
                        ) : ch.notes ? (
                          <div className="text-xs text-slate-500 dark:text-slate-400 truncate">
                            {ch.notes}
                          </div>
                        ) : null}
                      </td>
                      <td className="py-2.5 px-4 text-xs text-slate-600 dark:text-slate-300 whitespace-nowrap">
                        {ch.topic}
                      </td>
                      <td className={`py-2.5 px-4 text-xs font-medium whitespace-nowrap ${STATUS_CLASS[stats.status]}`}>
                        {STATUS_LABEL[stats.status]}
                      </td>
                      <td className="py-2.5 px-4 text-right whitespace-nowrap">
                        <div className="inline-flex flex-col items-end gap-0.5">
                          <div className="inline-flex items-center justify-end gap-1.5">
                            <button
                              type="button"
                              onClick={() => onStepQuestions(ch.id, -1)}
                              disabled={stats.completedQuestions <= 0}
                              aria-label={`Decrease completed questions for ${ch.title}`}
                              className="p-1 rounded border border-slate-200 dark:border-slate-700 text-slate-600 dark:text-slate-300 hover:bg-slate-100 dark:hover:bg-slate-800 disabled:opacity-40"
                            >
                              <Minus className="w-3 h-3" aria-hidden="true" />
                            </button>
                            <span className="font-mono tabular-nums text-xs font-medium text-slate-900 dark:text-slate-100 min-w-[64px] text-center">
                              {stats.totalExercises > 0
                                ? `${stats.completedExercises}/${stats.totalExercises} ex`
                                : `${stats.completedQuestions}/${stats.totalQuestions} qs`}
                            </span>
                            <button
                              type="button"
                              onClick={() => onStepQuestions(ch.id, 1)}
                              disabled={stats.completedQuestions >= stats.totalQuestions}
                              aria-label={`Increase completed questions for ${ch.title}`}
                              className="p-1 rounded border border-slate-200 dark:border-slate-700 text-slate-600 dark:text-slate-300 hover:bg-slate-100 dark:hover:bg-slate-800 disabled:opacity-40"
                            >
                              <Plus className="w-3 h-3" aria-hidden="true" />
                            </button>
                          </div>
                          {stats.totalExercises > 0 && (
                            <span className="text-[11px] font-mono tabular-nums text-slate-500 dark:text-slate-400">
                              {stats.completedQuestions}/{stats.totalQuestions} qs
                            </span>
                          )}
                        </div>
                      </td>
                      <td className="py-2.5 px-4 text-right font-mono tabular-nums text-xs text-slate-800 dark:text-slate-200 whitespace-nowrap">
                        {pct.toFixed(1)}%
                      </td>
                      <td className="py-2.5 px-4 text-right font-mono tabular-nums text-xs text-slate-700 dark:text-slate-300 whitespace-nowrap">
                        {stats.masteryRating}%
                      </td>
                      <td className="py-2.5 px-4 text-right font-mono tabular-nums text-xs text-slate-500 dark:text-slate-400 whitespace-nowrap">
                        {ch.targetDate}
                      </td>
                      <td className="py-2.5 px-4 text-right whitespace-nowrap">
                        <div className="inline-flex items-center gap-1">
                          <button
                            type="button"
                            onClick={() => onQuickLogSession(ch.id)}
                            className="px-2 py-1 text-xs font-medium text-indigo-600 dark:text-indigo-400 hover:bg-indigo-50 dark:hover:bg-indigo-950/50 rounded transition-colors"
                          >
                            Log
                          </button>
                          <button
                            type="button"
                            onClick={() => onEditChapter(ch)}
                            aria-label={`Edit ${ch.title}`}
                            className="p-1.5 text-slate-500 hover:text-slate-900 dark:hover:text-slate-100 rounded hover:bg-slate-100 dark:hover:bg-slate-800"
                          >
                            <Edit3 className="w-3.5 h-3.5" aria-hidden="true" />
                          </button>
                          <button
                            type="button"
                            onClick={() => onRequestDeleteChapter(ch)}
                            aria-label={`Delete ${ch.title}`}
                            className="p-1.5 text-slate-500 hover:text-rose-600 dark:hover:text-rose-400 rounded hover:bg-rose-50 dark:hover:bg-rose-950/40"
                          >
                            <Trash2 className="w-3.5 h-3.5" aria-hidden="true" />
                          </button>
                        </div>
                      </td>
                    </tr>
                  );
                })}
              </tbody>
            </table>
          </div>
        </div>
        </ScrollReveal>
      ) : (
        <div className="grid grid-cols-1 md:grid-cols-2 xl:grid-cols-3 gap-4">
          {filteredChapters.map(({ chapter: ch, stats }, idx) => {
            const pct = stats.completionPct;
            return (
              <ScrollReveal key={ch.id} variant="up" delayMs={(idx % 3) * 60}>
              <article
                className="pro-card bg-white dark:bg-[#101726] border border-slate-200/90 dark:border-slate-800/90 rounded-xl p-5 flex flex-col justify-between gap-4 h-full"
              >
                <div className="space-y-2.5">
                  <div className="flex items-center justify-between gap-2 text-xs text-slate-500 dark:text-slate-400">
                    <span>
                      {ch.topic} <span aria-hidden="true">·</span>{' '}
                      <span className={`font-medium ${STATUS_CLASS[stats.status]}`}>
                        {STATUS_LABEL[stats.status]}
                      </span>
                    </span>
                    <span className="font-mono tabular-nums">{ch.targetDate}</span>
                  </div>
                  <h4 className="text-base font-semibold text-slate-900 dark:text-slate-100 leading-snug">
                    {ch.title}
                  </h4>

                  {stats.linkedExercises.length > 0 && (
                    <div className="pt-1 border-t border-slate-100 dark:border-slate-800/80 space-y-1">
                      {stats.linkedExercises.map((ex) => (
                        <div
                          key={ex.id}
                          className="flex items-center justify-between gap-2 text-xs text-slate-600 dark:text-slate-400"
                        >
                          <span className="truncate">{ex.title}</span>
                          <span className="font-mono tabular-nums shrink-0">
                            {ex.completedQuestions}/{ex.totalQuestions} qs
                          </span>
                        </div>
                      ))}
                    </div>
                  )}

                  {ch.notes && (
                    <p className="text-xs text-slate-600 dark:text-slate-400 line-clamp-2">
                      {ch.notes}
                    </p>
                  )}
                </div>

                <div className="space-y-3">
                  <div className="space-y-1.5">
                    <div className="flex flex-wrap items-center justify-between gap-2 text-xs">
                      <span className="text-slate-500 dark:text-slate-400">
                        {stats.totalExercises > 0
                          ? `${stats.completedExercises}/${stats.totalExercises} ex`
                          : 'Progress'}{' '}
                        <span aria-hidden="true">·</span> Mastery {stats.masteryRating}%
                      </span>
                      <span className="font-mono tabular-nums font-medium text-slate-900 dark:text-slate-100">
                        {stats.completedQuestions}/{stats.totalQuestions} qs ({pct.toFixed(1)}%)
                      </span>
                    </div>
                    <div className="h-2 bg-slate-100 dark:bg-slate-800 rounded-full overflow-hidden">
                      <div
                        className={`pro-progress h-full rounded-full ${
                          pct >= 100
                            ? 'bg-emerald-600 dark:bg-emerald-500'
                            : 'bg-indigo-600 dark:bg-indigo-500'
                        }`}
                        style={{ width: `${Math.min(100, pct)}%` }}
                      />
                    </div>
                  </div>

                  <div className="flex items-center justify-between pt-2 border-t border-slate-100 dark:border-slate-800/80">
                    <div className="inline-flex items-center gap-1.5">
                      <button
                        type="button"
                        onClick={() => onStepQuestions(ch.id, -1)}
                        disabled={stats.completedQuestions <= 0}
                        aria-label={`Decrease completed questions for ${ch.title}`}
                        className="pro-btn px-2 py-1 text-xs border border-slate-200 dark:border-slate-700 rounded-md hover:bg-slate-50 dark:hover:bg-slate-800 disabled:opacity-40"
                      >
                        -1
                      </button>
                      <button
                        type="button"
                        onClick={() => onStepQuestions(ch.id, 1)}
                        disabled={stats.completedQuestions >= stats.totalQuestions}
                        aria-label={`Increase completed questions for ${ch.title}`}
                        className="pro-btn px-2.5 py-1 text-xs font-medium bg-indigo-50 dark:bg-indigo-950/60 text-indigo-700 dark:text-indigo-300 border border-indigo-200 dark:border-indigo-800/80 rounded-md hover:bg-indigo-100 dark:hover:bg-indigo-900/60 disabled:opacity-40"
                      >
                        +1 qs
                      </button>
                    </div>

                    <div className="inline-flex items-center gap-1">
                      <button
                        type="button"
                        onClick={() => onQuickLogSession(ch.id)}
                        className="px-2 py-1 text-xs font-medium text-indigo-600 dark:text-indigo-400 hover:bg-indigo-50 dark:hover:bg-indigo-950/50 rounded transition-colors"
                      >
                        Log
                      </button>
                      <button
                        type="button"
                        onClick={() => onEditChapter(ch)}
                        aria-label={`Edit ${ch.title}`}
                        className="p-1.5 text-slate-500 hover:text-slate-900 dark:hover:text-slate-100 rounded hover:bg-slate-100 dark:hover:bg-slate-800"
                      >
                        <Edit3 className="w-3.5 h-3.5" aria-hidden="true" />
                      </button>
                      <button
                        type="button"
                        onClick={() => onRequestDeleteChapter(ch)}
                        aria-label={`Delete ${ch.title}`}
                        className="p-1.5 text-slate-500 hover:text-rose-600 dark:hover:text-rose-400 rounded hover:bg-rose-50 dark:hover:bg-rose-950/40"
                      >
                        <Trash2 className="w-3.5 h-3.5" aria-hidden="true" />
                      </button>
                    </div>
                  </div>
                </div>
              </article>
              </ScrollReveal>
            );
          })}
        </div>
      )}
    </div>
  );
};
