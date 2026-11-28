import React, { useEffect, useState } from 'react';
import { Trash2, X } from 'lucide-react';
import type { CourseProfile } from '../types/math';

interface CourseSettingsModalProps {
  open: boolean;
  profile: CourseProfile;
  hasData: boolean;
  onSave: (updated: CourseProfile) => void;
  onRequestClearAll: () => void;
  onClose: () => void;
}

export const CourseSettingsModal: React.FC<CourseSettingsModalProps> = ({
  open,
  profile,
  hasData,
  onSave,
  onRequestClearAll,
  onClose,
}) => {
  const [courseTitle, setCourseTitle] = useState(profile.courseTitle);
  const [dailyGoal, setDailyGoal] = useState(String(profile.dailyExerciseGoal));
  const [targetDate, setTargetDate] = useState(profile.targetCompletionDate);
  const [error, setError] = useState<string | null>(null);

  useEffect(() => {
    if (!open) return;
    setCourseTitle(profile.courseTitle);
    setDailyGoal(String(profile.dailyExerciseGoal));
    setTargetDate(profile.targetCompletionDate);
    setError(null);
  }, [open, profile]);

  if (!open) return null;

  const handleSubmit = (e: React.FormEvent) => {
    e.preventDefault();
    const trimmed = courseTitle.trim();
    const parsedGoal = Number.parseInt(dailyGoal, 10);
    if (!trimmed || trimmed.length > 120) {
      setError('Course title must be between 1 and 120 characters.');
      return;
    }
    if (!Number.isInteger(parsedGoal) || parsedGoal < 1 || parsedGoal > 500) {
      setError('Daily exercise goal must be a whole number between 1 and 500.');
      return;
    }
    if (!/^\d{4}-\d{2}-\d{2}$/.test(targetDate)) {
      setError('Target date must use YYYY-MM-DD format.');
      return;
    }

    onSave({
      ...profile,
      courseTitle: trimmed,
      dailyExerciseGoal: parsedGoal,
      targetCompletionDate: targetDate,
    });
    onClose();
  };

  return (
    <div
      className="pro-modal-backdrop fixed inset-0 z-50 flex items-center justify-center bg-slate-950/50 backdrop-blur-[2px] p-4"
      role="dialog"
      aria-modal="true"
      aria-labelledby="course-settings-title"
    >
      <div className="pro-modal-dialog max-w-md w-full bg-white dark:bg-[#101726] border border-slate-200 dark:border-slate-800 rounded-xl p-6 shadow-xl">
        <div className="flex items-center justify-between mb-5">
          <h3
            id="course-settings-title"
            className="text-lg font-semibold text-slate-900 dark:text-slate-100"
          >
            Course Settings
          </h3>
          <button
            type="button"
            onClick={onClose}
            aria-label="Close course settings"
            className="p-1.5 rounded-lg text-slate-500 hover:bg-slate-100 dark:hover:bg-slate-800"
          >
            <X className="w-4 h-4" />
          </button>
        </div>

        <form onSubmit={handleSubmit} className="space-y-4">
          {error && (
            <div
              role="alert"
              className="p-3 text-xs font-medium text-rose-700 dark:text-rose-300 bg-rose-50 dark:bg-rose-950/50 border border-rose-200 dark:border-rose-900 rounded-lg"
            >
              {error}
            </div>
          )}

          <div>
            <label
              htmlFor="settings-course-title"
              className="block text-xs font-medium text-slate-700 dark:text-slate-300 mb-1"
            >
              Course Title
            </label>
            <input
              id="settings-course-title"
              type="text"
              value={courseTitle}
              onChange={(e) => setCourseTitle(e.target.value)}
              placeholder="e.g., Calculus & Linear Algebra"
              className="w-full px-3 py-2 text-sm bg-white dark:bg-slate-900 border border-slate-300 dark:border-slate-700 rounded-lg text-slate-900 dark:text-slate-100 focus:outline-none focus:ring-2 focus:ring-indigo-500"
            />
          </div>

          <div className="grid grid-cols-2 gap-3">
            <div>
              <label
                htmlFor="settings-daily-goal"
                className="block text-xs font-medium text-slate-700 dark:text-slate-300 mb-1"
              >
                Daily Exercise Goal
              </label>
              <input
                id="settings-daily-goal"
                type="number"
                min={1}
                max={500}
                value={dailyGoal}
                onChange={(e) => setDailyGoal(e.target.value)}
                className="w-full px-3 py-2 text-sm font-mono bg-white dark:bg-slate-900 border border-slate-300 dark:border-slate-700 rounded-lg text-slate-900 dark:text-slate-100 focus:outline-none focus:ring-2 focus:ring-indigo-500"
              />
            </div>

            <div>
              <label
                htmlFor="settings-target-date"
                className="block text-xs font-medium text-slate-700 dark:text-slate-300 mb-1"
              >
                Target Completion Date
              </label>
              <input
                id="settings-target-date"
                type="date"
                value={targetDate}
                onChange={(e) => setTargetDate(e.target.value)}
                className="w-full px-3 py-2 text-sm font-mono bg-white dark:bg-slate-900 border border-slate-300 dark:border-slate-700 rounded-lg text-slate-900 dark:text-slate-100 focus:outline-none focus:ring-2 focus:ring-indigo-500"
              />
            </div>
          </div>

          {hasData && (
            <div className="pt-3 border-t border-slate-100 dark:border-slate-800 flex items-center justify-between">
              <span className="text-xs text-slate-500 dark:text-slate-400">
                Start fresh with an empty syllabus
              </span>
              <button
                type="button"
                onClick={() => {
                  onClose();
                  onRequestClearAll();
                }}
                className="inline-flex items-center gap-1.5 px-3 py-1.5 text-xs font-medium text-rose-600 dark:text-rose-400 border border-rose-200 dark:border-rose-900/70 rounded-lg hover:bg-rose-50 dark:hover:bg-rose-950/40 transition-colors"
              >
                <Trash2 className="w-3.5 h-3.5" aria-hidden="true" />
                Clear All Data
              </button>
            </div>
          )}

          <div className="flex items-center justify-end gap-3 pt-2">
            <button
              type="button"
              onClick={onClose}
              className="px-4 py-2 text-xs font-medium text-slate-700 dark:text-slate-300 border border-slate-200 dark:border-slate-700 rounded-lg hover:bg-slate-50 dark:hover:bg-slate-800 transition-colors"
            >
              Cancel
            </button>
            <button
              type="submit"
              className="pro-btn px-4 py-2 text-xs font-medium text-white bg-indigo-600 hover:bg-indigo-700 rounded-lg shadow-xs"
            >
              Save Settings
            </button>
          </div>
        </form>
      </div>
    </div>
  );
};
