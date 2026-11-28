import React, { useState } from 'react';
import { RefreshCw, Sparkles } from 'lucide-react';
import type { DailyQuote } from '../types/math';

interface QuoteBannerProps {
  quote: DailyQuote;
  currentTopic: string;
  syllabusPct: number;
  onCycleLocalQuote: () => void;
  onApplyCustomQuote: (quote: DailyQuote) => void;
}

export const QuoteBanner: React.FC<QuoteBannerProps> = ({
  quote,
  currentTopic,
  syllabusPct,
  onCycleLocalQuote,
  onApplyCustomQuote,
}) => {
  const [loadingAi, setLoadingAi] = useState(false);
  const [aiError, setAiError] = useState<string | null>(null);

  const fetchAiQuote = async () => {
    setLoadingAi(true);
    setAiError(null);
    try {
      const res = await fetch('/api/gemini/quote', {
        method: 'POST',
        headers: { 'Content-Type': 'application/json' },
        body: JSON.stringify({ currentTopic, syllabusPct }),
      });
      const data = await res.json();
      if (!res.ok) {
        throw new Error(data.error || 'Could not generate quote.');
      }
      if (data.quote?.text && data.quote?.author) {
        onApplyCustomQuote({
          text: String(data.quote.text),
          author: String(data.quote.author),
          context: String(data.quote.context ?? 'Tailored daily reflection'),
        });
      }
    } catch (err) {
      setAiError(err instanceof Error ? err.message : 'Unable to generate reflection.');
    } finally {
      setLoadingAi(false);
    }
  };

  return (
    <section
      aria-label="Daily Mathematics Motivation"
      className="pro-card bg-white dark:bg-[#101726] border border-slate-200/90 dark:border-slate-800/90 rounded-xl px-5 py-4 flex flex-col sm:flex-row sm:items-center justify-between gap-4"
    >
      <div className="space-y-1 max-w-3xl min-h-[44px] flex flex-col justify-center">
        <div key={quote.text} className="pro-quote-enter space-y-1">
          <blockquote className="text-sm sm:text-[15px] font-medium text-slate-900 dark:text-slate-100 leading-relaxed">
            “{quote.text}”
          </blockquote>
          <div className="text-xs text-slate-500 dark:text-slate-400">
            <span className="font-medium text-slate-700 dark:text-slate-300">{quote.author}</span>
            <span aria-hidden="true"> · </span>
            <span>{quote.context}</span>
          </div>
        </div>
        {aiError && (
          <p className="text-xs text-rose-600 dark:text-rose-400 pt-1">{aiError}</p>
        )}
      </div>

      <div className="flex items-center gap-2 shrink-0">
        <button
          type="button"
          onClick={onCycleLocalQuote}
          className="pro-btn inline-flex items-center gap-1.5 px-3 py-1.5 text-xs font-medium text-slate-700 dark:text-slate-300 border border-slate-200 dark:border-slate-700 rounded-lg hover:bg-slate-50 dark:hover:bg-slate-800 whitespace-nowrap"
        >
          <RefreshCw className="w-3.5 h-3.5" aria-hidden="true" />
          Next Quote
        </button>
        <button
          type="button"
          onClick={fetchAiQuote}
          disabled={loadingAi}
          className="pro-btn inline-flex items-center gap-1.5 px-3 py-1.5 text-xs font-medium text-indigo-700 dark:text-indigo-300 border border-indigo-200 dark:border-indigo-800/80 bg-indigo-50/75 dark:bg-indigo-950/50 rounded-lg hover:bg-indigo-100/80 dark:hover:bg-indigo-950/80 disabled:opacity-50 whitespace-nowrap"
        >
          <Sparkles className="w-3.5 h-3.5" aria-hidden="true" />
          {loadingAi ? 'Generating...' : 'Daily Reflection'}
        </button>
      </div>
    </section>
  );
};
