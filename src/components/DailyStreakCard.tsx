import React, { useEffect, useState } from 'react';
import { CalendarCheck2, Check, Flame } from 'lucide-react';
import type { DailyProgressRecord, StreakSummary } from '../types/math';
import { validateDailyProgressDraft } from '../utils/mathMetrics';

interface DailyStreakCardProps {
  streak: StreakSummary;
  dailyGoal: number;
  todayIso: string;
  dailyRecords: DailyProgressRecord[];
  onSaveDailyProgress: (record: DailyProgressRecord) => void;
}

export const DailyStreakCard: React.FC<DailyStreakCardProps> = ({
  streak,
  dailyGoal,
  todayIso,
  dailyRecords,
  onSaveDailyProgress,
}) => {
  const [selectedDate, setSelectedDate] = useState(todayIso);
  const [questionsInput, setQuestionsInput] = useState(
    String(streak.todayQuestions > 0 ? streak.todayQuestions : dailyGoal),
  );
  const [minutesInput, setMinutesInput] = useState(
    String(streak.todayMinutes > 0 ? streak.todayMinutes : 30),
  );
  const [focusTopic, setFocusTopic] = useState('');
  const [reflection, setReflection] = useState('');
  const [error, setError] = useState<string | null>(null);
  const [savedNotice, setSavedNotice] = useState<string | null>(null);

  const selectedCell = streak.last14Days.find((d) => d.date === selectedDate);
  const existingRecordForDate = dailyRecords.find((r) => r.date === selectedDate);

  useEffect(() => {
    const rec = dailyRecords.find((r) => r.date === selectedDate);
    const cell = streak.last14Days.find((d) => d.date === selectedDate);
    const qs = rec?.questionsSolved ?? cell?.questionsSolved ?? 0;
    const mins = rec?.minutesSpent ?? cell?.minutesSpent ?? 0;

    setQuestionsInput(String(qs > 0 ? qs : selectedDate === todayIso ? dailyGoal : 0));
    setMinutesInput(String(mins > 0 ? mins : selectedDate === todayIso ? 30 : 0));
    setFocusTopic(rec?.focusTopic ?? cell?.focusTopic ?? '');
    setReflection(rec?.reflection ?? cell?.reflection ?? '');
    setError(null);
  }, [selectedDate, dailyRecords, streak.last14Days, todayIso, dailyGoal]);

  const handleSave = (e: React.FormEvent) => {
    e.preventDefault();
    const parsedQuestions = Number.parseInt(questionsInput, 10);
    const parsedMinutes = Number.parseInt(minutesInput, 10);

    const validationError = validateDailyProgressDraft({
      date: selectedDate,
      questionsSolved: Number.isNaN(parsedQuestions) ? -1 : parsedQuestions,
      minutesSpent: Number.isNaN(parsedMinutes) ? -1 : parsedMinutes,
      focusTopic,
      reflection,
    });

    if (validationError) {
      setError(validationError);
      return;
    }

    const record: DailyProgressRecord = {
      date: selectedDate,
      questionsSolved: parsedQuestions,
      minutesSpent: parsedMinutes,
      goalTarget: dailyGoal,
      goalMet: parsedQuestions >= dailyGoal,
      checkedIn: true,
      focusTopic: focusTopic.trim().slice(0, 80),
      reflection: reflection.trim().slice(0, 500),
      updatedAt: new Date().toISOString(),
    };

    onSaveDailyProgress(record);
    setError(null);
    setSavedNotice(`Saved ${selectedDate} · ${parsedQuestions} question(s), ${parsedMinutes} min`);
    setTimeout(() => setSavedNotice(null), 3500);
  };

  const todayProgressPct = Math.min(
    100,
    Math.round((streak.todayQuestions / Math.max(1, dailyGoal)) * 100),
  );

  return (
    <section
      aria-label="Daily Streak and Daily Progress"
      className="pro-card bg-white dark:bg-[#101726] border border-slate-200/90 dark:border-slate-800/90 rounded-xl p-5 space-y-5"
    >
      {/* Header: Streak Status & Key Counts */}
      <div className="flex flex-wrap items-center justify-between gap-4">
        <div className="flex items-start gap-3">
          <div
            className={`w-10 h-10 rounded-lg flex items-center justify-center border shrink-0 ${
              streak.currentStreakDays > 0
                ? 'bg-amber-50 dark:bg-amber-950/50 border-amber-200 dark:border-amber-900/70 text-amber-600 dark:text-amber-400'
                : 'bg-slate-50 dark:bg-slate-900 border-slate-200 dark:border-slate-800 text-slate-500 dark:text-slate-400'
            }`}
          >
            <Flame className="w-5 h-5" aria-hidden="true" />
          </div>

          <div>
            <div className="flex items-center gap-2">
              <h2 className="text-base font-semibold text-slate-900 dark:text-slate-100">
                Daily Streak &amp; Progress
              </h2>
              <span aria-hidden="true" className="text-slate-300 dark:text-slate-700">
                ·
              </span>
              <span
                className={`text-xs font-semibold ${
                  streak.todayActive
                    ? 'text-emerald-700 dark:text-emerald-400'
                    : streak.streakAtRisk
                      ? 'text-amber-700 dark:text-amber-400'
                      : 'text-slate-500 dark:text-slate-400'
                }`}
              >
                {streak.todayActive
                  ? 'Active Today'
                  : streak.streakAtRisk
                    ? 'Log Today to Keep Streak'
                    : 'Ready to Start'}
              </span>
            </div>
            <p className="text-xs text-slate-500 dark:text-slate-400 mt-0.5">
              {streak.todayActive
                ? `Today: ${streak.todayQuestions} of ${dailyGoal} target question(s) · ${streak.todayMinutes} min studied`
                : `Daily target: ${dailyGoal} question(s) · Click any day below or save today's check-in`}
            </p>
          </div>
        </div>

        {/* Streak Telemetry Readout */}
        <div className="flex items-center gap-6">
          <div>
            <div className="text-[11px] text-slate-500 dark:text-slate-400">Current Streak</div>
            <div
              data-testid="daily-streak-current"
              className="text-xl font-bold font-mono tabular-nums text-slate-900 dark:text-slate-50"
            >
              {streak.currentStreakDays}d
            </div>
          </div>

          <div className="h-8 w-px bg-slate-200 dark:bg-slate-800" aria-hidden="true" />

          <div>
            <div className="text-[11px] text-slate-500 dark:text-slate-400">Longest Streak</div>
            <div
              data-testid="daily-streak-longest"
              className="text-xl font-bold font-mono tabular-nums text-slate-900 dark:text-slate-50"
            >
              {streak.longestStreakDays}d
            </div>
          </div>

          <div className="h-8 w-px bg-slate-200 dark:bg-slate-800" aria-hidden="true" />

          <div>
            <div className="text-[11px] text-slate-500 dark:text-slate-400">Active Days</div>
            <div className="text-xl font-bold font-mono tabular-nums text-slate-900 dark:text-slate-50">
              {streak.totalActiveDays}
            </div>
          </div>
        </div>
      </div>

      {/* Today's Daily Goal Progress Strip */}
      <div className="space-y-1.5">
        <div className="flex items-center justify-between text-xs">
          <span className="text-slate-600 dark:text-slate-400 font-medium">
            Today&apos;s Goal Progress ({streak.todayQuestions} / {dailyGoal} question(s))
          </span>
          <span className="font-mono font-semibold tabular-nums text-slate-900 dark:text-slate-100">
            {todayProgressPct}%
          </span>
        </div>
        <div className="h-2 bg-slate-100 dark:bg-slate-800/90 rounded-full overflow-hidden">
          <div
            className={`pro-progress h-full rounded-full ${
              streak.todayGoalMet
                ? 'bg-emerald-600 dark:bg-emerald-500'
                : 'bg-indigo-600 dark:bg-indigo-500'
            }`}
            style={{ width: `${todayProgressPct}%` }}
          />
        </div>
      </div>

      {/* 14-Day Interactive Streak Grid */}
      <div className="space-y-2">
        <div className="grid grid-cols-7 sm:grid-cols-14 gap-1.5">
          {streak.last14Days.map((day) => {
            const isSelected = day.date === selectedDate;
            const tileClasses = day.goalMet
              ? 'bg-emerald-600 dark:bg-emerald-500 border-emerald-600 dark:border-emerald-500 text-white'
              : day.active
                ? 'bg-indigo-600 dark:bg-indigo-500 border-indigo-600 dark:border-indigo-500 text-white'
                : 'bg-slate-50 dark:bg-slate-900/70 border-slate-200 dark:border-slate-800 text-slate-600 dark:text-slate-400 hover:border-indigo-300 dark:hover:border-indigo-700';

            return (
              <button
                key={day.date}
                type="button"
                onClick={() => setSelectedDate(day.date)}
                aria-label={`${day.date}: ${day.questionsSolved} question(s), ${day.minutesSpent} minutes`}
                aria-pressed={isSelected}
                className={`pro-btn py-2 px-1 rounded-lg border text-center flex flex-col items-center justify-center gap-0.5 ${tileClasses} ${
                  isSelected
                    ? 'ring-2 ring-indigo-500/70 dark:ring-indigo-400/80 ring-offset-1 dark:ring-offset-[#101726]'
                    : day.isToday
                      ? 'ring-1 ring-indigo-400/60'
                      : ''
                }`}
              >
                <span className="text-[10px] opacity-80 leading-none">{day.shortDay}</span>
                <span className="text-xs font-mono font-semibold tabular-nums leading-tight">
                  {day.dayNum}
                </span>
                <span className="text-[10px] font-mono tabular-nums opacity-90 leading-none">
                  {day.active ? `${day.questionsSolved}q` : '·'}
                </span>
              </button>
            );
          })}
        </div>

        <div className="flex flex-wrap items-center justify-between gap-2 text-[11px] text-slate-500 dark:text-slate-400">
          <div className="flex items-center gap-3">
            <span className="inline-flex items-center gap-1.5">
              <span className="w-2.5 h-2.5 rounded-xs bg-slate-200 dark:bg-slate-800 inline-block" aria-hidden="true" />
              Inactive
            </span>
            <span className="inline-flex items-center gap-1.5">
              <span className="w-2.5 h-2.5 rounded-xs bg-indigo-600 dark:bg-indigo-500 inline-block" aria-hidden="true" />
              Logged
            </span>
            <span className="inline-flex items-center gap-1.5">
              <span className="w-2.5 h-2.5 rounded-xs bg-emerald-600 dark:bg-emerald-500 inline-block" aria-hidden="true" />
              Goal Met ({dailyGoal}+)
            </span>
          </div>

          <div className="font-mono">
            Selected: {selectedDate}
            {selectedCell?.active
              ? ` · ${selectedCell.questionsSolved} question(s) · ${selectedCell.minutesSpent}m${
                  selectedCell.focusTopic ? ` · ${selectedCell.focusTopic}` : ''
                }`
              : ' · No check-in yet'}
          </div>
        </div>
      </div>

      {/* Store Daily Progress Inline Form */}
      <form
        onSubmit={handleSave}
        className="pt-4 border-t border-slate-100 dark:border-slate-800/80 space-y-3"
      >
        <div className="flex flex-wrap items-center justify-between gap-2">
          <div className="flex items-center gap-2 text-xs font-semibold text-slate-800 dark:text-slate-200">
            <CalendarCheck2 className="w-4 h-4 text-indigo-600 dark:text-indigo-400" aria-hidden="true" />
            <span>
              {existingRecordForDate || selectedCell?.active
                ? `Update Daily Progress (${selectedDate})`
                : `Store Daily Progress (${selectedDate})`}
            </span>
          </div>
          {savedNotice && (
            <span
              role="status"
              className="inline-flex items-center gap-1 text-xs font-medium text-emerald-700 dark:text-emerald-400"
            >
              <Check className="w-3.5 h-3.5" aria-hidden="true" />
              {savedNotice}
            </span>
          )}
        </div>

        {error && (
          <div
            role="alert"
            className="p-2.5 text-xs font-medium text-rose-700 dark:text-rose-300 bg-rose-50 dark:bg-rose-950/50 border border-rose-200 dark:border-rose-900 rounded-lg"
          >
            {error}
          </div>
        )}

        <div className="grid grid-cols-1 sm:grid-cols-12 gap-2.5 items-end">
          <div className="sm:col-span-2">
            <label
              htmlFor="daily-progress-date"
              className="block text-[11px] font-medium text-slate-600 dark:text-slate-400 mb-1"
            >
              Date
            </label>
            <input
              id="daily-progress-date"
              type="date"
              value={selectedDate}
              onChange={(e) => setSelectedDate(e.target.value)}
              className="w-full px-2.5 py-2 text-xs font-mono bg-slate-50 dark:bg-slate-900 border border-slate-200 dark:border-slate-700 rounded-lg text-slate-900 dark:text-slate-100 focus:outline-none focus:ring-2 focus:ring-indigo-500"
            />
          </div>

          <div className="sm:col-span-2">
            <label
              htmlFor="daily-progress-questions"
              className="block text-[11px] font-medium text-slate-600 dark:text-slate-400 mb-1"
            >
              Question(s)
            </label>
            <input
              id="daily-progress-questions"
              type="number"
              min={0}
              max={2000}
              value={questionsInput}
              onChange={(e) => setQuestionsInput(e.target.value)}
              className="w-full px-2.5 py-2 text-xs font-mono bg-slate-50 dark:bg-slate-900 border border-slate-200 dark:border-slate-700 rounded-lg text-slate-900 dark:text-slate-100 focus:outline-none focus:ring-2 focus:ring-indigo-500"
            />
          </div>

          <div className="sm:col-span-2">
            <label
              htmlFor="daily-progress-minutes"
              className="block text-[11px] font-medium text-slate-600 dark:text-slate-400 mb-1"
            >
              Minutes
            </label>
            <input
              id="daily-progress-minutes"
              type="number"
              min={0}
              max={1440}
              value={minutesInput}
              onChange={(e) => setMinutesInput(e.target.value)}
              className="w-full px-2.5 py-2 text-xs font-mono bg-slate-50 dark:bg-slate-900 border border-slate-200 dark:border-slate-700 rounded-lg text-slate-900 dark:text-slate-100 focus:outline-none focus:ring-2 focus:ring-indigo-500"
            />
          </div>

          <div className="sm:col-span-3">
            <label
              htmlFor="daily-progress-topic"
              className="block text-[11px] font-medium text-slate-600 dark:text-slate-400 mb-1"
            >
              Focus Topic (optional)
            </label>
            <input
              id="daily-progress-topic"
              type="text"
              maxLength={80}
              value={focusTopic}
              onChange={(e) => setFocusTopic(e.target.value)}
              placeholder="e.g., Integration by Parts"
              className="w-full px-2.5 py-2 text-xs bg-slate-50 dark:bg-slate-900 border border-slate-200 dark:border-slate-700 rounded-lg text-slate-900 dark:text-slate-100 focus:outline-none focus:ring-2 focus:ring-indigo-500"
            />
          </div>

          <div className="sm:col-span-3 flex items-center gap-2">
            <div className="flex-1 min-w-0">
              <label
                htmlFor="daily-progress-note"
                className="block text-[11px] font-medium text-slate-600 dark:text-slate-400 mb-1"
              >
                Daily Note
              </label>
              <input
                id="daily-progress-note"
                type="text"
                maxLength={500}
                value={reflection}
                onChange={(e) => setReflection(e.target.value)}
                placeholder="Key takeaway..."
                className="w-full px-2.5 py-2 text-xs bg-slate-50 dark:bg-slate-900 border border-slate-200 dark:border-slate-700 rounded-lg text-slate-900 dark:text-slate-100 focus:outline-none focus:ring-2 focus:ring-indigo-500"
              />
            </div>

            <button
              type="submit"
              className="pro-btn mt-4 px-3.5 py-2 text-xs font-semibold bg-indigo-600 hover:bg-indigo-700 text-white rounded-lg shadow-xs whitespace-nowrap shrink-0"
            >
              Save Progress
            </button>
          </div>
        </div>
      </form>
    </section>
  );
};
