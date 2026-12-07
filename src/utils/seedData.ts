import type { CourseProfile, MathChapter, StudyLog } from '../types/math';

export const DEFAULT_PROFILE: CourseProfile = {
  courseTitle: 'My Mathematics Course',
  dailyQuestionGoal: 5,
  targetCompletionDate: '2026-12-31',
  theme: 'light',
};

export const INITIAL_CHAPTERS: MathChapter[] = [];

export function createInitialStudyLogs(): StudyLog[] {
  return [];
}
