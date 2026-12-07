import React, { useEffect, useState } from 'react';
import { CalendarCheck2, Check, ChevronDown, ChevronUp, Flame, SlidersHorizontal } from 'lucide-react';
import type { CourseMetrics, DailyProgressRecord, StreakSummary } from '../types/math';
import { roundToOneDecimal, validateDailyProgressDraft } from '../utils/mathMetrics';

interface CondensedStatsAndStreakProps {
  metrics: CourseMetrics;
  streak: StreakSummary;
  dailyGoal: number;
  todayIso: string;
  dailyRecords: DailyProgressRecord[];
  onUpdateGoal: (nextGoal: number) => void;
  onSaveDailyProgress: (record: DailyProgressRecord) => void;
}

export const CondensedStatsAndStreak: React.FC<CondensedStatsAndStreakProps> = ({
  metrics,
  streak,
  dailyGoal,
  todayIso,
  dailyRecords,
  onUpdateGoal,
  onSaveDailyProgress,
}) => {
  const [editingGoal, setEditingGoal] = useState(false);
  const [goalDraft, setGoalDraft] = useState(String(dailyGoal));
  const [checkInOpen, setCheckInOpen] = useState(false);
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

  const handleSaveGoal = (e: React.FormEvent) => {
    e.preventDefault();
    const parsed = Number.parseInt(goalDraft, 10);
    if (Number.isInteger(parsed) && parsed >= 1 && parsed <= 500) {
      onUpdateGoal(parsed);
      setEditingGoal(false);
    }
  };

  const handleSaveDaily = (e: React.FormEvent) => {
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

  const score = metrics.academicEfficiencyScore;
  const bandColor =
    score >= 85
      ? 'bg-emerald-600 dark:bg-emerald-500'
      : score >= 70
        ? 'bg-indigo-600 dark:bg-indigo-500'
        : score >= 45
          ? 'bg-amber-600 dark:bg-amber-500'
          : 'bg-rose-600 dark:bg-rose-500';

  const bandTextColor =
    score >= 85
      ? 'text-emerald-700 dark:text-emerald-400'
      : score >= 70
        ? 'text-indigo-700 dark:text-indigo-400'
        : score >= 45
          ? 'text-amber-700 dark:text-amber-400'
          : 'text-rose-700 dark:text-rose-400';

  const todayProgressPct = Math.min(
    100,
    Math.round((streak.todayQuestions / Math.max(1, dailyGoal)) * 100),
  );

  return (
    <section
      aria-label="Overall Streak and Condensed Course Stats"
      className="pro-card bg-white dark:bg-[#101726] border border-slate-200/90 dark:border-slate-800/90 rounded-xl overflow-hidden"
    >
      {/* Top Band: Overall Streak + Academic Efficiency */}
      <div className="p-5 grid grid-cols-1 lg:grid-cols-12 gap-5 items-center border-b border-slate-200/80 dark:border-slate-800/80">
        {/* Overall Streak Summary */}
        <div className="lg:col-span-6 flex flex-wrap items-center justify-between gap-4">
          <div className="flex items-center gap-3 min-w-0">
            <div
              className={`w-10 h-10 rounded-lg flex items-center justify-center border shrink-0 ${
                streak.currentStreakDays > 0
                  ? 'bg-amber-50 dark:bg-amber-950/50 border-amber-200 dark:border-amber-900/70 text-amber-600 dark:text-amber-400'
                  : 'bg-slate-50 dark:bg-slate-900 border-slate-200 dark:border-slate-800 text-slate-500 dark:text-slate-400'
              }`}
            >
              <Flame className="w-5 h-5" aria-hidden="true" />
            </div>
            <div className="min-w-0">
              <div className="flex items-center gap-2">
                <h2 className="text-sm font-semibold text-slate-900 dark:text-slate-100">
                  Overall Streak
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
                      ? 'Keep Streak Going'
                      : 'Ready to Start'}
                </span>
              </div>
              <p className="text-xs text-slate-500 dark:text-slate-400 mt-0.5 truncate">
                Today: <span className="font-mono tabular-nums">{streak.todayQuestions} / {dailyGoal}</span> question(s) ({todayProgressPct}%)
              </p>
            </div>
          </div>

          <div className="flex items-center gap-4 shrink-0">
            <div>
              <div className="text-[11px] text-slate-500 dark:text-slate-400">Current</div>
              <div
                data-testid="daily-streak-current"
                className="text-lg font-bold font-mono tabular-nums text-slate-900 dark:text-slate-50"
              >
                {streak.currentStreakDays}d
              </div>
            </div>
            <div className="h-7 w-px bg-slate-200 dark:bg-slate-800" aria-hidden="true" />
            <div>
              <div className="text-[11px] text-slate-500 dark:text-slate-400">Best</div>
              <div
                data-testid="daily-streak-longest"
                className="text-lg font-bold font-mono tabular-nums text-slate-900 dark:text-slate-50"
              >
                {streak.longestStreakDays}d
              </div>
            </div>
            <div className="h-7 w-px bg-slate-200 dark:bg-slate-800" aria-hidden="true" />
            <div>
              <div className="text-[11px] text-slate-500 dark:text-slate-400">Days</div>
              <div className="text-lg font-bold font-mono tabular-nums text-slate-900 dark:text-slate-50">
                {streak.totalActiveDays}
              </div>
            </div>
          </div>
        </div>

        {/* Compiled Efficiency & Daily Goal */}
        <div className="lg:col-span-6 lg:border-l lg:border-slate-200/80 lg:dark:border-slate-800/80 lg:pl-5 space-y-2">
          <div className="flex flex-wrap items-center justify-between gap-2">
            <div className="flex items-center gap-2">
              <span className="text-xs font-medium text-slate-600 dark:text-slate-400">
                Academic Efficiency
              </span>
              <span aria-hidden="true" className="text-slate-300 dark:text-slate-700">
                ·
              </span>
              <span className={`text-xs font-semibold ${bandTextColor}`}>
                {metrics.efficiencyBand}
              </span>
            </div>

            <div className="flex items-center gap-3">
              {!editingGoal ? (
                <button
                  type="button"
                  onClick={() => {
                    setGoalDraft(String(dailyGoal));
                    setEditingGoal(true);
                  }}
                  className="inline-flex items-center gap-1 px-2.5 py-1 text-[11px] font-medium text-slate-700 dark:text-slate-300 border border-slate-200 dark:border-slate-700 rounded-md hover:bg-slate-50 dark:hover:bg-slate-800 transition-colors whitespace-nowrap"
                >
                  <SlidersHorizontal className="w-3 h-3" aria-hidden="true" />
                  Target: <span className="font-mono tabular-nums">{dailyGoal}</span> qs
                </button>
              ) : (
                <form onSubmit={handleSaveGoal} className="flex items-center gap-1.5">
                  <label htmlFor="daily-goal-input" className="sr-only">
                    Daily question target
                  </label>
                  <input
                    id="daily-goal-input"
                    type="number"
                    min={1}
                    max={500}
                    value={goalDraft}
                    onChange={(e) => setGoalDraft(e.target.value)}
                    className="w-16 px-2 py-0.5 text-xs font-mono bg-white dark:bg-slate-900 border border-slate-300 dark:border-slate-700 rounded text-slate-900 dark:text-slate-100"
                  />
                  <button
                    type="submit"
                    className="pro-btn px-2 py-0.5 text-[11px] font-medium bg-indigo-600 text-white rounded hover:bg-indigo-700"
                  >
                    Save
                  </button>
                  <button
                    type="button"
                    onClick={() => setEditingGoal(false)}
                    className="px-1.5 py-0.5 text-[11px] text-slate-500 hover:text-slate-800 dark:hover:text-slate-200"
                  >
                    Cancel
                  </button>
                </form>
              )}

              <span
                data-testid="efficiency-score"
                className="text-lg font-bold font-mono tabular-nums text-slate-900 dark:text-slate-50"
              >
                {score.toFixed(1)}%
              </span>
            </div>
          </div>

          <div
            role="progressbar"
            aria-valuenow={Math.round(score)}
            aria-valuemin={0}
            aria-valuemax={100}
            aria-label="Total Academic Efficiency Progress"
            className="w-full h-2 bg-slate-100 dark:bg-slate-800/90 rounded-full overflow-hidden"
          >
            <div
              className={`pro-progress h-full ${bandColor} rounded-full`}
              style={{ width: `${Math.min(100, Math.max(0, score))}%` }}
            />
          </div>

          <div className="flex items-center justify-between text-[11px] text-slate-500 dark:text-slate-400">
            <span>Pace {metrics.efficiencyBreakdown.paceScore.toFixed(0)}%</span>
            <span>Mastery {metrics.efficiencyBreakdown.masteryScore.toFixed(0)}%</span>
            <span>Consistency {metrics.efficiencyBreakdown.consistencyScore.toFixed(0)}%</span>
          </div>
        </div>
      </div>

      {/* Middle Band: Condensed 4-Column Compiled Stats */}
      <div
        aria-label="Condensed Compiled Stats"
        className="grid grid-cols-2 lg:grid-cols-4 border-b border-slate-200/80 dark:border-slate-800/80"
      >
        <div className="px-5 py-3.5 border-b border-r lg:border-b-0 border-slate-200/80 dark:border-slate-800/80">
          <div className="text-[11px] text-slate-500 dark:text-slate-400">Exercises Done</div>
          <div
            data-testid="exercises-ratio"
            className="text-lg font-bold font-mono tabular-nums text-slate-900 dark:text-slate-50 mt-0.5"
          >
            {metrics.completedExercises} / {metrics.totalExercises}
          </div>
          <div className="text-[11px] text-slate-500 dark:text-slate-400 mt-0.5">
            {metrics.inProgressExercises} in progress
          </div>
        </div>

        <div className="px-5 py-3.5 border-b lg:border-b-0 lg:border-r border-slate-200/80 dark:border-slate-800/80">
          <div className="text-[11px] text-slate-500 dark:text-slate-400">Questions Completed</div>
          <div
            data-testid="questions-ratio"
            className="text-lg font-bold font-mono tabular-nums text-slate-900 dark:text-slate-50 mt-0.5"
          >
            {metrics.completedQuestions} / {metrics.totalQuestions} qs
          </div>
          <div
            data-testid="syllabus-pct"
            className="text-[11px] text-slate-500 dark:text-slate-400 mt-0.5 font-mono tabular-nums"
          >
            {metrics.syllabusPct.toFixed(1)}% · {metrics.remainingQuestions} left
          </div>
        </div>

        <div className="px-5 py-3.5 border-r border-slate-200/80 dark:border-slate-800/80">
          <div className="text-[11px] text-slate-500 dark:text-slate-400">Weighted Mastery</div>
          <div
            data-testid="weighted-mastery"
            className="text-lg font-bold font-mono tabular-nums text-slate-900 dark:text-slate-50 mt-0.5"
          >
            {metrics.weightedMasteryPct.toFixed(1)}%
          </div>
          <div className="text-[11px] text-slate-500 dark:text-slate-400 mt-0.5">
            Avg accuracy {metrics.avgAccuracyPct.toFixed(1)}%
          </div>
        </div>

        <div className="px-5 py-3.5">
          <div className="text-[11px] text-slate-500 dark:text-slate-400">Study Time &amp; Pace</div>
          <div className="text-lg font-bold font-mono tabular-nums text-slate-900 dark:text-slate-50 mt-0.5">
            {roundToOneDecimal(metrics.totalStudyMinutes / 60)}h
          </div>
          <div className="text-[11px] text-slate-500 dark:text-slate-400 mt-0.5">
            {metrics.avgQuestionsPerActiveDay} question(s)/active day
          </div>
        </div>
      </div>

      {/* Bottom Band: 14-Day Streak Strip & Collapsible Quick Check-in */}
      <div className="px-5 py-4 space-y-3">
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
                className={`pro-btn py-1.5 px-1 rounded-lg border text-center flex flex-col items-center justify-center gap-0.5 ${tileClasses} ${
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
          <div className="font-mono">
            {selectedDate}
            {selectedCell?.active
              ? ` · ${selectedCell.questionsSolved} qs · ${selectedCell.minutesSpent}m${
                  selectedCell.focusTopic ? ` · ${selectedCell.focusTopic}` : ''
                }`
              : ' · No check-in logged'}
          </div>

          <button
            type="button"
            onClick={() => setCheckInOpen((prev) => !prev)}
            className="inline-flex items-center gap-1.5 px-2.5 py-1 text-xs font-medium text-indigo-600 dark:text-indigo-400 hover:bg-indigo-50 dark:hover:bg-indigo-950/50 rounded-md transition-colors"
          >
            <CalendarCheck2 className="w-3.5 h-3.5" aria-hidden="true" />
            <span>Quick Daily Check-in</span>
            {checkInOpen ? (
              <ChevronUp className="w-3.5 h-3.5" aria-hidden="true" />
            ) : (
              <ChevronDown className="w-3.5 h-3.5" aria-hidden="true" />
            )}
          </button>
        </div>

        {checkInOpen && (
          <form
            onSubmit={handleSaveDaily}
            className="pt-3 border-t border-slate-100 dark:border-slate-800/80 space-y-3"
          >
            {savedNotice && (
              <div
                role="status"
                className="inline-flex items-center gap-1 text-xs font-medium text-emerald-700 dark:text-emerald-400"
              >
                <Check className="w-3.5 h-3.5" aria-hidden="true" />
                {savedNotice}
              </div>
            )}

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
                  placeholder="Topic covered..."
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
        )}
      </div>
    </section>
  );
};
