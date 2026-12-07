import React, { useState } from 'react';
import { Download, FileSpreadsheet, Sparkles, Trash2 } from 'lucide-react';
import type { CourseMetrics, CourseProfile, MathChapter, MathExercise, StudyLog, TrendPoint } from '../types/math';
import { TrendCharts } from './TrendCharts';
import { ScrollReveal } from './ScrollReveal';

interface AnalyticsViewProps {
  profile: CourseProfile;
  chapters: MathChapter[];
  exercises: MathExercise[];
  logs: StudyLog[];
  metrics: CourseMetrics;
  trendPoints: TrendPoint[];
  timeframe: '7d' | '14d' | 'all';
  onTimeframeChange: (tf: '7d' | '14d' | 'all') => void;
  onExportCsv: () => void;
  onExportPdf: () => void;
  onOpenLogModal: () => void;
  onDeleteLog: (logId: string) => void;
}

interface GeminiAnalysis {
  headline: string;
  bottleneckChapter: string;
  recommendedDailyQuestions: number;
  recommendations: string[];
}

export const AnalyticsView: React.FC<AnalyticsViewProps> = ({
  profile,
  chapters,
  exercises,
  logs,
  metrics,
  trendPoints,
  timeframe,
  onTimeframeChange,
  onExportCsv,
  onExportPdf,
  onOpenLogModal,
  onDeleteLog,
}) => {
  const [analysis, setAnalysis] = useState<GeminiAnalysis | null>(null);
  const [analyzing, setAnalyzing] = useState(false);
  const [analysisError, setAnalysisError] = useState<string | null>(null);

  const runDiagnosis = async () => {
    setAnalyzing(true);
    setAnalysisError(null);
    try {
      const res = await fetch('/api/gemini/analyze', {
        method: 'POST',
        headers: { 'Content-Type': 'application/json' },
        body: JSON.stringify({
          courseTitle: profile.courseTitle,
          metrics,
          chapters,
          exercises,
          recentLogs: logs.slice(0, 12),
        }),
      });
      const data = await res.json();
      if (!res.ok) {
        throw new Error(data.error || 'Failed to analyze course progress.');
      }
      setAnalysis(data.analysis as GeminiAnalysis);
    } catch (err) {
      setAnalysisError(err instanceof Error ? err.message : 'Unable to run AI analysis.');
    } finally {
      setAnalyzing(false);
    }
  };

  const sortedLogs = [...logs].sort((a, b) => b.date.localeCompare(a.date));

  return (
    <div className="space-y-6">
      {/* Export & Diagnostics Action Bar */}
      <ScrollReveal variant="up">
      <div className="pro-card bg-white dark:bg-[#101726] border border-slate-200/90 dark:border-slate-800/90 rounded-xl p-5 flex flex-wrap items-center justify-between gap-4">
        <div>
          <h2 className="text-base font-semibold text-slate-900 dark:text-slate-100">
            Trends, Reports &amp; AI Diagnostics
          </h2>
          <p className="text-xs text-slate-500 dark:text-slate-400 mt-0.5">
            Inspect historical velocity, generate downloadable PDF/CSV transcripts, or run Gemini syllabus diagnostics
          </p>
        </div>

        <div className="flex flex-wrap items-center gap-2.5">
          <button
            type="button"
            onClick={runDiagnosis}
            disabled={analyzing || (chapters.length === 0 && exercises.length === 0)}
            className="pro-btn inline-flex items-center gap-1.5 px-3.5 py-2 text-xs font-medium bg-slate-900 dark:bg-slate-100 text-white dark:text-slate-900 rounded-lg hover:opacity-90 disabled:opacity-50 whitespace-nowrap"
          >
            <Sparkles className="w-3.5 h-3.5" aria-hidden="true" />
            {analyzing ? 'Analyzing...' : 'Run AI Syllabus Analysis'}
          </button>
          <button
            type="button"
            onClick={onExportCsv}
            className="pro-btn inline-flex items-center gap-1.5 px-3.5 py-2 text-xs font-medium border border-slate-200 dark:border-slate-700 text-slate-700 dark:text-slate-200 rounded-lg hover:bg-slate-50 dark:hover:bg-slate-800 whitespace-nowrap"
          >
            <FileSpreadsheet className="w-3.5 h-3.5" aria-hidden="true" />
            Export CSV
          </button>
          <button
            type="button"
            onClick={onExportPdf}
            className="pro-btn inline-flex items-center gap-1.5 px-3.5 py-2 text-xs font-medium bg-indigo-600 hover:bg-indigo-700 text-white rounded-lg shadow-xs whitespace-nowrap"
          >
            <Download className="w-3.5 h-3.5" aria-hidden="true" />
            Export PDF
          </button>
        </div>
      </div>
      </ScrollReveal>

      {/* Gemini Analysis Result */}
      {(analysis || analysisError) && (
        <ScrollReveal variant="scale">
        <div className="pro-card bg-white dark:bg-[#101726] border border-slate-200/90 dark:border-slate-800/90 rounded-xl p-5 space-y-3">
          {analysisError ? (
            <p className="text-sm text-rose-600 dark:text-rose-400">{analysisError}</p>
          ) : analysis ? (
            <>
              <div className="flex flex-wrap items-center justify-between gap-2">
                <h3 className="text-sm font-semibold text-slate-900 dark:text-slate-100">
                  Syllabus Efficiency Diagnosis
                </h3>
                <span className="text-xs font-mono text-slate-500 dark:text-slate-400">
                  Suggested Pace: {analysis.recommendedDailyQuestions} questions/day
                </span>
              </div>
              <p className="text-sm text-slate-700 dark:text-slate-300">{analysis.headline}</p>
              <p className="text-xs text-slate-600 dark:text-slate-400">
                Priority Bottleneck:{' '}
                <span className="font-semibold text-slate-900 dark:text-slate-100">
                  {analysis.bottleneckChapter}
                </span>
              </p>
              <ul className="list-disc pl-5 space-y-1 text-xs text-slate-600 dark:text-slate-300">
                {analysis.recommendations.map((rec, i) => (
                  <li key={i}>{rec}</li>
                ))}
              </ul>
            </>
          ) : null}
        </div>
        </ScrollReveal>
      )}

      {/* Graphical Trend Charts */}
      <ScrollReveal variant="up" delayMs={60}>
        <TrendCharts
          points={trendPoints}
          chapters={chapters}
          exercises={exercises}
          timeframe={timeframe}
          onTimeframeChange={onTimeframeChange}
        />
      </ScrollReveal>

      {/* Tabular Study Log History */}
      <ScrollReveal variant="up" delayMs={80}>
      <div className="pro-card bg-white dark:bg-[#101726] border border-slate-200/90 dark:border-slate-800/90 rounded-xl overflow-hidden">
        <div className="px-5 py-4 border-b border-slate-200/80 dark:border-slate-800/80 flex items-center justify-between gap-4">
          <div>
            <h3 className="text-base font-semibold text-slate-900 dark:text-slate-100">
              Study Session Ledger
            </h3>
            <p className="text-xs text-slate-500 dark:text-slate-400 mt-0.5">
              Chronological record powering your completion trend and efficiency index
            </p>
          </div>
          <button
            type="button"
            onClick={onOpenLogModal}
            className="pro-btn px-3.5 py-1.5 text-xs font-medium bg-indigo-600 hover:bg-indigo-700 text-white rounded-lg shadow-xs whitespace-nowrap"
          >
            Log Study Session
          </button>
        </div>

        {sortedLogs.length === 0 ? (
          <div className="p-8 text-center text-sm text-slate-500 dark:text-slate-400">
            No study sessions logged yet. Record your first session to begin trend tracking.
          </div>
        ) : (
          <div className="overflow-x-auto">
            <table className="w-full text-left border-collapse">
              <thead>
                <tr className="border-b border-slate-200 dark:border-slate-800 text-xs font-medium text-slate-500 dark:text-slate-400 bg-slate-50/70 dark:bg-slate-900/60">
                  <th className="py-2.5 px-4">Date</th>
                  <th className="py-2.5 px-4">Exercise / Chapter</th>
                  <th className="py-2.5 px-4 text-right">Solved</th>
                  <th className="py-2.5 px-4 text-right">Accuracy</th>
                  <th className="py-2.5 px-4 text-right">Duration</th>
                  <th className="py-2.5 px-4">Notes</th>
                  <th className="py-2.5 px-4 text-right">Remove</th>
                </tr>
              </thead>
              <tbody className="divide-y divide-slate-100 dark:divide-slate-800/80 text-sm">
                {sortedLogs.map((log) => (
                  <tr key={log.id} className="hover:bg-slate-50/80 dark:hover:bg-slate-800/40">
                    <td className="py-2.5 px-4 font-mono tabular-nums text-xs text-slate-600 dark:text-slate-400 whitespace-nowrap">
                      {log.date}
                    </td>
                    <td className="py-2.5 px-4 font-medium text-slate-900 dark:text-slate-100 max-w-[240px] truncate">
                      {log.exerciseTitle || log.chapterTitle}
                    </td>
                    <td className="py-2.5 px-4 text-right font-mono tabular-nums text-xs text-slate-800 dark:text-slate-200">
                      {log.questionsCompleted} qs
                    </td>
                    <td className="py-2.5 px-4 text-right font-mono tabular-nums text-xs text-slate-800 dark:text-slate-200">
                      {log.accuracyPct}%
                    </td>
                    <td className="py-2.5 px-4 text-right font-mono tabular-nums text-xs text-slate-600 dark:text-slate-400">
                      {log.minutesSpent}m
                    </td>
                    <td className="py-2.5 px-4 text-xs text-slate-600 dark:text-slate-400 max-w-[260px] truncate">
                      {log.notes || '—'}
                    </td>
                    <td className="py-2.5 px-4 text-right">
                      <button
                        type="button"
                        onClick={() => onDeleteLog(log.id)}
                        aria-label={`Delete study log from ${log.date}`}
                        className="p-1 text-slate-400 hover:text-rose-600 dark:hover:text-rose-400 rounded"
                      >
                        <Trash2 className="w-3.5 h-3.5" aria-hidden="true" />
                      </button>
                    </td>
                  </tr>
                ))}
              </tbody>
            </table>
          </div>
        )}
      </div>
      </ScrollReveal>
    </div>
  );
};
