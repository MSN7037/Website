export type ChapterStatus = 'not_started' | 'in_progress' | 'completed';

export interface CourseProfile {
  courseTitle: string;
  dailyQuestionGoal: number;
  targetCompletionDate: string; // YYYY-MM-DD
  theme: 'light' | 'dark';
}

export interface MathChapter {
  id: string;
  order: number;
  title: string;
  topic: string;
  totalQuestions: number;
  completedQuestions: number;
  masteryRating: number; // 0-100
  status: ChapterStatus;
  targetDate: string; // YYYY-MM-DD
  notes: string;
}

export interface MathExercise {
  id: string;
  order: number;
  title: string;
  topic: string;
  chapterId?: string;
  totalQuestions: number;
  completedQuestions: number;
  masteryRating: number; // 0-100
  status: ChapterStatus;
  targetDate: string; // YYYY-MM-DD
  notes: string;
}

export interface ExerciseStats {
  totalQuestions: number;
  completedQuestions: number;
  remainingQuestions: number;
  completionPct: number;
  sessionsCount: number;
  loggedQuestions: number;
  totalMinutes: number;
  avgAccuracyPct: number;
}

export interface ChapterAggregatedStats {
  linkedExercises: MathExercise[];
  totalExercises: number;
  completedExercises: number;
  totalQuestions: number;
  completedQuestions: number;
  completionPct: number;
  masteryRating: number;
  status: ChapterStatus;
}

export interface StudyLog {
  id: string;
  chapterId: string;
  chapterTitle: string;
  exerciseId?: string;
  exerciseTitle?: string;
  date: string; // YYYY-MM-DD
  questionsCompleted: number;
  accuracyPct: number; // 0-100
  minutesSpent: number;
  notes: string;
}

export interface DailyProgressRecord {
  date: string; // YYYY-MM-DD
  questionsSolved: number;
  minutesSpent: number;
  goalTarget: number;
  goalMet: boolean;
  checkedIn: boolean;
  focusTopic: string;
  reflection: string;
  updatedAt?: string;
}

export interface StreakDayCell {
  date: string;
  shortDay: string;
  dayNum: string;
  questionsSolved: number;
  minutesSpent: number;
  goalMet: boolean;
  active: boolean;
  isToday: boolean;
  checkedIn: boolean;
  focusTopic: string;
  reflection: string;
}

export interface StreakSummary {
  currentStreakDays: number;
  longestStreakDays: number;
  totalActiveDays: number;
  todayActive: boolean;
  todayQuestions: number;
  todayMinutes: number;
  todayGoalMet: boolean;
  streakAtRisk: boolean;
  last14Days: StreakDayCell[];
}

export type FlashcardStatus = 'learning' | 'memorized';

export interface FormulaFlashcard {
  id: string;
  title: string;
  formula: string;
  topic: string;
  notes: string;
  status: FlashcardStatus;
  reviewCount: number;
  createdAt: string;
  updatedAt: string;
}

export interface TrendPoint {
  date: string;
  label: string;
  questionsSolved: number;
  minutesSpent: number;
  accuracyPct: number | null;
  cumulativeQuestions: number;
  cumulativePct: number;
}

export type EfficiencyBand = 'Exemplary' | 'On Track' | 'Steady Progress' | 'Needs Focus';

export interface CourseMetrics {
  totalChapters: number;
  completedChapters: number;
  inProgressChapters: number;
  totalExercises: number;
  completedExercises: number;
  inProgressExercises: number;
  totalQuestions: number;
  completedQuestions: number;
  remainingQuestions: number;
  syllabusPct: number;
  weightedMasteryPct: number;
  totalStudyMinutes: number;
  avgAccuracyPct: number;
  activeStudyDays: number;
  currentStreakDays: number;
  avgQuestionsPerActiveDay: number;
  academicEfficiencyScore: number;
  efficiencyBand: EfficiencyBand;
  efficiencyBreakdown: {
    paceScore: number;
    masteryScore: number;
    consistencyScore: number;
  };
}

export interface DailyQuote {
  text: string;
  author: string;
  context: string;
}

export type ActiveTab = 'overview' | 'syllabus' | 'analytics' | 'flashcards';
