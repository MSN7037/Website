import React, { useState } from 'react';
import { ArrowRight, BarChart3, Cloud, Flame, Moon, Sun } from 'lucide-react';
import type { CourseProfile, DailyQuote } from '../types/math';
import { MathTrackLogo } from './MathTrackLogo';

interface AuthViewProps {
  profile: CourseProfile;
  dailyQuote: DailyQuote;
  isLoggingIn: boolean;
  authNotice: string | null;
  onDismissNotice: () => void;
  onToggleTheme: () => void;
  onGoogleLogin: () => Promise<void>;
  onLocalSignIn: (input: {
    studentName: string;
    courseTitle?: string;
    dailyExerciseGoal?: number;
  }) => void;
}

export const AuthView: React.FC<AuthViewProps> = ({
  profile,
  dailyQuote,
  isLoggingIn,
  authNotice,
  onDismissNotice,
  onToggleTheme,
  onGoogleLogin,
  onLocalSignIn,
}) => {
  const [authMode, setAuthMode] = useState<'signin' | 'register'>('signin');
  const [studentName, setStudentName] = useState('Muhammad Shayan Nawab');
  const [courseTitle, setCourseTitle] = useState(profile.courseTitle);
  const [dailyGoal, setDailyGoal] = useState(String(profile.dailyExerciseGoal));
  const [formError, setFormError] = useState<string | null>(null);

  const handleSubmitLocal = (e: React.FormEvent) => {
    e.preventDefault();
    const trimmedName = studentName.trim();
    if (!trimmedName || trimmedName.length > 80) {
      setFormError('Please enter your name (up to 80 characters) to continue.');
      return;
    }

    if (authMode === 'register') {
      const trimmedCourse = courseTitle.trim();
      const parsedGoal = Number.parseInt(dailyGoal, 10);
      if (!trimmedCourse || trimmedCourse.length > 120) {
        setFormError('Course title must be between 1 and 120 characters.');
        return;
      }
      if (!Number.isInteger(parsedGoal) || parsedGoal < 1 || parsedGoal > 500) {
        setFormError('Daily exercise goal must be between 1 and 500.');
        return;
      }
      setFormError(null);
      onLocalSignIn({
        studentName: trimmedName,
        courseTitle: trimmedCourse,
        dailyExerciseGoal: parsedGoal,
      });
      return;
    }

    setFormError(null);
    onLocalSignIn({ studentName: trimmedName });
  };

  return (
    <div className="min-h-screen flex flex-col bg-[#F8FAFC] dark:bg-[#090D16] text-slate-900 dark:text-slate-100">
      {/* Minimal Top Bar */}
      <header className="h-16 px-4 sm:px-8 border-b border-slate-200/80 dark:border-slate-800/80 bg-white/90 dark:bg-[#101726]/90 backdrop-blur-xs flex items-center justify-between gap-4">
        <div className="flex items-center gap-2.5 min-w-0">
          <MathTrackLogo size={32} />
          <span className="font-display text-sm sm:text-base font-bold tracking-tight text-slate-900 dark:text-slate-50 truncate">
            Math Track by Muhammad Shayan Nawab
          </span>
        </div>

        <button
          type="button"
          onClick={onToggleTheme}
          aria-label={profile.theme === 'dark' ? 'Switch to light mode' : 'Switch to dark mode'}
          className="pro-btn inline-flex items-center gap-1.5 px-3 py-2 text-xs font-medium border border-slate-200 dark:border-slate-700 bg-white dark:bg-[#101726] text-slate-700 dark:text-slate-200 rounded-lg hover:bg-slate-50 dark:hover:bg-slate-800 whitespace-nowrap shrink-0"
        >
          {profile.theme === 'dark' ? (
            <>
              <Sun className="w-3.5 h-3.5" aria-hidden="true" />
              <span>Light</span>
            </>
          ) : (
            <>
              <Moon className="w-3.5 h-3.5" aria-hidden="true" />
              <span>Dark</span>
            </>
          )}
        </button>
      </header>

      {/* Main Split Auth Layout */}
      <main className="flex-1 flex items-center justify-center px-4 sm:px-8 py-8 sm:py-12">
        <div className="pro-view-enter max-w-5xl w-full grid grid-cols-1 lg:grid-cols-12 gap-8 lg:gap-12 items-center">
          {/* Brand & Feature Overview */}
          <section className="lg:col-span-6 space-y-6">
            <div className="flex items-center gap-4">
              <MathTrackLogo size={56} />
              <div>
                <p className="text-xs font-medium text-indigo-600 dark:text-indigo-400">
                  Daily Mathematics Study Workspace
                </p>
                <h1 className="font-display text-2xl sm:text-4xl font-bold tracking-tight text-slate-900 dark:text-slate-50 mt-1 text-balance">
                  Build your daily math streak and store every milestone.
                </h1>
              </div>
            </div>

            <p className="text-sm sm:text-base text-slate-600 dark:text-slate-400 leading-relaxed max-w-xl">
              Track chapters, exercises solved, syllabus completion percentages, and academic efficiency in one clear workspace synced across your devices.
            </p>

            <div className="divide-y divide-slate-200/80 dark:divide-slate-800/80 border-y border-slate-200/80 dark:border-slate-800/80">
              <div className="py-3.5 flex items-start gap-3">
                <Flame className="w-4 h-4 text-amber-600 dark:text-amber-400 mt-0.5 shrink-0" aria-hidden="true" />
                <div>
                  <h2 className="text-sm font-semibold text-slate-900 dark:text-slate-100">
                    Daily Streak &amp; Progress Check-Ins
                  </h2>
                  <p className="text-xs text-slate-500 dark:text-slate-400 mt-0.5">
                    Save exercises solved, study minutes, and focus notes each day to keep your streak unbroken.
                  </p>
                </div>
              </div>

              <div className="py-3.5 flex items-start gap-3">
                <BarChart3 className="w-4 h-4 text-indigo-600 dark:text-indigo-400 mt-0.5 shrink-0" aria-hidden="true" />
                <div>
                  <h2 className="text-sm font-semibold text-slate-900 dark:text-slate-100">
                    Graphical, Tabular &amp; Efficiency Analytics
                  </h2>
                  <p className="text-xs text-slate-500 dark:text-slate-400 mt-0.5">
                    Monitor syllabus completion %, chapter mastery, and your Academic Efficiency score over time.
                  </p>
                </div>
              </div>

              <div className="py-3.5 flex items-start gap-3">
                <Cloud className="w-4 h-4 text-emerald-600 dark:text-emerald-400 mt-0.5 shrink-0" aria-hidden="true" />
                <div>
                  <h2 className="text-sm font-semibold text-slate-900 dark:text-slate-100">
                    Cloud Sync &amp; PDF/CSV Exports
                  </h2>
                  <p className="text-xs text-slate-500 dark:text-slate-400 mt-0.5">
                    Sign in with Google for Firebase cloud backup and Google Workspace tools, or store locally on this device.
                  </p>
                </div>
              </div>
            </div>

            <blockquote className="text-xs text-slate-500 dark:text-slate-400 italic">
              “{dailyQuote.text}” — <span className="not-italic font-medium text-slate-700 dark:text-slate-300">{dailyQuote.author}</span>
            </blockquote>
          </section>

          {/* Sign In / Create Account Card */}
          <section className="lg:col-span-6">
            <div className="pro-card bg-white dark:bg-[#101726] border border-slate-200/90 dark:border-slate-800/90 rounded-xl p-6 sm:p-8 space-y-6">
              {/* Segmented Sign In / Create Account Tabs */}
              <div
                role="tablist"
                aria-label="Authentication mode"
                className="grid grid-cols-2 gap-1 p-1 bg-slate-100 dark:bg-slate-900/80 rounded-lg border border-slate-200/70 dark:border-slate-800"
              >
                <button
                  type="button"
                  role="tab"
                  aria-selected={authMode === 'signin'}
                  onClick={() => {
                    setAuthMode('signin');
                    setFormError(null);
                  }}
                  className={`py-2 px-3 text-xs font-semibold rounded-md transition-all whitespace-nowrap ${
                    authMode === 'signin'
                      ? 'bg-white dark:bg-[#101726] text-slate-900 dark:text-slate-50 shadow-xs'
                      : 'text-slate-600 dark:text-slate-400 hover:text-slate-900 dark:hover:text-slate-200'
                  }`}
                >
                  Sign In
                </button>
                <button
                  type="button"
                  role="tab"
                  aria-selected={authMode === 'register'}
                  onClick={() => {
                    setAuthMode('register');
                    setFormError(null);
                  }}
                  className={`py-2 px-3 text-xs font-semibold rounded-md transition-all whitespace-nowrap ${
                    authMode === 'register'
                      ? 'bg-white dark:bg-[#101726] text-slate-900 dark:text-slate-50 shadow-xs'
                      : 'text-slate-600 dark:text-slate-400 hover:text-slate-900 dark:hover:text-slate-200'
                  }`}
                >
                  Create Account
                </button>
              </div>

              <div>
                <h2 className="font-display text-xl font-bold text-slate-900 dark:text-slate-50">
                  {authMode === 'signin' ? 'Welcome back to Math Track' : 'Set up your study account'}
                </h2>
                <p className="text-xs text-slate-500 dark:text-slate-400 mt-1">
                  {authMode === 'signin'
                    ? 'Sign in with Google to sync your daily streak across devices, or open your local tracker below.'
                    : 'Connect your Google account for cloud sync or personalize your local mathematics workspace.'}
                </p>
              </div>

              {(authNotice || formError) && (
                <div
                  role="alert"
                  className="p-3 rounded-lg bg-rose-50 dark:bg-rose-950/40 border border-rose-200 dark:border-rose-900 text-xs text-rose-700 dark:text-rose-300 flex items-center justify-between gap-2"
                >
                  <span>{formError || authNotice}</span>
                  {authNotice && !formError && (
                    <button
                      type="button"
                      onClick={onDismissNotice}
                      className="text-xs font-medium underline shrink-0"
                    >
                      Dismiss
                    </button>
                  )}
                </div>
              )}

              {/* Google Cloud Auth Button */}
              <div className="space-y-2">
                <button
                  type="button"
                  onClick={() => void onGoogleLogin()}
                  disabled={isLoggingIn}
                  className="gsi-material-button w-full !h-11"
                >
                  <div className="gsi-material-button-content-wrapper">
                    <div className="gsi-material-button-icon">
                      <svg
                        version="1.1"
                        xmlns="http://www.w3.org/2000/svg"
                        viewBox="0 0 48 48"
                        style={{ display: 'block' }}
                        aria-hidden="true"
                      >
                        <path
                          fill="#EA4335"
                          d="M24 9.5c3.54 0 6.71 1.22 9.21 3.6l6.85-6.85C35.9 2.38 30.47 0 24 0 14.62 0 6.51 5.38 2.56 13.22l7.98 6.19C12.43 13.72 17.74 9.5 24 9.5z"
                        />
                        <path
                          fill="#4285F4"
                          d="M46.98 24.55c0-1.57-.15-3.09-.38-4.55H24v9.02h12.94c-.58 2.96-2.26 5.48-4.78 7.18l7.73 6c4.51-4.18 7.09-10.36 7.09-17.65z"
                        />
                        <path
                          fill="#FBBC05"
                          d="M10.53 28.59c-.48-1.45-.76-2.99-.76-4.59s.27-3.14.76-4.59l-7.98-6.19C.92 16.46 0 20.12 0 24c0 3.88.92 7.54 2.56 10.78l7.97-6.19z"
                        />
                        <path
                          fill="#34A853"
                          d="M24 48c6.48 0 11.93-2.13 15.89-5.81l-7.73-6c-2.15 1.45-4.92 2.3-8.16 2.3-6.26 0-11.57-4.22-13.47-9.91l-7.98 6.19C6.51 42.62 14.62 48 24 48z"
                        />
                        <path fill="none" d="M0 0h48v48H0z" />
                      </svg>
                    </div>
                    <span className="gsi-material-button-contents font-semibold">
                      {isLoggingIn
                        ? 'Signing in with Google...'
                        : authMode === 'signin'
                          ? 'Sign in with Google (Cloud Sync)'
                          : 'Continue with Google (Cloud Sync)'}
                    </span>
                  </div>
                </button>
              </div>

              <div className="relative flex items-center py-1">
                <div className="flex-1 border-t border-slate-200 dark:border-slate-800" />
                <span className="px-3 text-xs text-slate-400 dark:text-slate-500">
                  or continue on this device
                </span>
                <div className="flex-1 border-t border-slate-200 dark:border-slate-800" />
              </div>

              {/* Local Device Sign In / Registration Form */}
              <form onSubmit={handleSubmitLocal} className="space-y-4">
                <div>
                  <label
                    htmlFor="auth-student-name"
                    className="block text-xs font-medium text-slate-700 dark:text-slate-300 mb-1"
                  >
                    Student Name
                  </label>
                  <input
                    id="auth-student-name"
                    type="text"
                    value={studentName}
                    onChange={(e) => setStudentName(e.target.value)}
                    placeholder="Muhammad Shayan Nawab"
                    className="w-full px-3.5 py-2.5 text-sm bg-white dark:bg-slate-900 border border-slate-300 dark:border-slate-700 rounded-lg text-slate-900 dark:text-slate-100 focus:outline-none focus:ring-2 focus:ring-indigo-500"
                  />
                </div>

                {authMode === 'register' && (
                  <div className="grid grid-cols-1 sm:grid-cols-3 gap-3">
                    <div className="sm:col-span-2">
                      <label
                        htmlFor="auth-course-title"
                        className="block text-xs font-medium text-slate-700 dark:text-slate-300 mb-1"
                      >
                        Course Title
                      </label>
                      <input
                        id="auth-course-title"
                        type="text"
                        value={courseTitle}
                        onChange={(e) => setCourseTitle(e.target.value)}
                        placeholder="e.g., Calculus & Linear Algebra"
                        className="w-full px-3.5 py-2.5 text-sm bg-white dark:bg-slate-900 border border-slate-300 dark:border-slate-700 rounded-lg text-slate-900 dark:text-slate-100 focus:outline-none focus:ring-2 focus:ring-indigo-500"
                      />
                    </div>
                    <div>
                      <label
                        htmlFor="auth-daily-goal"
                        className="block text-xs font-medium text-slate-700 dark:text-slate-300 mb-1"
                      >
                        Daily Goal (ex.)
                      </label>
                      <input
                        id="auth-daily-goal"
                        type="number"
                        min={1}
                        max={500}
                        value={dailyGoal}
                        onChange={(e) => setDailyGoal(e.target.value)}
                        className="w-full px-3.5 py-2.5 text-sm font-mono bg-white dark:bg-slate-900 border border-slate-300 dark:border-slate-700 rounded-lg text-slate-900 dark:text-slate-100 focus:outline-none focus:ring-2 focus:ring-indigo-500"
                      />
                    </div>
                  </div>
                )}

                <button
                  type="submit"
                  className="pro-btn w-full inline-flex items-center justify-center gap-2 px-4 py-2.5 text-sm font-semibold bg-indigo-600 hover:bg-indigo-700 text-white rounded-lg shadow-xs whitespace-nowrap"
                >
                  <span>
                    {authMode === 'signin'
                      ? 'Sign In & Store Daily Progress'
                      : 'Create Account & Start Tracking'}
                  </span>
                  <ArrowRight className="w-4 h-4" aria-hidden="true" />
                </button>
              </form>

              <p className="text-[11px] text-slate-500 dark:text-slate-400 text-center">
                Daily progress and streaks save automatically on this device and sync to Firebase when signed in with Google.
              </p>
            </div>
          </section>
        </div>
      </main>
    </div>
  );
};
