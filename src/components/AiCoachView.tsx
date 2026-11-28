import React, { useEffect, useRef, useState } from 'react';
import { Send, Trash2 } from 'lucide-react';
import type { CourseMetrics, CourseProfile, MathChapter, TutorMessage } from '../types/math';

interface AiCoachViewProps {
  messages: TutorMessage[];
  onAppendMessages: (msgs: TutorMessage[]) => void;
  onClearMessages: () => void;
  profile: CourseProfile;
  chapters: MathChapter[];
  metrics: CourseMetrics;
}

const STARTER_PROMPTS = [
  'Which chapter should I prioritize this week to maximize my academic efficiency?',
  'Explain the intuition behind the Rank-Nullity Theorem with a small matrix example.',
  'Create a 5-day exercise schedule to finish my remaining Riemann Integral problems.',
];

export const AiCoachView: React.FC<AiCoachViewProps> = ({
  messages,
  onAppendMessages,
  onClearMessages,
  profile,
  chapters,
  metrics,
}) => {
  const [input, setInput] = useState('');
  const [sending, setSending] = useState(false);
  const [error, setError] = useState<string | null>(null);
  const scrollRef = useRef<HTMLDivElement>(null);

  useEffect(() => {
    if (scrollRef.current) {
      scrollRef.current.scrollTop = scrollRef.current.scrollHeight;
    }
  }, [messages, sending]);

  const buildCourseContext = () => {
    const chapterLines = chapters
      .slice()
      .sort((a, b) => a.order - b.order)
      .map(
        (c) =>
          `- ${c.title} (${c.topic}): ${c.completedExercises}/${c.totalExercises} exercises, mastery ${c.masteryRating}%, target ${c.targetDate}`,
      )
      .join('\n');
    return `Course: ${profile.courseTitle}\nSyllabus Completion: ${metrics.syllabusPct}% (${metrics.completedExercises}/${metrics.totalExercises})\nAcademic Efficiency: ${metrics.academicEfficiencyScore}% (${metrics.efficiencyBand})\nDaily Exercise Goal: ${profile.dailyExerciseGoal}\nChapters:\n${chapterLines}`;
  };

  const sendMessage = async (textOverride?: string) => {
    const content = (textOverride ?? input).trim();
    if (!content || sending) return;

    const userMsg: TutorMessage = {
      id: `msg_${Date.now().toString(36)}_u`,
      role: 'user',
      content,
      timestamp: new Date().toISOString(),
    };

    const nextThread = [...messages, userMsg];
    onAppendMessages([userMsg]);
    if (!textOverride) setInput('');
    setSending(true);
    setError(null);

    try {
      const res = await fetch('/api/gemini/chat', {
        method: 'POST',
        headers: { 'Content-Type': 'application/json' },
        body: JSON.stringify({
          messages: nextThread.map((m) => ({ role: m.role, content: m.content })),
          courseContext: buildCourseContext(),
        }),
      });
      const data = await res.json();
      if (!res.ok) {
        throw new Error(data.error || 'Unable to receive response from math tutor.');
      }
      const assistantMsg: TutorMessage = {
        id: `msg_${Date.now().toString(36)}_a`,
        role: 'assistant',
        content: String(data.reply ?? ''),
        timestamp: new Date().toISOString(),
      };
      onAppendMessages([assistantMsg]);
    } catch (err) {
      setError(err instanceof Error ? err.message : 'Chat request failed.');
    } finally {
      setSending(false);
    }
  };

  const handleSubmit = (e: React.FormEvent) => {
    e.preventDefault();
    void sendMessage();
  };

  return (
    <div className="pro-card bg-white dark:bg-[#101726] border border-slate-200/90 dark:border-slate-800/90 rounded-xl flex flex-col h-[620px]">
      {/* Header */}
      <div className="px-5 py-4 border-b border-slate-200 dark:border-slate-800 flex items-center justify-between gap-4">
        <div>
          <h2 className="text-base font-semibold text-slate-900 dark:text-slate-100">
            Mathematics Tutor &amp; Study Strategist
          </h2>
          <p className="text-xs text-slate-500 dark:text-slate-400">
            Multi-turn guidance grounded in your current syllabus ({metrics.syllabusPct}% complete)
          </p>
        </div>

        {messages.length > 0 && (
          <button
            type="button"
            onClick={onClearMessages}
            className="inline-flex items-center gap-1.5 px-3 py-1.5 text-xs font-medium text-slate-600 dark:text-slate-400 border border-slate-200 dark:border-slate-700 rounded-lg hover:bg-slate-50 dark:hover:bg-slate-800 transition-colors"
          >
            <Trash2 className="w-3.5 h-3.5" aria-hidden="true" />
            Clear Thread
          </button>
        )}
      </div>

      {/* Scrollable Thread */}
      <div
        ref={scrollRef}
        className="flex-1 overflow-y-auto p-5 space-y-4"
        aria-live="polite"
      >
        {messages.length === 0 ? (
          <div className="h-full flex flex-col items-center justify-center text-center max-w-lg mx-auto space-y-4">
            <div className="space-y-1.5">
              <h3 className="text-sm font-semibold text-slate-900 dark:text-slate-100">
                Ask a proof question or optimize your study plan
              </h3>
              <p className="text-xs text-slate-500 dark:text-slate-400">
                Your tutor sees your chapter exercise counts, mastery ratings, and daily goal to give tailored mathematical help.
              </p>
            </div>
            <div className="flex flex-col gap-2 w-full">
              {STARTER_PROMPTS.map((prompt) => (
                <button
                  key={prompt}
                  type="button"
                  onClick={() => void sendMessage(prompt)}
                  className="text-left px-3.5 py-2.5 text-xs text-slate-700 dark:text-slate-300 bg-slate-50 dark:bg-slate-900 border border-slate-200 dark:border-slate-800 rounded-lg hover:border-indigo-400 dark:hover:border-indigo-500 transition-colors"
                >
                  {prompt}
                </button>
              ))}
            </div>
          </div>
        ) : (
          messages.map((msg) => (
            <div
              key={msg.id}
              className={`flex ${msg.role === 'user' ? 'justify-end' : 'justify-start'}`}
            >
              <div
                className={`max-w-[82%] rounded-xl px-4 py-3 text-sm leading-relaxed whitespace-pre-wrap ${
                  msg.role === 'user'
                    ? 'bg-indigo-600 text-white shadow-xs'
                    : 'bg-slate-50 dark:bg-slate-900 border border-slate-200 dark:border-slate-800 text-slate-800 dark:text-slate-200'
                }`}
              >
                {msg.content}
              </div>
            </div>
          ))
        )}

        {sending && (
          <div className="flex justify-start">
            <div className="px-4 py-2.5 rounded-xl bg-slate-50 dark:bg-slate-900 border border-slate-200 dark:border-slate-800 text-xs text-slate-500 dark:text-slate-400">
              Thinking through the mathematics...
            </div>
          </div>
        )}

        {error && (
          <div
            role="alert"
            className="p-3 rounded-lg bg-rose-50 dark:bg-rose-950/40 border border-rose-200 dark:border-rose-900 text-xs text-rose-700 dark:text-rose-300"
          >
            {error}
          </div>
        )}
      </div>

      {/* Input Composer */}
      <form
        onSubmit={handleSubmit}
        className="p-4 border-t border-slate-200 dark:border-slate-800 flex items-center gap-3"
      >
        <label htmlFor="ai-coach-input" className="sr-only">
          Ask your mathematics tutor
        </label>
        <input
          id="ai-coach-input"
          type="text"
          value={input}
          onChange={(e) => setInput(e.target.value)}
          placeholder="Ask about a theorem, proof step, or study pacing..."
          disabled={sending}
          className="flex-1 px-3.5 py-2 text-sm bg-slate-50 dark:bg-slate-900 border border-slate-200 dark:border-slate-700 rounded-lg text-slate-900 dark:text-slate-100 focus:outline-none focus:ring-2 focus:ring-indigo-500"
        />
        <button
          type="submit"
          disabled={sending || !input.trim()}
          className="pro-btn inline-flex items-center gap-1.5 px-4 py-2 text-xs font-medium bg-indigo-600 hover:bg-indigo-700 text-white rounded-lg shadow-xs disabled:opacity-50 whitespace-nowrap"
        >
          <Send className="w-3.5 h-3.5" aria-hidden="true" />
          Send
        </button>
      </form>
    </div>
  );
};
