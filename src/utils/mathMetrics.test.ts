import test from 'node:test';
import assert from 'node:assert/strict';
import {
  buildCsvReport,
  buildTrendSeries,
  calculateCourseMetrics,
  computeExerciseStats,
  computeStreakSummary,
  deriveChapterStatus,
  escapeCsvCell,
  getChapterAggregatedStats,
  getDailyMathQuote,
  validateChapterDraft,
  validateDailyProgressDraft,
  validateExerciseDraft,
  validateFlashcardDraft,
  validateStudyLogDraft,
} from './mathMetrics';
import type { CourseProfile, DailyProgressRecord, MathChapter, MathExercise, StudyLog } from '../types/math';

const sampleProfile: CourseProfile = {
  courseTitle: 'Linear Algebra, Proofs & Applications',
  dailyQuestionGoal: 10,
  targetCompletionDate: '2026-12-20',
  theme: 'light',
};

const sampleChapters: MathChapter[] = [
  {
    id: 'c1',
    order: 0,
    title: 'Vector Spaces',
    topic: 'Linear Algebra',
    totalQuestions: 20,
    completedQuestions: 20,
    masteryRating: 90,
    status: 'completed',
    targetDate: '2026-11-20',
    notes: 'Mastered basis and dimension.',
  },
  {
    id: 'c2',
    order: 1,
    title: 'Eigenvalues',
    topic: 'Linear Algebra',
    totalQuestions: 30,
    completedQuestions: 15,
    masteryRating: 80,
    status: 'in_progress',
    targetDate: '2026-12-01',
    notes: 'Working on diagonalization.',
  },
];

const sampleLogs: StudyLog[] = [
  {
    id: 'l1',
    chapterId: 'c1',
    chapterTitle: 'Vector Spaces',
    date: '2026-11-26',
    questionsCompleted: 10,
    accuracyPct: 90,
    minutesSpent: 60,
    notes: 'Proofs, part 1',
  },
  {
    id: 'l2',
    chapterId: 'c2',
    chapterTitle: 'Eigenvalues',
    date: '2026-11-27',
    questionsCompleted: 10,
    accuracyPct: 80,
    minutesSpent: 75,
    notes: 'Characteristic equations',
  },
  {
    id: 'l3',
    chapterId: 'c2',
    chapterTitle: 'Eigenvalues',
    date: '2026-11-28',
    questionsCompleted: 5,
    accuracyPct: 85,
    minutesSpent: 45,
    notes: 'Practice set',
  },
];

import { INITIAL_CHAPTERS, INITIAL_EXERCISES, createInitialStudyLogs } from './seedData';

test('default chapters, exercises, and study logs start empty so user controls everything', () => {
  assert.equal(INITIAL_CHAPTERS.length, 0);
  assert.equal(INITIAL_EXERCISES.length, 0);
  assert.equal(createInitialStudyLogs().length, 0);
  const metrics = calculateCourseMetrics(INITIAL_CHAPTERS, createInitialStudyLogs(), 5, '2026-11-28', [], INITIAL_EXERCISES);
  assert.equal(metrics.syllabusPct, 0);
  assert.equal(metrics.totalExercises, 0);
  assert.equal(metrics.academicEfficiencyScore, 0);
});

test('calculateCourseMetrics handles empty state safely without NaN', () => {
  const metrics = calculateCourseMetrics([], [], 10, '2026-11-28');
  assert.equal(metrics.totalChapters, 0);
  assert.equal(metrics.totalQuestions, 0);
  assert.equal(metrics.syllabusPct, 0);
  assert.equal(metrics.academicEfficiencyScore, 0);
  assert.equal(metrics.efficiencyBand, 'Needs Focus');
});

test('calculateCourseMetrics computes exact syllabus %, mastery, streak, and bounded efficiency', () => {
  const metrics = calculateCourseMetrics(sampleChapters, sampleLogs, 10, '2026-11-28');
  assert.equal(metrics.totalChapters, 2);
  assert.equal(metrics.completedChapters, 1);
  assert.equal(metrics.inProgressChapters, 1);
  assert.equal(metrics.totalQuestions, 50);
  assert.equal(metrics.completedQuestions, 35);
  assert.equal(metrics.remainingQuestions, 15);
  assert.equal(metrics.syllabusPct, 70);
  assert.equal(metrics.currentStreakDays, 3);
  assert.ok(metrics.academicEfficiencyScore > 0 && metrics.academicEfficiencyScore <= 100);
});

test('deriveChapterStatus returns correct workflow state', () => {
  assert.equal(deriveChapterStatus(0, 20), 'not_started');
  assert.equal(deriveChapterStatus(10, 20), 'in_progress');
  assert.equal(deriveChapterStatus(20, 20), 'completed');
  assert.equal(deriveChapterStatus(25, 20), 'completed');
});

test('buildTrendSeries sorts chronologically and tracks cumulative syllabus percentage', () => {
  const reversed = [...sampleLogs].reverse();
  const points = buildTrendSeries(sampleChapters, reversed, 14);
  assert.equal(points.length, 3);
  assert.equal(points[0].date, '2026-11-26');
  assert.equal(points[2].date, '2026-11-28');
  assert.equal(points[2].questionsSolved, 5);
  assert.equal(points[2].cumulativeQuestions, 35);
  assert.equal(points[2].cumulativePct, 70);
});

test('getDailyMathQuote is deterministic for a date and cycles with offset', () => {
  const q1 = getDailyMathQuote('2026-11-28', 0);
  const q2 = getDailyMathQuote('2026-11-28', 0);
  const q3 = getDailyMathQuote('2026-11-28', 1);
  assert.deepEqual(q1, q2);
  assert.notEqual(q1.text, q3.text);
});

test('validateChapterDraft rejects invalid counts and empty titles', () => {
  assert.ok(
    validateChapterDraft({
      title: '   ',
      topic: 'Calculus',
      totalQuestions: 10,
      completedQuestions: 0,
      masteryRating: 80,
      targetDate: '2026-12-01',
      notes: '',
    }),
  );
  assert.ok(
    validateChapterDraft({
      title: 'Integrals',
      topic: 'Calculus',
      totalQuestions: 10,
      completedQuestions: 12,
      masteryRating: 80,
      targetDate: '2026-12-01',
      notes: '',
    }),
  );
  assert.equal(
    validateChapterDraft({
      title: 'Integrals',
      topic: 'Calculus',
      totalQuestions: 10,
      completedQuestions: 6,
      masteryRating: 80,
      targetDate: '2026-12-01',
      notes: '',
    }),
    null,
  );
});

test('validateStudyLogDraft validates duration and accuracy bounds', () => {
  assert.ok(
    validateStudyLogDraft({
      chapterId: 'c1',
      date: '2026-11-28',
      questionsCompleted: 5,
      accuracyPct: 120,
      minutesSpent: 45,
      notes: '',
    }),
  );
  assert.equal(
    validateStudyLogDraft({
      chapterId: 'c1',
      date: '2026-11-28',
      questionsCompleted: 5,
      accuracyPct: 90,
      minutesSpent: 45,
      notes: 'Clean run',
    }),
    null,
  );
});

test('escapeCsvCell and buildCsvReport properly quote commas and quotes', () => {
  assert.equal(escapeCsvCell('Proofs, "Part 1"'), '"Proofs, ""Part 1"""');
  const metrics = calculateCourseMetrics(sampleChapters, sampleLogs, 10, '2026-11-28');
  const csv = buildCsvReport(sampleProfile, sampleChapters, sampleLogs, metrics);
  assert.ok(csv.includes('"Linear Algebra, Proofs & Applications"'));
  assert.ok(csv.includes('SECTION,Chapters'));
  assert.ok(csv.includes('SECTION,Study Logs'));
});

test('computeStreakSummary calculates current, longest, at-risk, and 14-day grid from daily progress records', () => {
  const records: DailyProgressRecord[] = [
    {
      date: '2026-11-20',
      questionsSolved: 6,
      minutesSpent: 40,
      goalTarget: 5,
      goalMet: true,
      checkedIn: true,
      focusTopic: 'Limits',
      reflection: 'Solid start',
    },
    {
      date: '2026-11-21',
      questionsSolved: 8,
      minutesSpent: 50,
      goalTarget: 5,
      goalMet: true,
      checkedIn: true,
      focusTopic: 'Derivatives',
      reflection: 'Chain rule',
    },
    {
      date: '2026-11-22',
      questionsSolved: 5,
      minutesSpent: 30,
      goalTarget: 5,
      goalMet: true,
      checkedIn: true,
      focusTopic: 'Derivatives',
      reflection: 'Practice',
    },
    {
      date: '2026-11-23',
      questionsSolved: 7,
      minutesSpent: 45,
      goalTarget: 5,
      goalMet: true,
      checkedIn: true,
      focusTopic: 'Integrals',
      reflection: 'Substitution',
    },
    {
      date: '2026-11-27',
      questionsSolved: 4,
      minutesSpent: 25,
      goalTarget: 5,
      goalMet: false,
      checkedIn: true,
      focusTopic: 'Series',
      reflection: 'Warmup',
    },
  ];

  const summary = computeStreakSummary([], records, 5, '2026-11-28');
  assert.equal(summary.currentStreakDays, 1);
  assert.equal(summary.longestStreakDays, 4);
  assert.equal(summary.totalActiveDays, 5);
  assert.equal(summary.todayActive, false);
  assert.equal(summary.streakAtRisk, true);
  assert.equal(summary.last14Days.length, 14);
  assert.equal(summary.last14Days[13].date, '2026-11-28');
  assert.equal(summary.last14Days[13].isToday, true);

  const metrics = calculateCourseMetrics([], [], 5, '2026-11-28', records);
  assert.equal(metrics.currentStreakDays, 1);
  assert.equal(metrics.activeStudyDays, 5);
  assert.ok(metrics.academicEfficiencyScore > 0);
});

test('validateDailyProgressDraft enforces bounds and requires activity', () => {
  assert.ok(
    validateDailyProgressDraft({
      date: '2026-11-28',
      questionsSolved: 0,
      minutesSpent: 0,
      focusTopic: 'Algebra',
      reflection: '',
    }),
  );
  assert.equal(
    validateDailyProgressDraft({
      date: '2026-11-28',
      questionsSolved: 6,
      minutesSpent: 35,
      focusTopic: 'Linear Algebra',
      reflection: 'Solved matrix rank problems',
    }),
    null,
  );
});

test('validateFlashcardDraft requires non-empty front prompt and back formula', () => {
  assert.ok(
    validateFlashcardDraft({
      title: '   ',
      formula: 'a + b = c',
      topic: '',
      notes: '',
    }),
  );
  assert.ok(
    validateFlashcardDraft({
      title: 'Formula title',
      formula: '   ',
      topic: '',
      notes: '',
    }),
  );
  assert.equal(
    validateFlashcardDraft({
      title: 'User prompt',
      formula: 'x = y',
      topic: 'Topic',
      notes: 'Note',
    }),
    null,
  );
});

test('validateExerciseDraft enforces bounds and accepts valid exercise definitions', () => {
  assert.ok(
    validateExerciseDraft({
      title: '   ',
      topic: 'Calculus',
      totalQuestions: 15,
      completedQuestions: 0,
      masteryRating: 80,
      targetDate: '2026-12-01',
      notes: '',
    }),
  );
  assert.ok(
    validateExerciseDraft({
      title: 'Exercise 1.1',
      topic: 'Calculus',
      totalQuestions: 15,
      completedQuestions: 20,
      masteryRating: 80,
      targetDate: '2026-12-01',
      notes: '',
    }),
  );
  assert.equal(
    validateExerciseDraft({
      title: 'Exercise 1.1',
      topic: 'Calculus',
      totalQuestions: 15,
      completedQuestions: 5,
      masteryRating: 85,
      targetDate: '2026-12-01',
      notes: 'Limits drill',
    }),
    null,
  );
});

test('computeExerciseStats and calculateCourseMetrics track per-exercise stats without double counting linked chapters', () => {
  const exercises: MathExercise[] = [
    {
      id: 'ex1',
      order: 0,
      title: 'Exercise 1.1',
      topic: 'Linear Algebra',
      chapterId: 'c1',
      totalQuestions: 20,
      completedQuestions: 10,
      masteryRating: 88,
      status: 'in_progress',
      targetDate: '2026-12-10',
      notes: '',
    },
    {
      id: 'ex2',
      order: 1,
      title: 'Exercise 2.1',
      topic: 'Linear Algebra',
      totalQuestions: 10,
      completedQuestions: 10,
      masteryRating: 95,
      status: 'completed',
      targetDate: '2026-12-12',
      notes: '',
    },
  ];

  const exLogs: StudyLog[] = [
    {
      id: 'el1',
      chapterId: 'c1',
      chapterTitle: 'Vector Spaces',
      exerciseId: 'ex1',
      exerciseTitle: 'Exercise 1.1',
      date: '2026-11-27',
      questionsCompleted: 6,
      accuracyPct: 84,
      minutesSpent: 35,
      notes: 'First pass',
    },
    {
      id: 'el2',
      chapterId: 'c1',
      chapterTitle: 'Vector Spaces',
      exerciseId: 'ex1',
      exerciseTitle: 'Exercise 1.1',
      date: '2026-11-28',
      questionsCompleted: 4,
      accuracyPct: 92,
      minutesSpent: 25,
      notes: 'Completed review',
    },
  ];

  const exStats = computeExerciseStats(exercises[0], exLogs);
  assert.equal(exStats.completedQuestions, 10);
  assert.equal(exStats.remainingQuestions, 10);
  assert.equal(exStats.completionPct, 50);
  assert.equal(exStats.sessionsCount, 2);
  assert.equal(exStats.loggedQuestions, 10);
  assert.equal(exStats.totalMinutes, 60);
  assert.equal(exStats.avgAccuracyPct, 88);

  // c1 is linked to ex1, while c2 is unlinked -> total questions = ex1(20) + ex2(10) + c2(30) = 60
  const metrics = calculateCourseMetrics(sampleChapters, exLogs, 5, '2026-11-28', [], exercises);
  assert.equal(metrics.totalExercises, 2);
  assert.equal(metrics.completedExercises, 1);
  assert.equal(metrics.inProgressExercises, 1);
  assert.equal(metrics.totalQuestions, 60);
  assert.equal(metrics.completedQuestions, 35);
  assert.equal(metrics.syllabusPct, 58.3);

  const trend = buildTrendSeries([], exLogs, 14, [], exercises);
  assert.equal(trend.length, 2);
  assert.equal(trend[0].questionsSolved, 6);
  assert.equal(trend[1].questionsSolved, 4);
  assert.equal(trend[1].cumulativeQuestions, 20);
  assert.equal(trend[1].cumulativePct, 66.7);
});

test('getChapterAggregatedStats synchronizes chapter exercises count, qs, mastery, and status with linked exercises', () => {
  const ch: MathChapter = {
    id: 'ch_sync',
    order: 0,
    title: 'Chapter 1: Limits',
    topic: 'Calculus',
    totalQuestions: 0,
    completedQuestions: 0,
    masteryRating: 0,
    status: 'not_started',
    targetDate: '2026-12-20',
    notes: '',
  };

  const linkedExercises: MathExercise[] = [
    {
      id: 'ex_a',
      order: 0,
      title: 'Exercise 1.1',
      topic: 'Calculus',
      chapterId: 'ch_sync',
      totalQuestions: 10,
      completedQuestions: 10,
      masteryRating: 90,
      status: 'completed',
      targetDate: '2026-12-10',
      notes: '',
    },
    {
      id: 'ex_b',
      order: 1,
      title: 'Exercise 1.2',
      topic: 'Calculus',
      chapterId: 'ch_sync',
      totalQuestions: 30,
      completedQuestions: 10,
      masteryRating: 70,
      status: 'in_progress',
      targetDate: '2026-12-12',
      notes: '',
    },
  ];

  const stats = getChapterAggregatedStats(ch, linkedExercises);
  assert.equal(stats.totalExercises, 2);
  assert.equal(stats.completedExercises, 1);
  assert.equal(stats.totalQuestions, 40);
  assert.equal(stats.completedQuestions, 20);
  assert.equal(stats.completionPct, 50);
  assert.equal(stats.masteryRating, 80);
  assert.equal(stats.status, 'in_progress');
});
