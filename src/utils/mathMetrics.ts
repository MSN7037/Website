import type {
  ChapterStatus,
  CourseMetrics,
  CourseProfile,
  DailyProgressRecord,
  DailyQuote,
  EfficiencyBand,
  MathChapter,
  StreakDayCell,
  StreakSummary,
  StudyLog,
  TrendPoint,
} from '../types/math';

export const MATH_QUOTES: DailyQuote[] = [
  {
    text: 'Mathematics is not about numbers, equations, computations, or algorithms: it is about understanding.',
    author: 'William Paul Thurston',
    context: 'On conceptual clarity over rote drills',
  },
  {
    text: 'Read Euler, read Euler, he is the master of us all.',
    author: 'Pierre-Simon Laplace',
    context: 'On building intuition through foundational proofs',
  },
  {
    text: 'In mathematics the art of proposing a question must be held of higher value than solving it.',
    author: 'Georg Cantor',
    context: 'On curiosity-driven problem formulation',
  },
  {
    text: 'Pure mathematics is, in its way, the poetry of logical ideas.',
    author: 'Albert Einstein',
    context: 'Emmy Noether tribute, 1935',
  },
  {
    text: 'The beauty of mathematics only shows itself to more patient followers.',
    author: 'Maryam Mirzakhani',
    context: 'Fields Medalist on sustained geometric thinking',
  },
  {
    text: 'Do not worry about your difficulties in mathematics. I can assure you mine are still greater.',
    author: 'Albert Einstein',
    context: 'On persistence through hard problem sets',
  },
  {
    text: 'It is not knowledge, but the act of learning, not possession but the act of getting there, which grants the greatest enjoyment.',
    author: 'Carl Friedrich Gauss',
    context: 'Letter to Farkas Bolyai, 1808',
  },
  {
    text: 'The only way to learn mathematics is to do mathematics.',
    author: 'Paul Halmos',
    context: 'On active exercise practice',
  },
  {
    text: 'What is now proved was once only imagined.',
    author: 'William Blake',
    context: 'Proverbs of Hell',
  },
  {
    text: 'An equation means nothing to me unless it expresses a thought of God.',
    author: 'Srinivasa Ramanujan',
    context: 'On deep pattern recognition in number theory',
  },
  {
    text: 'If you cannot solve a problem, then there is an easier problem you can solve: find it.',
    author: 'George Pólya',
    context: 'How to Solve It',
  },
  {
    text: 'Wherever there is number, there is beauty.',
    author: 'Proclus',
    context: 'Commentary on Euclid’s Elements',
  },
];

export function clamp(value: number, min: number, max: number): number {
  return Math.min(max, Math.max(min, value));
}

export function roundToOneDecimal(value: number): number {
  return Math.round(value * 10) / 10;
}

export function deriveChapterStatus(completedExercises: number, totalExercises: number): ChapterStatus {
  if (totalExercises <= 0 || completedExercises <= 0) return 'not_started';
  if (completedExercises >= totalExercises) return 'completed';
  return 'in_progress';
}

export function getDailyMathQuote(dateStr: string, offset = 0): DailyQuote {
  let hash = 0;
  for (let i = 0; i < dateStr.length; i++) {
    hash = (hash * 31 + dateStr.charCodeAt(i)) >>> 0;
  }
  const index = Math.abs(hash + offset) % MATH_QUOTES.length;
  return MATH_QUOTES[index];
}

function buildDailyTotalsMap(
  logs: StudyLog[],
  dailyRecords: DailyProgressRecord[],
): Map<
  string,
  {
    exercises: number;
    minutes: number;
    checkedIn: boolean;
    focusTopic: string;
    reflection: string;
    goalTarget: number | null;
  }
> {
  const byDate = new Map<
    string,
    {
      exercises: number;
      minutes: number;
      checkedIn: boolean;
      focusTopic: string;
      reflection: string;
      goalTarget: number | null;
    }
  >();

  for (const log of logs) {
    const existing = byDate.get(log.date) ?? {
      exercises: 0,
      minutes: 0,
      checkedIn: false,
      focusTopic: '',
      reflection: '',
      goalTarget: null,
    };
    existing.exercises += Math.max(0, log.exercisesCompleted);
    existing.minutes += Math.max(0, log.minutesSpent);
    if (log.exercisesCompleted > 0 || log.minutesSpent > 0) {
      existing.checkedIn = true;
    }
    if (!existing.focusTopic && log.chapterTitle) {
      existing.focusTopic = log.chapterTitle;
    }
    byDate.set(log.date, existing);
  }

  for (const rec of dailyRecords) {
    const existing = byDate.get(rec.date) ?? {
      exercises: 0,
      minutes: 0,
      checkedIn: false,
      focusTopic: '',
      reflection: '',
      goalTarget: null,
    };
    const exercises = Math.max(existing.exercises, Math.max(0, rec.exercisesSolved));
    const minutes = Math.max(existing.minutes, Math.max(0, rec.minutesSpent));
    byDate.set(rec.date, {
      exercises,
      minutes,
      checkedIn: existing.checkedIn || rec.checkedIn || exercises > 0 || minutes > 0,
      focusTopic: rec.focusTopic || existing.focusTopic,
      reflection: rec.reflection || existing.reflection,
      goalTarget: rec.goalTarget,
    });
  }

  return byDate;
}

export function computeStreak(
  logs: StudyLog[],
  referenceDateStr: string,
  dailyRecords: DailyProgressRecord[] = [],
): number {
  const byDate = buildDailyTotalsMap(logs, dailyRecords);
  const activeDates = new Set<string>();
  for (const [date, entry] of byDate.entries()) {
    if (entry.checkedIn || entry.exercises > 0 || entry.minutes > 0) {
      activeDates.add(date);
    }
  }
  if (activeDates.size === 0) return 0;

  const refDate = new Date(`${referenceDateStr}T00:00:00Z`);
  if (Number.isNaN(refDate.getTime())) return 0;

  let streak = 0;
  // Allow streak to start today or yesterday if today hasn't been logged yet
  const todayIso = refDate.toISOString().slice(0, 10);
  const cursor = new Date(refDate);
  if (!activeDates.has(todayIso)) {
    cursor.setUTCDate(cursor.getUTCDate() - 1);
    if (!activeDates.has(cursor.toISOString().slice(0, 10))) {
      return 0;
    }
  }

  while (activeDates.has(cursor.toISOString().slice(0, 10))) {
    streak += 1;
    cursor.setUTCDate(cursor.getUTCDate() - 1);
  }
  return streak;
}

export function computeLongestStreak(activeDates: Set<string>): number {
  if (activeDates.size === 0) return 0;
  const sorted = Array.from(activeDates).sort();
  let best = 1;
  let run = 1;

  for (let i = 1; i < sorted.length; i++) {
    const prev = new Date(`${sorted[i - 1]}T00:00:00Z`).getTime();
    const curr = new Date(`${sorted[i]}T00:00:00Z`).getTime();
    const diffDays = Math.round((curr - prev) / 86400000);
    if (diffDays === 1) {
      run += 1;
      if (run > best) best = run;
    } else if (diffDays > 1) {
      run = 1;
    }
  }
  return best;
}

export function computeStreakSummary(
  logs: StudyLog[],
  dailyRecords: DailyProgressRecord[],
  dailyGoal: number,
  referenceDateStr: string,
): StreakSummary {
  const safeGoal = Math.max(1, dailyGoal);
  const byDate = buildDailyTotalsMap(logs, dailyRecords);
  const activeDates = new Set<string>();
  for (const [date, entry] of byDate.entries()) {
    if (entry.checkedIn || entry.exercises > 0 || entry.minutes > 0) {
      activeDates.add(date);
    }
  }

  const currentStreakDays = computeStreak(logs, referenceDateStr, dailyRecords);
  const longestStreakDays = Math.max(currentStreakDays, computeLongestStreak(activeDates));
  const totalActiveDays = activeDates.size;

  const todayEntry = byDate.get(referenceDateStr);
  const todayExercises = todayEntry?.exercises ?? 0;
  const todayMinutes = todayEntry?.minutes ?? 0;
  const todayActive = activeDates.has(referenceDateStr);
  const todayGoalMet = todayExercises >= safeGoal;
  const streakAtRisk = currentStreakDays > 0 && !todayActive;

  const refDate = new Date(`${referenceDateStr}T00:00:00Z`);
  const last14Days: StreakDayCell[] = [];
  if (!Number.isNaN(refDate.getTime())) {
    const weekdayNames = ['S', 'M', 'T', 'W', 'T', 'F', 'S'];
    for (let offset = 13; offset >= 0; offset--) {
      const dt = new Date(refDate);
      dt.setUTCDate(dt.getUTCDate() - offset);
      const iso = dt.toISOString().slice(0, 10);
      const entry = byDate.get(iso);
      const exercisesSolved = entry?.exercises ?? 0;
      const minutesSpent = entry?.minutes ?? 0;
      const active = activeDates.has(iso);
      const targetForDay = entry?.goalTarget ?? safeGoal;
      last14Days.push({
        date: iso,
        shortDay: weekdayNames[dt.getUTCDay()],
        dayNum: String(dt.getUTCDate()),
        exercisesSolved,
        minutesSpent,
        goalMet: exercisesSolved >= targetForDay,
        active,
        isToday: iso === referenceDateStr,
        checkedIn: Boolean(entry?.checkedIn),
        focusTopic: entry?.focusTopic ?? '',
        reflection: entry?.reflection ?? '',
      });
    }
  }

  return {
    currentStreakDays,
    longestStreakDays,
    totalActiveDays,
    todayActive,
    todayExercises,
    todayMinutes,
    todayGoalMet,
    streakAtRisk,
    last14Days,
  };
}

export function getEfficiencyBand(score: number): EfficiencyBand {
  if (score >= 85) return 'Exemplary';
  if (score >= 70) return 'On Track';
  if (score >= 45) return 'Steady Progress';
  return 'Needs Focus';
}

export function calculateCourseMetrics(
  chapters: MathChapter[],
  logs: StudyLog[],
  dailyExerciseGoal: number,
  referenceDateStr: string = new Date().toISOString().slice(0, 10),
  dailyRecords: DailyProgressRecord[] = [],
): CourseMetrics {
  const totalChapters = chapters.length;
  const completedChapters = chapters.filter(
    (c) => c.totalExercises > 0 && c.completedExercises >= c.totalExercises,
  ).length;
  const inProgressChapters = chapters.filter(
    (c) => c.completedExercises > 0 && c.completedExercises < c.totalExercises,
  ).length;

  const totalExercises = chapters.reduce((sum, c) => sum + Math.max(0, c.totalExercises), 0);
  const completedExercises = chapters.reduce(
    (sum, c) => sum + clamp(c.completedExercises, 0, Math.max(0, c.totalExercises)),
    0,
  );
  const remainingExercises = Math.max(0, totalExercises - completedExercises);

  const syllabusPct =
    totalExercises > 0 ? roundToOneDecimal((completedExercises / totalExercises) * 100) : 0;

  const weightedMasteryNumerator = chapters.reduce((sum, c) => {
    const done = clamp(c.completedExercises, 0, Math.max(0, c.totalExercises));
    return sum + done * clamp(c.masteryRating, 0, 100);
  }, 0);

  const weightedMasteryPct =
    completedExercises > 0
      ? roundToOneDecimal(weightedMasteryNumerator / completedExercises)
      : chapters.length > 0
        ? roundToOneDecimal(
            chapters.reduce((sum, c) => sum + clamp(c.masteryRating, 0, 100), 0) / chapters.length,
          )
        : 0;

  const byDate = buildDailyTotalsMap(logs, dailyRecords);
  let totalStudyMinutes = 0;
  let totalLoggedExercises = 0;
  let activeStudyDays = 0;

  for (const entry of byDate.values()) {
    totalStudyMinutes += entry.minutes;
    totalLoggedExercises += entry.exercises;
    if (entry.checkedIn || entry.exercises > 0 || entry.minutes > 0) {
      activeStudyDays += 1;
    }
  }

  const logsWithExercises = logs.filter((l) => l.exercisesCompleted > 0);
  const avgAccuracyPct =
    logsWithExercises.length > 0
      ? roundToOneDecimal(
          logsWithExercises.reduce((sum, l) => sum + clamp(l.accuracyPct, 0, 100), 0) /
            logsWithExercises.length,
        )
      : weightedMasteryPct;

  const avgExercisesPerActiveDay =
    activeStudyDays > 0 ? roundToOneDecimal(totalLoggedExercises / activeStudyDays) : 0;

  const currentStreakDays = computeStreak(logs, referenceDateStr, dailyRecords);

  // Academic Efficiency Score (0-100):
  // 1. Pace Score (40%): average daily exercises vs daily goal (capped at 100) or syllabus completion fallback
  const safeGoal = Math.max(1, dailyExerciseGoal);
  const paceRatio =
    activeStudyDays > 0
      ? clamp((avgExercisesPerActiveDay / safeGoal) * 100, 0, 100)
      : syllabusPct;
  const paceScore = roundToOneDecimal(paceRatio);

  // 2. Mastery & Accuracy Score (35%): blend of weighted chapter mastery and logged session accuracy
  const masteryScore = roundToOneDecimal(
    totalExercises > 0 ? weightedMasteryPct * 0.55 + avgAccuracyPct * 0.45 : 0,
  );

  // 3. Consistency & Syllabus Momentum (25%): blend of syllabus progress and active study consistency
  const consistencyRatio =
    totalExercises > 0 || activeStudyDays > 0
      ? clamp(
          syllabusPct * 0.5 + Math.min(100, currentStreakDays * 14 + activeStudyDays * 4) * 0.5,
          0,
          100,
        )
      : 0;
  const consistencyScore = roundToOneDecimal(consistencyRatio);

  const hasAnyActivity = totalExercises > 0 || logs.length > 0 || activeStudyDays > 0;
  const academicEfficiencyScore = !hasAnyActivity
    ? 0
    : roundToOneDecimal(paceScore * 0.4 + masteryScore * 0.35 + consistencyScore * 0.25);

  return {
    totalChapters,
    completedChapters,
    inProgressChapters,
    totalExercises,
    completedExercises,
    remainingExercises,
    syllabusPct,
    weightedMasteryPct,
    totalStudyMinutes,
    avgAccuracyPct,
    activeStudyDays,
    currentStreakDays,
    avgExercisesPerActiveDay,
    academicEfficiencyScore,
    efficiencyBand: getEfficiencyBand(academicEfficiencyScore),
    efficiencyBreakdown: {
      paceScore,
      masteryScore,
      consistencyScore,
    },
  };
}

export function buildTrendSeries(
  chapters: MathChapter[],
  logs: StudyLog[],
  daysLimit = 14,
  dailyRecords: DailyProgressRecord[] = [],
): TrendPoint[] {
  const totalExercises = chapters.reduce((sum, c) => sum + Math.max(0, c.totalExercises), 0);
  const currentCompleted = chapters.reduce(
    (sum, c) => sum + clamp(c.completedExercises, 0, Math.max(0, c.totalExercises)),
    0,
  );

  const byDate = new Map<
    string,
    { exercises: number; minutes: number; accuracyWeighted: number; accuracyCount: number }
  >();

  for (const log of logs) {
    const existing = byDate.get(log.date) ?? {
      exercises: 0,
      minutes: 0,
      accuracyWeighted: 0,
      accuracyCount: 0,
    };
    existing.exercises += Math.max(0, log.exercisesCompleted);
    existing.minutes += Math.max(0, log.minutesSpent);
    if (log.exercisesCompleted > 0) {
      existing.accuracyWeighted += clamp(log.accuracyPct, 0, 100) * log.exercisesCompleted;
      existing.accuracyCount += log.exercisesCompleted;
    }
    byDate.set(log.date, existing);
  }

  for (const rec of dailyRecords) {
    const existing = byDate.get(rec.date) ?? {
      exercises: 0,
      minutes: 0,
      accuracyWeighted: 0,
      accuracyCount: 0,
    };
    existing.exercises = Math.max(existing.exercises, Math.max(0, rec.exercisesSolved));
    existing.minutes = Math.max(existing.minutes, Math.max(0, rec.minutesSpent));
    if (rec.checkedIn || existing.exercises > 0 || existing.minutes > 0) {
      byDate.set(rec.date, existing);
    }
  }

  const sortedDates = Array.from(byDate.keys()).sort();
  if (sortedDates.length === 0) {
    return [];
  }

  const totalLogged = sortedDates.reduce((s, d) => s + (byDate.get(d)?.exercises ?? 0), 0);
  // Anchor cumulative exercises so the final point reflects current chapter completion
  const baselineOffset = Math.max(0, currentCompleted - totalLogged);

  let runningCumulative = baselineOffset;
  const allPoints: TrendPoint[] = sortedDates.map((date) => {
    const entry = byDate.get(date)!;
    runningCumulative += entry.exercises;
    const cappedCumulative = totalExercises > 0 ? Math.min(totalExercises, runningCumulative) : runningCumulative;
    const cumulativePct =
      totalExercises > 0 ? roundToOneDecimal((cappedCumulative / totalExercises) * 100) : 0;

    const dt = new Date(`${date}T00:00:00Z`);
    const label = Number.isNaN(dt.getTime())
      ? date
      : dt.toLocaleDateString('en-US', { month: 'short', day: 'numeric', timeZone: 'UTC' });

    return {
      date,
      label,
      exercisesSolved: entry.exercises,
      minutesSpent: entry.minutes,
      accuracyPct:
        entry.accuracyCount > 0 ? roundToOneDecimal(entry.accuracyWeighted / entry.accuracyCount) : null,
      cumulativeExercises: cappedCumulative,
      cumulativePct,
    };
  });

  if (daysLimit > 0 && allPoints.length > daysLimit) {
    return allPoints.slice(allPoints.length - daysLimit);
  }
  return allPoints;
}

export interface ChapterValidationInput {
  title: string;
  topic: string;
  totalExercises: number;
  completedExercises: number;
  masteryRating: number;
  targetDate: string;
  notes: string;
}

export function validateChapterDraft(input: ChapterValidationInput): string | null {
  const title = input.title.trim();
  const topic = input.topic.trim();
  if (title.length === 0 || title.length > 140) {
    return 'Chapter title must be between 1 and 140 characters.';
  }
  if (topic.length === 0 || topic.length > 60) {
    return 'Topic branch must be between 1 and 60 characters.';
  }
  if (!Number.isInteger(input.totalExercises) || input.totalExercises < 1 || input.totalExercises > 10000) {
    return 'Total exercises must be a whole number between 1 and 10,000.';
  }
  if (
    !Number.isInteger(input.completedExercises) ||
    input.completedExercises < 0 ||
    input.completedExercises > input.totalExercises
  ) {
    return 'Completed exercises must be between 0 and total exercises.';
  }
  if (!Number.isInteger(input.masteryRating) || input.masteryRating < 0 || input.masteryRating > 100) {
    return 'Mastery rating must be a whole number between 0 and 100.';
  }
  if (!/^\d{4}-\d{2}-\d{2}$/.test(input.targetDate)) {
    return 'Target date must use YYYY-MM-DD format.';
  }
  if (input.notes.length > 1000) {
    return 'Notes cannot exceed 1,000 characters.';
  }
  return null;
}

export interface StudyLogValidationInput {
  chapterId: string;
  date: string;
  exercisesCompleted: number;
  accuracyPct: number;
  minutesSpent: number;
  notes: string;
}

export function validateStudyLogDraft(input: StudyLogValidationInput): string | null {
  if (!input.chapterId.trim()) {
    return 'Please select a chapter for this study session.';
  }
  if (!/^\d{4}-\d{2}-\d{2}$/.test(input.date)) {
    return 'Study date must use YYYY-MM-DD format.';
  }
  if (!Number.isInteger(input.exercisesCompleted) || input.exercisesCompleted < 0 || input.exercisesCompleted > 1000) {
    return 'Exercises completed must be a whole number between 0 and 1,000.';
  }
  if (!Number.isInteger(input.accuracyPct) || input.accuracyPct < 0 || input.accuracyPct > 100) {
    return 'Accuracy percentage must be between 0 and 100.';
  }
  if (!Number.isInteger(input.minutesSpent) || input.minutesSpent < 1 || input.minutesSpent > 1440) {
    return 'Duration must be between 1 and 1,440 minutes.';
  }
  if (input.notes.length > 500) {
    return 'Session notes cannot exceed 500 characters.';
  }
  return null;
}

export interface DailyProgressValidationInput {
  date: string;
  exercisesSolved: number;
  minutesSpent: number;
  focusTopic: string;
  reflection: string;
}

export function validateDailyProgressDraft(input: DailyProgressValidationInput): string | null {
  if (!/^\d{4}-\d{2}-\d{2}$/.test(input.date)) {
    return 'Progress date must use YYYY-MM-DD format.';
  }
  if (!Number.isInteger(input.exercisesSolved) || input.exercisesSolved < 0 || input.exercisesSolved > 2000) {
    return 'Exercises solved must be a whole number between 0 and 2,000.';
  }
  if (!Number.isInteger(input.minutesSpent) || input.minutesSpent < 0 || input.minutesSpent > 1440) {
    return 'Study minutes must be a whole number between 0 and 1,440.';
  }
  if (input.exercisesSolved === 0 && input.minutesSpent === 0) {
    return 'Enter at least 1 exercise solved or 1 minute studied to record daily progress.';
  }
  if (input.focusTopic.trim().length > 80) {
    return 'Focus topic cannot exceed 80 characters.';
  }
  if (input.reflection.trim().length > 500) {
    return 'Daily reflection cannot exceed 500 characters.';
  }
  return null;
}

export interface FlashcardValidationInput {
  title: string;
  formula: string;
  topic: string;
  notes: string;
}

export function validateFlashcardDraft(input: FlashcardValidationInput): string | null {
  if (!input.title.trim()) {
    return 'Enter a prompt or formula name for the front of the card.';
  }
  if (input.title.trim().length > 140) {
    return 'Prompt or formula name cannot exceed 140 characters.';
  }
  if (!input.formula.trim()) {
    return 'Enter the formula or answer for the back of the card.';
  }
  if (input.formula.trim().length > 1000) {
    return 'Formula text cannot exceed 1,000 characters.';
  }
  if (input.topic.trim().length > 80) {
    return 'Topic cannot exceed 80 characters.';
  }
  if (input.notes.trim().length > 400) {
    return 'Notes cannot exceed 400 characters.';
  }
  return null;
}

export function escapeCsvCell(value: string | number | null | undefined): string {
  const str = value === null || value === undefined ? '' : String(value);
  if (/[",\r\n]/.test(str)) {
    return `"${str.replace(/"/g, '""')}"`;
  }
  return str;
}

export function buildCsvReport(
  profile: CourseProfile,
  chapters: MathChapter[],
  logs: StudyLog[],
  metrics: CourseMetrics,
): string {
  const lines: string[] = [];
  lines.push('SECTION,Course Summary');
  lines.push(['Course Title', escapeCsvCell(profile.courseTitle)].join(','));
  lines.push(['Syllabus Completed (%)', escapeCsvCell(metrics.syllabusPct)].join(','));
  lines.push(['Exercises Completed', `${metrics.completedExercises} / ${metrics.totalExercises}`].join(','));
  lines.push(['Academic Efficiency Score (%)', escapeCsvCell(metrics.academicEfficiencyScore)].join(','));
  lines.push(['Efficiency Band', escapeCsvCell(metrics.efficiencyBand)].join(','));
  lines.push(['Weighted Mastery (%)', escapeCsvCell(metrics.weightedMasteryPct)].join(','));
  lines.push(['Total Study Hours', escapeCsvCell(roundToOneDecimal(metrics.totalStudyMinutes / 60))].join(','));
  lines.push('');

  lines.push('SECTION,Chapters');
  lines.push(
    ['Order', 'Chapter Title', 'Topic', 'Completed Exercises', 'Total Exercises', 'Completion (%)', 'Mastery (%)', 'Status', 'Target Date', 'Notes']
      .map(escapeCsvCell)
      .join(','),
  );

  for (const ch of [...chapters].sort((a, b) => a.order - b.order)) {
    const pct = ch.totalExercises > 0 ? roundToOneDecimal((ch.completedExercises / ch.totalExercises) * 100) : 0;
    lines.push(
      [
        ch.order + 1,
        ch.title,
        ch.topic,
        ch.completedExercises,
        ch.totalExercises,
        pct,
        ch.masteryRating,
        ch.status,
        ch.targetDate,
        ch.notes,
      ]
        .map(escapeCsvCell)
        .join(','),
    );
  }

  lines.push('');
  lines.push('SECTION,Study Logs');
  lines.push(['Date', 'Chapter', 'Exercises Solved', 'Accuracy (%)', 'Minutes Spent', 'Notes'].map(escapeCsvCell).join(','));

  for (const log of [...logs].sort((a, b) => b.date.localeCompare(a.date))) {
    lines.push(
      [log.date, log.chapterTitle, log.exercisesCompleted, log.accuracyPct, log.minutesSpent, log.notes]
        .map(escapeCsvCell)
        .join(','),
    );
  }

  return lines.join('\r\n');
}
