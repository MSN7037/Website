import type {
  ChapterAggregatedStats,
  ChapterStatus,
  CourseMetrics,
  CourseProfile,
  DailyProgressRecord,
  DailyQuote,
  EfficiencyBand,
  ExerciseStats,
  MathChapter,
  MathExercise,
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
    context: 'On active question practice',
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

export function deriveChapterStatus(completedQuestions: number, totalQuestions: number): ChapterStatus {
  if (totalQuestions <= 0 || completedQuestions <= 0) return 'not_started';
  if (completedQuestions >= totalQuestions) return 'completed';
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
    questions: number;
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
      questions: number;
      minutes: number;
      checkedIn: boolean;
      focusTopic: string;
      reflection: string;
      goalTarget: number | null;
    }
  >();

  for (const log of logs) {
    const existing = byDate.get(log.date) ?? {
      questions: 0,
      minutes: 0,
      checkedIn: false,
      focusTopic: '',
      reflection: '',
      goalTarget: null,
    };
    existing.questions += Math.max(0, log.questionsCompleted);
    existing.minutes += Math.max(0, log.minutesSpent);
    if (log.questionsCompleted > 0 || log.minutesSpent > 0) {
      existing.checkedIn = true;
    }
    if (!existing.focusTopic && (log.exerciseTitle || log.chapterTitle)) {
      existing.focusTopic = log.exerciseTitle || log.chapterTitle;
    }
    byDate.set(log.date, existing);
  }

  for (const rec of dailyRecords) {
    const existing = byDate.get(rec.date) ?? {
      questions: 0,
      minutes: 0,
      checkedIn: false,
      focusTopic: '',
      reflection: '',
      goalTarget: null,
    };
    const questions = Math.max(existing.questions, Math.max(0, rec.questionsSolved));
    const minutes = Math.max(existing.minutes, Math.max(0, rec.minutesSpent));
    byDate.set(rec.date, {
      questions,
      minutes,
      checkedIn: existing.checkedIn || rec.checkedIn || questions > 0 || minutes > 0,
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
    if (entry.checkedIn || entry.questions > 0 || entry.minutes > 0) {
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
    if (entry.checkedIn || entry.questions > 0 || entry.minutes > 0) {
      activeDates.add(date);
    }
  }

  const currentStreakDays = computeStreak(logs, referenceDateStr, dailyRecords);
  const longestStreakDays = Math.max(currentStreakDays, computeLongestStreak(activeDates));
  const totalActiveDays = activeDates.size;

  const todayEntry = byDate.get(referenceDateStr);
  const todayQuestions = todayEntry?.questions ?? 0;
  const todayMinutes = todayEntry?.minutes ?? 0;
  const todayActive = activeDates.has(referenceDateStr);
  const todayGoalMet = todayQuestions >= safeGoal;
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
      const questionsSolved = entry?.questions ?? 0;
      const minutesSpent = entry?.minutes ?? 0;
      const active = activeDates.has(iso);
      const targetForDay = entry?.goalTarget ?? safeGoal;
      last14Days.push({
        date: iso,
        shortDay: weekdayNames[dt.getUTCDay()],
        dayNum: String(dt.getUTCDate()),
        questionsSolved,
        minutesSpent,
        goalMet: questionsSolved >= targetForDay,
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
    todayQuestions,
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

function collectQuestionUnits(
  chapters: MathChapter[],
  exercises: MathExercise[],
): Array<{ totalQuestions: number; completedQuestions: number; masteryRating: number }> {
  const linkedChapterIds = new Set(
    exercises.map((ex) => ex.chapterId).filter((id): id is string => Boolean(id)),
  );
  const unlinkedChapters = chapters.filter((ch) => !linkedChapterIds.has(ch.id));
  return [
    ...exercises.map((ex) => ({
      totalQuestions: ex.totalQuestions,
      completedQuestions: ex.completedQuestions,
      masteryRating: ex.masteryRating,
    })),
    ...unlinkedChapters.map((ch) => ({
      totalQuestions: ch.totalQuestions,
      completedQuestions: ch.completedQuestions,
      masteryRating: ch.masteryRating,
    })),
  ];
}

export function computeExerciseStats(
  exercise: MathExercise,
  logs: StudyLog[],
): ExerciseStats {
  const totalQuestions = Math.max(0, exercise.totalQuestions);
  const completedQuestions = clamp(exercise.completedQuestions, 0, totalQuestions);
  const remainingQuestions = Math.max(0, totalQuestions - completedQuestions);
  const completionPct =
    totalQuestions > 0 ? roundToOneDecimal((completedQuestions / totalQuestions) * 100) : 0;

  const matchingLogs = logs.filter((l) => l.exerciseId === exercise.id);
  const sessionsCount = matchingLogs.length;
  const loggedQuestions = matchingLogs.reduce((sum, l) => sum + Math.max(0, l.questionsCompleted), 0);
  const totalMinutes = matchingLogs.reduce((sum, l) => sum + Math.max(0, l.minutesSpent), 0);
  const logsWithQs = matchingLogs.filter((l) => l.questionsCompleted > 0);
  const avgAccuracyPct =
    logsWithQs.length > 0
      ? roundToOneDecimal(
          logsWithQs.reduce((sum, l) => sum + clamp(l.accuracyPct, 0, 100), 0) / logsWithQs.length,
        )
      : exercise.masteryRating;

  return {
    totalQuestions,
    completedQuestions,
    remainingQuestions,
    completionPct,
    sessionsCount,
    loggedQuestions,
    totalMinutes,
    avgAccuracyPct,
  };
}

export function getChapterAggregatedStats(
  chapter: MathChapter,
  exercises: MathExercise[],
): ChapterAggregatedStats {
  const linkedExercises = exercises
    .filter((ex) => ex.chapterId === chapter.id)
    .sort((a, b) => a.order - b.order);

  if (linkedExercises.length > 0) {
    const totalExercises = linkedExercises.length;
    const completedExercises = linkedExercises.filter(
      (ex) => ex.totalQuestions > 0 && ex.completedQuestions >= ex.totalQuestions,
    ).length;
    const totalQuestions = linkedExercises.reduce(
      (sum, ex) => sum + Math.max(0, ex.totalQuestions),
      0,
    );
    const completedQuestions = linkedExercises.reduce(
      (sum, ex) => sum + clamp(ex.completedQuestions, 0, Math.max(0, ex.totalQuestions)),
      0,
    );
    const completionPct =
      totalQuestions > 0 ? roundToOneDecimal((completedQuestions / totalQuestions) * 100) : 0;

    const weightedMasterySum = linkedExercises.reduce((sum, ex) => {
      const done = clamp(ex.completedQuestions, 0, Math.max(0, ex.totalQuestions));
      return sum + done * clamp(ex.masteryRating, 0, 100);
    }, 0);

    const masteryRating =
      completedQuestions > 0
        ? Math.round(weightedMasterySum / completedQuestions)
        : Math.round(
            linkedExercises.reduce((sum, ex) => sum + clamp(ex.masteryRating, 0, 100), 0) /
              linkedExercises.length,
          );

    return {
      linkedExercises,
      totalExercises,
      completedExercises,
      totalQuestions,
      completedQuestions,
      completionPct,
      masteryRating,
      status: deriveChapterStatus(completedQuestions, totalQuestions),
    };
  }

  const totalQuestions = Math.max(0, chapter.totalQuestions);
  const completedQuestions = clamp(chapter.completedQuestions, 0, totalQuestions);
  const completionPct =
    totalQuestions > 0 ? roundToOneDecimal((completedQuestions / totalQuestions) * 100) : 0;

  return {
    linkedExercises: [],
    totalExercises: 0,
    completedExercises: 0,
    totalQuestions,
    completedQuestions,
    completionPct,
    masteryRating: clamp(chapter.masteryRating, 0, 100),
    status: deriveChapterStatus(completedQuestions, totalQuestions),
  };
}

export function calculateCourseMetrics(
  chapters: MathChapter[],
  logs: StudyLog[],
  dailyQuestionGoal: number,
  referenceDateStr: string = new Date().toISOString().slice(0, 10),
  dailyRecords: DailyProgressRecord[] = [],
  exercises: MathExercise[] = [],
): CourseMetrics {
  const totalChapters = chapters.length;
  const chapterStats = chapters.map((c) => getChapterAggregatedStats(c, exercises));
  const completedChapters = chapterStats.filter((s) => s.status === 'completed').length;
  const inProgressChapters = chapterStats.filter((s) => s.status === 'in_progress').length;

  const totalExercises = exercises.length;
  const completedExercises = exercises.filter(
    (e) => e.totalQuestions > 0 && e.completedQuestions >= e.totalQuestions,
  ).length;
  const inProgressExercises = exercises.filter(
    (e) => e.completedQuestions > 0 && e.completedQuestions < e.totalQuestions,
  ).length;

  const units = collectQuestionUnits(chapters, exercises);

  const totalQuestions = units.reduce((sum, u) => sum + Math.max(0, u.totalQuestions), 0);
  const completedQuestions = units.reduce(
    (sum, u) => sum + clamp(u.completedQuestions, 0, Math.max(0, u.totalQuestions)),
    0,
  );
  const remainingQuestions = Math.max(0, totalQuestions - completedQuestions);

  const syllabusPct =
    totalQuestions > 0 ? roundToOneDecimal((completedQuestions / totalQuestions) * 100) : 0;

  const weightedMasteryNumerator = units.reduce((sum, u) => {
    const done = clamp(u.completedQuestions, 0, Math.max(0, u.totalQuestions));
    return sum + done * clamp(u.masteryRating, 0, 100);
  }, 0);

  const weightedMasteryPct =
    completedQuestions > 0
      ? roundToOneDecimal(weightedMasteryNumerator / completedQuestions)
      : units.length > 0
        ? roundToOneDecimal(
            units.reduce((sum, u) => sum + clamp(u.masteryRating, 0, 100), 0) / units.length,
          )
        : 0;

  const byDate = buildDailyTotalsMap(logs, dailyRecords);
  let totalStudyMinutes = 0;
  let totalLoggedQuestions = 0;
  let activeStudyDays = 0;

  for (const entry of byDate.values()) {
    totalStudyMinutes += entry.minutes;
    totalLoggedQuestions += entry.questions;
    if (entry.checkedIn || entry.questions > 0 || entry.minutes > 0) {
      activeStudyDays += 1;
    }
  }

  const logsWithQuestions = logs.filter((l) => l.questionsCompleted > 0);
  const avgAccuracyPct =
    logsWithQuestions.length > 0
      ? roundToOneDecimal(
          logsWithQuestions.reduce((sum, l) => sum + clamp(l.accuracyPct, 0, 100), 0) /
            logsWithQuestions.length,
        )
      : weightedMasteryPct;

  const avgQuestionsPerActiveDay =
    activeStudyDays > 0 ? roundToOneDecimal(totalLoggedQuestions / activeStudyDays) : 0;

  const currentStreakDays = computeStreak(logs, referenceDateStr, dailyRecords);

  // Academic Efficiency Score (0-100):
  // 1. Pace Score (40%): average daily questions vs daily goal (capped at 100) or syllabus completion fallback
  const safeGoal = Math.max(1, dailyQuestionGoal);
  const paceRatio =
    activeStudyDays > 0
      ? clamp((avgQuestionsPerActiveDay / safeGoal) * 100, 0, 100)
      : syllabusPct;
  const paceScore = roundToOneDecimal(paceRatio);

  // 2. Mastery & Accuracy Score (35%): blend of weighted chapter/exercise mastery and logged session accuracy
  const masteryScore = roundToOneDecimal(
    totalQuestions > 0 ? weightedMasteryPct * 0.55 + avgAccuracyPct * 0.45 : 0,
  );

  // 3. Consistency & Syllabus Momentum (25%): blend of syllabus progress and active study consistency
  const consistencyRatio =
    totalQuestions > 0 || activeStudyDays > 0
      ? clamp(
          syllabusPct * 0.5 + Math.min(100, currentStreakDays * 14 + activeStudyDays * 4) * 0.5,
          0,
          100,
        )
      : 0;
  const consistencyScore = roundToOneDecimal(consistencyRatio);

  const hasAnyActivity = totalQuestions > 0 || logs.length > 0 || activeStudyDays > 0;
  const academicEfficiencyScore = !hasAnyActivity
    ? 0
    : roundToOneDecimal(paceScore * 0.4 + masteryScore * 0.35 + consistencyScore * 0.25);

  return {
    totalChapters,
    completedChapters,
    inProgressChapters,
    totalExercises,
    completedExercises,
    inProgressExercises,
    totalQuestions,
    completedQuestions,
    remainingQuestions,
    syllabusPct,
    weightedMasteryPct,
    totalStudyMinutes,
    avgAccuracyPct,
    activeStudyDays,
    currentStreakDays,
    avgQuestionsPerActiveDay,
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
  exercises: MathExercise[] = [],
): TrendPoint[] {
  const units = collectQuestionUnits(chapters, exercises);
  const totalQuestions = units.reduce((sum, u) => sum + Math.max(0, u.totalQuestions), 0);
  const currentCompleted = units.reduce(
    (sum, u) => sum + clamp(u.completedQuestions, 0, Math.max(0, u.totalQuestions)),
    0,
  );

  const byDate = new Map<
    string,
    { questions: number; minutes: number; accuracyWeighted: number; accuracyCount: number }
  >();

  for (const log of logs) {
    const existing = byDate.get(log.date) ?? {
      questions: 0,
      minutes: 0,
      accuracyWeighted: 0,
      accuracyCount: 0,
    };
    existing.questions += Math.max(0, log.questionsCompleted);
    existing.minutes += Math.max(0, log.minutesSpent);
    if (log.questionsCompleted > 0) {
      existing.accuracyWeighted += clamp(log.accuracyPct, 0, 100) * log.questionsCompleted;
      existing.accuracyCount += log.questionsCompleted;
    }
    byDate.set(log.date, existing);
  }

  for (const rec of dailyRecords) {
    const existing = byDate.get(rec.date) ?? {
      questions: 0,
      minutes: 0,
      accuracyWeighted: 0,
      accuracyCount: 0,
    };
    existing.questions = Math.max(existing.questions, Math.max(0, rec.questionsSolved));
    existing.minutes = Math.max(existing.minutes, Math.max(0, rec.minutesSpent));
    if (rec.checkedIn || existing.questions > 0 || existing.minutes > 0) {
      byDate.set(rec.date, existing);
    }
  }

  const sortedDates = Array.from(byDate.keys()).sort();
  if (sortedDates.length === 0) {
    return [];
  }

  const totalLogged = sortedDates.reduce((s, d) => s + (byDate.get(d)?.questions ?? 0), 0);
  // Anchor cumulative questions so the final point reflects current completion
  const baselineOffset = Math.max(0, currentCompleted - totalLogged);

  let runningCumulative = baselineOffset;
  const allPoints: TrendPoint[] = sortedDates.map((date) => {
    const entry = byDate.get(date)!;
    runningCumulative += entry.questions;
    const cappedCumulative = totalQuestions > 0 ? Math.min(totalQuestions, runningCumulative) : runningCumulative;
    const cumulativePct =
      totalQuestions > 0 ? roundToOneDecimal((cappedCumulative / totalQuestions) * 100) : 0;

    const dt = new Date(`${date}T00:00:00Z`);
    const label = Number.isNaN(dt.getTime())
      ? date
      : dt.toLocaleDateString('en-US', { month: 'short', day: 'numeric', timeZone: 'UTC' });

    return {
      date,
      label,
      questionsSolved: entry.questions,
      minutesSpent: entry.minutes,
      accuracyPct:
        entry.accuracyCount > 0 ? roundToOneDecimal(entry.accuracyWeighted / entry.accuracyCount) : null,
      cumulativeQuestions: cappedCumulative,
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
  totalQuestions: number;
  completedQuestions: number;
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
  if (!Number.isInteger(input.totalQuestions) || input.totalQuestions < 1 || input.totalQuestions > 10000) {
    return 'Total questions must be a whole number between 1 and 10,000.';
  }
  if (
    !Number.isInteger(input.completedQuestions) ||
    input.completedQuestions < 0 ||
    input.completedQuestions > input.totalQuestions
  ) {
    return 'Completed questions must be between 0 and total questions.';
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

export function validateExerciseDraft(input: ChapterValidationInput): string | null {
  const title = input.title.trim();
  const topic = input.topic.trim();
  if (title.length === 0 || title.length > 140) {
    return 'Exercise title must be between 1 and 140 characters.';
  }
  if (topic.length === 0 || topic.length > 60) {
    return 'Topic branch must be between 1 and 60 characters.';
  }
  if (!Number.isInteger(input.totalQuestions) || input.totalQuestions < 1 || input.totalQuestions > 10000) {
    return 'Total questions must be a whole number between 1 and 10,000.';
  }
  if (
    !Number.isInteger(input.completedQuestions) ||
    input.completedQuestions < 0 ||
    input.completedQuestions > input.totalQuestions
  ) {
    return 'Completed questions must be between 0 and total questions.';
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
  exerciseId?: string;
  date: string;
  questionsCompleted: number;
  accuracyPct: number;
  minutesSpent: number;
  notes: string;
}

export function validateStudyLogDraft(input: StudyLogValidationInput): string | null {
  if (!input.chapterId.trim() && !input.exerciseId?.trim()) {
    return 'Please select an exercise or chapter for this study session.';
  }
  if (!/^\d{4}-\d{2}-\d{2}$/.test(input.date)) {
    return 'Study date must use YYYY-MM-DD format.';
  }
  if (!Number.isInteger(input.questionsCompleted) || input.questionsCompleted < 0 || input.questionsCompleted > 1000) {
    return 'Questions completed must be a whole number between 0 and 1,000.';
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
  questionsSolved: number;
  minutesSpent: number;
  focusTopic: string;
  reflection: string;
}

export function validateDailyProgressDraft(input: DailyProgressValidationInput): string | null {
  if (!/^\d{4}-\d{2}-\d{2}$/.test(input.date)) {
    return 'Progress date must use YYYY-MM-DD format.';
  }
  if (!Number.isInteger(input.questionsSolved) || input.questionsSolved < 0 || input.questionsSolved > 2000) {
    return 'Questions solved must be a whole number between 0 and 2,000.';
  }
  if (!Number.isInteger(input.minutesSpent) || input.minutesSpent < 0 || input.minutesSpent > 1440) {
    return 'Study minutes must be a whole number between 0 and 1,440.';
  }
  if (input.questionsSolved === 0 && input.minutesSpent === 0) {
    return 'Enter at least 1 question solved or 1 minute studied to record daily progress.';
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
  exercises: MathExercise[] = [],
): string {
  const lines: string[] = [];
  lines.push('SECTION,Course Summary');
  lines.push(['Course Title', escapeCsvCell(profile.courseTitle)].join(','));
  lines.push(['Syllabus Completed (%)', escapeCsvCell(metrics.syllabusPct)].join(','));
  lines.push(['Exercises Completed', `${metrics.completedExercises} / ${metrics.totalExercises}`].join(','));
  lines.push(['Questions Completed', `${metrics.completedQuestions} / ${metrics.totalQuestions}`].join(','));
  lines.push(['Academic Efficiency Score (%)', escapeCsvCell(metrics.academicEfficiencyScore)].join(','));
  lines.push(['Efficiency Band', escapeCsvCell(metrics.efficiencyBand)].join(','));
  lines.push(['Weighted Mastery (%)', escapeCsvCell(metrics.weightedMasteryPct)].join(','));
  lines.push(['Total Study Hours', escapeCsvCell(roundToOneDecimal(metrics.totalStudyMinutes / 60))].join(','));
  lines.push('');

  if (exercises.length > 0) {
    lines.push('SECTION,Exercises');
    lines.push(
      ['Order', 'Exercise Title', 'Topic', 'Completed Questions', 'Total Questions', 'Completion (%)', 'Mastery (%)', 'Status', 'Target Date', 'Notes']
        .map(escapeCsvCell)
        .join(','),
    );
    for (const ex of [...exercises].sort((a, b) => a.order - b.order)) {
      const pct = ex.totalQuestions > 0 ? roundToOneDecimal((ex.completedQuestions / ex.totalQuestions) * 100) : 0;
      lines.push(
        [
          ex.order + 1,
          ex.title,
          ex.topic,
          ex.completedQuestions,
          ex.totalQuestions,
          pct,
          ex.masteryRating,
          ex.status,
          ex.targetDate,
          ex.notes,
        ]
          .map(escapeCsvCell)
          .join(','),
      );
    }
    lines.push('');
  }

  lines.push('SECTION,Chapters');
  lines.push(
    ['Order', 'Chapter Title', 'Topic', 'Exercises', 'Completed Questions', 'Total Questions', 'Completion (%)', 'Mastery (%)', 'Status', 'Target Date', 'Notes']
      .map(escapeCsvCell)
      .join(','),
  );

  for (const ch of [...chapters].sort((a, b) => a.order - b.order)) {
    const chStats = getChapterAggregatedStats(ch, exercises);
    lines.push(
      [
        ch.order + 1,
        ch.title,
        ch.topic,
        `${chStats.completedExercises} / ${chStats.totalExercises}`,
        chStats.completedQuestions,
        chStats.totalQuestions,
        chStats.completionPct,
        chStats.masteryRating,
        chStats.status,
        ch.targetDate,
        ch.notes,
      ]
        .map(escapeCsvCell)
        .join(','),
    );
  }

  lines.push('');
  lines.push('SECTION,Study Logs');
  lines.push(['Date', 'Exercise / Chapter', 'Questions Solved', 'Accuracy (%)', 'Minutes Spent', 'Notes'].map(escapeCsvCell).join(','));

  for (const log of [...logs].sort((a, b) => b.date.localeCompare(a.date))) {
    lines.push(
      [log.date, log.exerciseTitle || log.chapterTitle, log.questionsCompleted, log.accuracyPct, log.minutesSpent, log.notes]
        .map(escapeCsvCell)
        .join(','),
    );
  }

  return lines.join('\r\n');
}
