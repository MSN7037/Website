import React, { useCallback, useEffect, useMemo, useState } from 'react';
import type { User } from 'firebase/auth';
import {
  BarChart3,
  BookOpen,
  Cloud,
  Download,
  LayoutDashboard,
  LogOut,
  Menu,
  MessageSquare,
  Minus,
  Moon,
  Pencil,
  Plus,
  Settings,
  Sun,
  Trash2,
  X,
} from 'lucide-react';
import type {
  ActiveTab,
  CourseProfile,
  DailyProgressRecord,
  DailyQuote,
  LocalAccountSession,
  MathChapter,
  StudyLog,
  TutorMessage,
} from './types/math';
import {
  buildCsvReport,
  buildTrendSeries,
  calculateCourseMetrics,
  computeStreakSummary,
  deriveChapterStatus,
  getDailyMathQuote,
  roundToOneDecimal,
} from './utils/mathMetrics';
import { createInitialStudyLogs, DEFAULT_PROFILE, INITIAL_CHAPTERS } from './utils/seedData';
import { exportProgressPdf } from './utils/pdfExport';
import {
  createStudyLogInCloud,
  deleteChapterFromCloud,
  deleteDailyProgressFromCloud,
  getWorkspaceAccessToken,
  initFirebaseAuth,
  saveDailyProgressToCloud,
  saveProfileToCloud,
  saveTutorMessageToCloud,
  signInWithGoogleWorkspace,
  signOutUser,
  subscribeToUserData,
  testFirestoreConnection,
  upsertChapterToCloud,
} from './services/firebase';
import { QuoteBanner } from './components/QuoteBanner';
import { EfficiencyBar } from './components/EfficiencyBar';
import { DailyStreakCard } from './components/DailyStreakCard';
import { AuthView } from './components/AuthView';
import { TrendCharts } from './components/TrendCharts';
import { SyllabusView } from './components/SyllabusView';
import { AnalyticsView } from './components/AnalyticsView';
import { WorkspacePanel } from './components/WorkspacePanel';
import { AiCoachView } from './components/AiCoachView';
import { ChapterModal } from './components/ChapterModal';
import { StudyLogModal } from './components/StudyLogModal';
import { ConfirmDialog } from './components/ConfirmDialog';
import { CourseSettingsModal } from './components/CourseSettingsModal';
import { MathTrackLogo } from './components/MathTrackLogo';

const STORAGE_KEY = 'mathtrack_state_v2';
const SESSION_KEY = 'mathtrack_session_v1';

interface LocalState {
  profile: CourseProfile;
  chapters: MathChapter[];
  logs: StudyLog[];
  dailyRecords: DailyProgressRecord[];
  messages: TutorMessage[];
}

function loadInitialLocalState(): LocalState {
  try {
    const raw = localStorage.getItem(STORAGE_KEY);
    if (raw) {
      const parsed = JSON.parse(raw) as Partial<LocalState>;
      if (parsed.profile && Array.isArray(parsed.chapters) && Array.isArray(parsed.logs)) {
        return {
          profile: { ...DEFAULT_PROFILE, ...parsed.profile },
          chapters: parsed.chapters,
          logs: parsed.logs,
          dailyRecords: Array.isArray(parsed.dailyRecords) ? parsed.dailyRecords : [],
          messages: Array.isArray(parsed.messages) ? parsed.messages : [],
        };
      }
    }
  } catch {
    // Fall back to deterministic seed data
  }
  return {
    profile: DEFAULT_PROFILE,
    chapters: INITIAL_CHAPTERS,
    logs: createInitialStudyLogs(),
    dailyRecords: [],
    messages: [],
  };
}

function loadInitialSession(): LocalAccountSession | null {
  try {
    if (typeof window !== 'undefined') {
      const params = new URLSearchParams(window.location.search);
      if (params.get('autostart') === '1') {
        return {
          mode: 'local',
          studentName: 'Muhammad Shayan Nawab',
          signedInAt: new Date().toISOString(),
        };
      }
      const raw = localStorage.getItem(SESSION_KEY);
      if (raw) {
        const parsed = JSON.parse(raw) as Partial<LocalAccountSession>;
        if (parsed.studentName && (parsed.mode === 'local' || parsed.mode === 'google')) {
          return {
            mode: parsed.mode,
            studentName: parsed.studentName,
            signedInAt: parsed.signedInAt ?? new Date().toISOString(),
          };
        }
      }
    }
  } catch {
    // Ignore invalid session JSON
  }
  return null;
}

const NAV_ITEMS: Array<{ id: ActiveTab; label: string; icon: React.ComponentType<{ className?: string }> }> = [
  { id: 'overview', label: 'Overview', icon: LayoutDashboard },
  { id: 'syllabus', label: 'Chapters', icon: BookOpen },
  { id: 'analytics', label: 'Trends & Reports', icon: BarChart3 },
  { id: 'workspace', label: 'Sync & Workspace', icon: Cloud },
  { id: 'coach', label: 'AI Coach', icon: MessageSquare },
];

export default function App() {
  const initialState = useMemo(() => loadInitialLocalState(), []);
  const [profile, setProfile] = useState<CourseProfile>(initialState.profile);
  const [chapters, setChapters] = useState<MathChapter[]>(initialState.chapters);
  const [logs, setLogs] = useState<StudyLog[]>(initialState.logs);
  const [dailyRecords, setDailyRecords] = useState<DailyProgressRecord[]>(initialState.dailyRecords);
  const [messages, setMessages] = useState<TutorMessage[]>(initialState.messages);
  const [localSession, setLocalSession] = useState<LocalAccountSession | null>(() => loadInitialSession());

  const [activeTab, setActiveTab] = useState<ActiveTab>('overview');
  const [mobileMenuOpen, setMobileMenuOpen] = useState(false);
  const [timeframe, setTimeframe] = useState<'7d' | '14d' | 'all'>('14d');

  // Quote state
  const todayIso = useMemo(() => new Date().toISOString().slice(0, 10), []);
  const [quoteOffset, setQuoteOffset] = useState(0);
  const [customQuote, setCustomQuote] = useState<DailyQuote | null>(null);
  const activeQuote = useMemo(
    () => customQuote ?? getDailyMathQuote(todayIso, quoteOffset),
    [customQuote, todayIso, quoteOffset],
  );

  // Modals
  const [chapterModalOpen, setChapterModalOpen] = useState(false);
  const [editingChapter, setEditingChapter] = useState<MathChapter | null>(null);
  const [logModalOpen, setLogModalOpen] = useState(false);
  const [logDefaultChapterId, setLogDefaultChapterId] = useState<string | undefined>(undefined);
  const [chapterToDelete, setChapterToDelete] = useState<MathChapter | null>(null);
  const [courseSettingsOpen, setCourseSettingsOpen] = useState(false);
  const [clearAllConfirmOpen, setClearAllConfirmOpen] = useState(false);

  // Firebase & Workspace Auth state
  const [user, setUser] = useState<User | null>(null);
  const [accessToken, setAccessToken] = useState<string | null>(null);
  const [isLoggingIn, setIsLoggingIn] = useState(false);
  const [cloudOnline, setCloudOnline] = useState(false);
  const [cloudHasProfile, setCloudHasProfile] = useState(false);
  const [syncNotice, setSyncNotice] = useState<string | null>(null);

  // Sync dark mode class on <html>
  useEffect(() => {
    const root = document.documentElement;
    if (profile.theme === 'dark') {
      root.classList.add('dark');
    } else {
      root.classList.remove('dark');
    }
  }, [profile.theme]);

  // Persist local state
  useEffect(() => {
    try {
      const payload: LocalState = { profile, chapters, logs, dailyRecords, messages };
      localStorage.setItem(STORAGE_KEY, JSON.stringify(payload));
    } catch {
      // Ignore storage quota errors
    }
  }, [profile, chapters, logs, dailyRecords, messages]);

  // Persist local session state
  useEffect(() => {
    try {
      if (localSession) {
        localStorage.setItem(SESSION_KEY, JSON.stringify(localSession));
      } else {
        localStorage.removeItem(SESSION_KEY);
      }
    } catch {
      // Ignore storage errors
    }
  }, [localSession]);

  // Boot Firestore connection test and Auth listener
  useEffect(() => {
    void testFirestoreConnection().then((res) => setCloudOnline(res.online));
    const unsubAuth = initFirebaseAuth(
      (signedInUser, token) => {
        setUser(signedInUser);
        setAccessToken(token ?? getWorkspaceAccessToken());
        setLocalSession((prev) => ({
          mode: 'google',
          studentName: signedInUser.displayName || signedInUser.email || prev?.studentName || 'Muhammad Shayan Nawab',
          signedInAt: prev?.signedInAt ?? new Date().toISOString(),
        }));
      },
      () => {
        setUser(null);
        setAccessToken(null);
        setCloudHasProfile(false);
      },
    );
    return () => unsubAuth();
  }, []);

  // Subscribe to Firestore when authenticated
  useEffect(() => {
    if (!user) return;
    const unsubData = subscribeToUserData(user.uid, {
      onProfile: (cloudProfile) => {
        if (cloudProfile) {
          setCloudHasProfile(true);
          setProfile(cloudProfile);
        } else {
          setCloudHasProfile(false);
          // Bootstrap initial cloud state from current local state
          void saveProfileToCloud(user.uid, profile, true).catch(() => {});
        }
      },
      onChapters: (cloudChapters) => {
        if (cloudChapters.length > 0) {
          setChapters(cloudChapters);
        } else if (chapters.length > 0 && !cloudHasProfile) {
          for (const ch of chapters) {
            void upsertChapterToCloud(user.uid, ch, true).catch(() => {});
          }
        }
      },
      onLogs: (cloudLogs) => {
        if (cloudLogs.length > 0) {
          setLogs(cloudLogs);
        } else if (logs.length > 0 && !cloudHasProfile) {
          for (const l of logs) {
            void createStudyLogInCloud(user.uid, l).catch(() => {});
          }
        }
      },
      onDailyProgress: (cloudRecords) => {
        if (cloudRecords.length > 0) {
          setDailyRecords(cloudRecords);
        } else if (dailyRecords.length > 0 && !cloudHasProfile) {
          for (const rec of dailyRecords) {
            void saveDailyProgressToCloud(user.uid, rec).catch(() => {});
          }
        }
      },
      onError: (msg) => {
        setSyncNotice(`Cloud sync notice: ${msg.slice(0, 140)}`);
      },
    });
    return () => unsubData();
    // eslint-disable-next-line react-hooks/exhaustive-deps
  }, [user?.uid]);

  const metrics = useMemo(
    () => calculateCourseMetrics(chapters, logs, profile.dailyExerciseGoal, todayIso, dailyRecords),
    [chapters, logs, profile.dailyExerciseGoal, todayIso, dailyRecords],
  );

  const streakSummary = useMemo(
    () => computeStreakSummary(logs, dailyRecords, profile.dailyExerciseGoal, todayIso),
    [logs, dailyRecords, profile.dailyExerciseGoal, todayIso],
  );

  const trendPoints = useMemo(() => {
    const limit = timeframe === '7d' ? 7 : timeframe === '14d' ? 14 : 365;
    return buildTrendSeries(chapters, logs, limit, dailyRecords);
  }, [chapters, logs, timeframe, dailyRecords]);

  const currentTopic = useMemo(() => {
    const active = chapters.find((c) => c.status === 'in_progress') ?? chapters[0];
    return active?.topic ?? 'Mathematics';
  }, [chapters]);

  const handleToggleTheme = useCallback(() => {
    setProfile((prev) => {
      const next: CourseProfile = {
        ...prev,
        theme: prev.theme === 'dark' ? 'light' : 'dark',
      };
      if (user) {
        void saveProfileToCloud(user.uid, next, !cloudHasProfile).catch(() => {});
      }
      return next;
    });
  }, [user, cloudHasProfile]);

  const handleUpdateDailyGoal = useCallback(
    (nextGoal: number) => {
      setProfile((prev) => {
        const next = { ...prev, dailyExerciseGoal: nextGoal };
        if (user) {
          void saveProfileToCloud(user.uid, next, !cloudHasProfile).catch(() => {});
        }
        return next;
      });
    },
    [user, cloudHasProfile],
  );

  const handleSaveCourseSettings = useCallback(
    (updated: CourseProfile) => {
      setProfile(updated);
      if (user) {
        void saveProfileToCloud(user.uid, updated, !cloudHasProfile).catch(() => {});
      }
    },
    [user, cloudHasProfile],
  );

  const handleClearAllData = useCallback(() => {
    const existingChapters = chapters;
    const existingDaily = dailyRecords;
    const resetProfile: CourseProfile = {
      ...DEFAULT_PROFILE,
      theme: profile.theme,
    };
    setChapters([]);
    setLogs([]);
    setDailyRecords([]);
    setMessages([]);
    setProfile(resetProfile);
    setClearAllConfirmOpen(false);
    if (user) {
      for (const ch of existingChapters) {
        void deleteChapterFromCloud(user.uid, ch.id).catch(() => {});
      }
      for (const rec of existingDaily) {
        void deleteDailyProgressFromCloud(user.uid, rec.date).catch(() => {});
      }
      void saveProfileToCloud(user.uid, resetProfile, !cloudHasProfile).catch(() => {});
    }
  }, [chapters, dailyRecords, profile.theme, user, cloudHasProfile]);

  const handleSaveDailyProgress = useCallback(
    (record: DailyProgressRecord) => {
      setDailyRecords((prev) => {
        const filtered = prev.filter((r) => r.date !== record.date);
        return [record, ...filtered].sort((a, b) => b.date.localeCompare(a.date));
      });
      if (user) {
        void saveDailyProgressToCloud(user.uid, record).catch(() => {});
      }
    },
    [user],
  );

  const handleSaveChapter = useCallback(
    (chapter: MathChapter, isNew: boolean) => {
      setChapters((prev) => {
        if (isNew) {
          return [...prev, chapter];
        }
        return prev.map((c) => (c.id === chapter.id ? chapter : c));
      });
      if (user) {
        void upsertChapterToCloud(user.uid, chapter, isNew).catch(() => {});
      }
    },
    [user],
  );

  const handleStepExercises = useCallback(
    (chapterId: string, delta: number) => {
      let updatedChapter: MathChapter | null = null;
      setChapters((prev) =>
        prev.map((ch) => {
          if (ch.id !== chapterId) return ch;
          const nextCompleted = Math.max(0, Math.min(ch.totalExercises, ch.completedExercises + delta));
          updatedChapter = {
            ...ch,
            completedExercises: nextCompleted,
            status: deriveChapterStatus(nextCompleted, ch.totalExercises),
          };
          return updatedChapter;
        }),
      );

      if (updatedChapter && user) {
        void upsertChapterToCloud(user.uid, updatedChapter, false).catch(() => {});
      }

      // When incrementing positively, also update today's trend point smoothly
      if (delta > 0 && updatedChapter) {
        const ch = updatedChapter as MathChapter;
        const quickLog: StudyLog = {
          id: `log_${Date.now().toString(36)}_${Math.random().toString(36).slice(2, 6)}`,
          chapterId: ch.id,
          chapterTitle: ch.title,
          date: todayIso,
          exercisesCompleted: delta,
          accuracyPct: ch.masteryRating > 0 ? ch.masteryRating : 85,
          minutesSpent: 15,
          notes: 'Quick exercise check-off',
        };
        setLogs((prev) => [quickLog, ...prev]);
        if (user) {
          void createStudyLogInCloud(user.uid, quickLog).catch(() => {});
        }
      }
    },
    [user, todayIso],
  );

  const handleConfirmDeleteChapter = useCallback(() => {
    if (!chapterToDelete) return;
    const idToDelete = chapterToDelete.id;
    setChapters((prev) => prev.filter((c) => c.id !== idToDelete));
    if (user) {
      void deleteChapterFromCloud(user.uid, idToDelete).catch(() => {});
    }
    setChapterToDelete(null);
  }, [chapterToDelete, user]);

  const handleSaveStudyLog = useCallback(
    (log: StudyLog) => {
      setLogs((prev) => [log, ...prev]);
      if (user) {
        void createStudyLogInCloud(user.uid, log).catch(() => {});
      }

      if (log.exercisesCompleted > 0) {
        let updated: MathChapter | null = null;
        setChapters((prev) =>
          prev.map((ch) => {
            if (ch.id !== log.chapterId) return ch;
            const nextCompleted = Math.min(ch.totalExercises, ch.completedExercises + log.exercisesCompleted);
            const nextMastery =
              ch.masteryRating > 0
                ? Math.round(ch.masteryRating * 0.65 + log.accuracyPct * 0.35)
                : log.accuracyPct;
            updated = {
              ...ch,
              completedExercises: nextCompleted,
              masteryRating: nextMastery,
              status: deriveChapterStatus(nextCompleted, ch.totalExercises),
            };
            return updated;
          }),
        );
        if (updated && user) {
          void upsertChapterToCloud(user.uid, updated, false).catch(() => {});
        }
      }
    },
    [user],
  );

  const handleDeleteLog = useCallback((logId: string) => {
    setLogs((prev) => prev.filter((l) => l.id !== logId));
  }, []);

  const handleExportCsv = useCallback(() => {
    const csv = buildCsvReport(profile, chapters, logs, metrics);
    const blob = new Blob([csv], { type: 'text/csv;charset=utf-8;' });
    const url = URL.createObjectURL(blob);
    const link = document.createElement('a');
    link.href = url;
    const safeName = profile.courseTitle.toLowerCase().replace(/[^a-z0-9]+/g, '-').slice(0, 40) || 'math-progress';
    link.setAttribute('download', `${safeName}-${todayIso}.csv`);
    document.body.appendChild(link);
    link.click();
    document.body.removeChild(link);
    URL.revokeObjectURL(url);
  }, [profile, chapters, logs, metrics, todayIso]);

  const handleExportPdf = useCallback(() => {
    exportProgressPdf(profile, chapters, logs, metrics);
  }, [profile, chapters, logs, metrics]);

  const handleGoogleLogin = async () => {
    setIsLoggingIn(true);
    setSyncNotice(null);
    try {
      const res = await signInWithGoogleWorkspace();
      setUser(res.user);
      setAccessToken(res.accessToken);
      setLocalSession({
        mode: 'google',
        studentName: res.user.displayName || res.user.email || 'Muhammad Shayan Nawab',
        signedInAt: new Date().toISOString(),
      });
    } catch (err) {
      setSyncNotice(err instanceof Error ? err.message : 'Google sign-in was cancelled or failed.');
    } finally {
      setIsLoggingIn(false);
    }
  };

  const handleLocalSignIn = (input: {
    studentName: string;
    courseTitle?: string;
    dailyExerciseGoal?: number;
  }) => {
    setLocalSession({
      mode: 'local',
      studentName: input.studentName,
      signedInAt: new Date().toISOString(),
    });
    if (input.courseTitle || input.dailyExerciseGoal) {
      setProfile((prev) => ({
        ...prev,
        courseTitle: input.courseTitle ?? prev.courseTitle,
        dailyExerciseGoal: input.dailyExerciseGoal ?? prev.dailyExerciseGoal,
      }));
    }
    setSyncNotice(null);
  };

  const handleSignOut = async () => {
    if (user) {
      await signOutUser();
    }
    setUser(null);
    setAccessToken(null);
    setLocalSession(null);
    setMobileMenuOpen(false);
  };

  const handleAppendMessages = useCallback(
    (newMsgs: TutorMessage[]) => {
      setMessages((prev) => [...prev, ...newMsgs]);
      if (user) {
        for (const m of newMsgs) {
          void saveTutorMessageToCloud(user.uid, m).catch(() => {});
        }
      }
    },
    [user],
  );

  const activeNavTitle = NAV_ITEMS.find((i) => i.id === activeTab)?.label ?? 'Overview';
  const topChapters = useMemo(
    () => [...chapters].sort((a, b) => a.order - b.order).slice(0, 5),
    [chapters],
  );

  if (!user && !localSession) {
    return (
      <AuthView
        profile={profile}
        dailyQuote={activeQuote}
        isLoggingIn={isLoggingIn}
        authNotice={syncNotice}
        onDismissNotice={() => setSyncNotice(null)}
        onToggleTheme={handleToggleTheme}
        onGoogleLogin={handleGoogleLogin}
        onLocalSignIn={handleLocalSignIn}
      />
    );
  }

  const displayAccountName =
    user?.displayName || user?.email || localSession?.studentName || 'Muhammad Shayan Nawab';

  return (
    <div className="min-h-screen flex bg-[#F8FAFC] dark:bg-[#090D16] text-slate-900 dark:text-slate-100">
      {/* Desktop Sidebar */}
      <aside className="hidden lg:flex lg:flex-col lg:w-64 lg:shrink-0 border-r border-slate-200/90 dark:border-slate-800/90 bg-white dark:bg-[#101726]">
        <div className="h-16 px-5 flex items-center gap-2.5 border-b border-slate-200/80 dark:border-slate-800/80">
          <MathTrackLogo size={30} className="shrink-0" />
          <span className="font-display text-base font-bold tracking-tight text-slate-900 dark:text-slate-50 whitespace-nowrap">
            Math Track
          </span>
        </div>

        <nav aria-label="Primary Sidebar" className="flex-1 p-4 space-y-1">
          {NAV_ITEMS.map((item) => {
            const Icon = item.icon;
            const isActive = activeTab === item.id;
            return (
              <button
                key={item.id}
                type="button"
                onClick={() => setActiveTab(item.id)}
                aria-current={isActive ? 'page' : undefined}
                className={`w-full flex items-center gap-3 px-3.5 py-2.5 text-sm font-medium rounded-lg transition-all duration-150 whitespace-nowrap ${
                  isActive
                    ? 'bg-indigo-50/95 dark:bg-indigo-950/60 text-indigo-700 dark:text-indigo-300 border border-indigo-100/80 dark:border-indigo-900/60'
                    : 'text-slate-600 dark:text-slate-400 hover:bg-slate-50 dark:hover:bg-slate-800/60 hover:text-slate-900 dark:hover:text-slate-100 border border-transparent'
                }`}
              >
                <Icon className="w-4 h-4 shrink-0" aria-hidden="true" />
                <span>{item.label}</span>
              </button>
            );
          })}
        </nav>

        <div className="p-4 border-t border-slate-200/80 dark:border-slate-800/80 space-y-3.5">
          <div className="text-xs text-slate-500 dark:text-slate-400 space-y-1.5">
            <div className="flex items-center justify-between">
              <span>Syllabus Done</span>
              <span className="font-mono font-semibold text-slate-900 dark:text-slate-100 tabular-nums">
                {metrics.syllabusPct.toFixed(1)}%
              </span>
            </div>
            <div className="h-1.5 bg-slate-100 dark:bg-slate-800 rounded-full overflow-hidden">
              <div
                className="pro-progress h-full bg-indigo-600 dark:bg-indigo-500 rounded-full"
                style={{ width: `${Math.min(100, metrics.syllabusPct)}%` }}
              />
            </div>
          </div>

          <div className="pt-3 border-t border-slate-100 dark:border-slate-800/80 flex items-center justify-between gap-2">
            <div className="min-w-0">
              <div className="text-xs font-semibold text-slate-800 dark:text-slate-200 truncate">
                {displayAccountName}
              </div>
              <div className="text-[11px] text-slate-500 dark:text-slate-400 truncate">
                {user ? 'Cloud Sync Active' : 'Local Storage · Streak ' + streakSummary.currentStreakDays + 'd'}
              </div>
            </div>
            <button
              type="button"
              onClick={() => void handleSignOut()}
              aria-label="Sign out"
              title="Sign out to login screen"
              className="pro-btn p-1.5 rounded-lg border border-slate-200 dark:border-slate-700 text-slate-600 dark:text-slate-300 hover:bg-slate-50 dark:hover:bg-slate-800 shrink-0"
            >
              <LogOut className="w-3.5 h-3.5" aria-hidden="true" />
            </button>
          </div>
        </div>
      </aside>

      {/* Mobile Drawer */}
      {mobileMenuOpen && (
        <div className="fixed inset-0 z-50 lg:hidden flex">
          <div
            className="fixed inset-0 bg-slate-950/50"
            onClick={() => setMobileMenuOpen(false)}
            aria-hidden="true"
          />
          <aside className="relative z-10 w-64 max-w-[80vw] bg-white dark:bg-[#101726] border-r border-slate-200 dark:border-slate-800 flex flex-col">
            <div className="h-14 px-5 flex items-center justify-between border-b border-slate-200 dark:border-slate-800">
              <div className="flex items-center gap-2">
                <MathTrackLogo size={24} className="shrink-0" />
                <span className="font-display text-base font-bold text-slate-900 dark:text-slate-100">
                  Math Track
                </span>
              </div>
              <button
                type="button"
                onClick={() => setMobileMenuOpen(false)}
                aria-label="Close navigation menu"
                className="p-1.5 rounded-lg text-slate-500 hover:bg-slate-100 dark:hover:bg-slate-800"
              >
                <X className="w-4 h-4" />
              </button>
            </div>
            <nav className="flex-1 p-3 space-y-1">
              {NAV_ITEMS.map((item) => {
                const Icon = item.icon;
                const isActive = activeTab === item.id;
                return (
                  <button
                    key={item.id}
                    type="button"
                    onClick={() => {
                      setActiveTab(item.id);
                      setMobileMenuOpen(false);
                    }}
                    className={`w-full flex items-center gap-3 px-3 py-2.5 text-sm font-medium rounded-lg transition-colors ${
                      isActive
                        ? 'bg-indigo-50 dark:bg-indigo-950/60 text-indigo-700 dark:text-indigo-300'
                        : 'text-slate-600 dark:text-slate-400'
                    }`}
                  >
                    <Icon className="w-4 h-4 shrink-0" aria-hidden="true" />
                    <span>{item.label}</span>
                  </button>
                );
              })}
            </nav>
            <div className="p-4 border-t border-slate-200 dark:border-slate-800 flex items-center justify-between gap-2">
              <div className="min-w-0">
                <div className="text-xs font-semibold text-slate-800 dark:text-slate-200 truncate">
                  {displayAccountName}
                </div>
                <div className="text-[11px] text-slate-500 dark:text-slate-400 truncate">
                  {user ? 'Cloud Sync Active' : `Streak ${streakSummary.currentStreakDays}d`}
                </div>
              </div>
              <button
                type="button"
                onClick={() => void handleSignOut()}
                aria-label="Sign out"
                className="pro-btn inline-flex items-center gap-1.5 px-2.5 py-1.5 rounded-lg border border-slate-200 dark:border-slate-700 text-xs font-medium text-slate-700 dark:text-slate-200 hover:bg-slate-50 dark:hover:bg-slate-800 shrink-0"
              >
                <LogOut className="w-3.5 h-3.5" aria-hidden="true" />
                Sign out
              </button>
            </div>
          </aside>
        </div>
      )}

      {/* Main Content Shell */}
      <div className="flex-1 min-w-0 flex flex-col">
        {/* Top Bar Contract */}
        <header className="h-16 px-4 sm:px-8 border-b border-slate-200/80 dark:border-slate-800/80 bg-white/95 dark:bg-[#101726]/95 backdrop-blur-xs flex items-center justify-between gap-4">
          <div className="flex items-center gap-3 min-w-0">
            <button
              type="button"
              onClick={() => setMobileMenuOpen(true)}
              aria-label="Open navigation menu"
              className="lg:hidden p-2 -ml-1 rounded-lg text-slate-600 dark:text-slate-300 hover:bg-slate-100 dark:hover:bg-slate-800"
            >
              <Menu className="w-5 h-5" />
            </button>
            <div className="flex items-center gap-2 text-sm min-w-0">
              <h1 className="font-display font-semibold text-slate-900 dark:text-slate-100 truncate">
                {activeNavTitle}
              </h1>
            </div>
          </div>

          <div className="flex items-center gap-2.5 shrink-0">
            <button
              type="button"
              onClick={handleToggleTheme}
              aria-label={profile.theme === 'dark' ? 'Switch to light mode' : 'Switch to dark mode'}
              className="pro-btn inline-flex items-center gap-1.5 px-3 py-2 text-xs font-medium border border-slate-200 dark:border-slate-700 text-slate-700 dark:text-slate-200 rounded-lg hover:bg-slate-50 dark:hover:bg-slate-800 whitespace-nowrap shrink-0"
            >
              {profile.theme === 'dark' ? (
                <>
                  <Sun className="w-3.5 h-3.5" aria-hidden="true" />
                  <span className="hidden sm:inline">Light</span>
                </>
              ) : (
                <>
                  <Moon className="w-3.5 h-3.5" aria-hidden="true" />
                  <span className="hidden sm:inline">Dark</span>
                </>
              )}
            </button>

            {chapters.length > 0 && (
              <button
                type="button"
                onClick={() => {
                  setLogDefaultChapterId(undefined);
                  setLogModalOpen(true);
                }}
                className="pro-btn inline-flex items-center gap-1.5 px-4 py-2 text-xs font-medium bg-indigo-600 hover:bg-indigo-700 text-white rounded-lg shadow-xs whitespace-nowrap shrink-0"
              >
                <Plus className="w-3.5 h-3.5" aria-hidden="true" />
                Log Session
              </button>
            )}
          </div>
        </header>

        {/* Viewport Body */}
        <main className="flex-1 p-4 sm:p-8 max-w-[1240px] w-full mx-auto space-y-6">
          {syncNotice && (
            <div className="p-3 rounded-lg bg-amber-50 dark:bg-amber-950/40 border border-amber-200 dark:border-amber-900 text-xs text-amber-800 dark:text-amber-300 flex items-center justify-between gap-3">
              <span>{syncNotice}</span>
              <button
                type="button"
                onClick={() => setSyncNotice(null)}
                className="text-xs font-medium underline shrink-0"
              >
                Dismiss
              </button>
            </div>
          )}

          <div key={activeTab} className="pro-view-enter">
              {activeTab === 'overview' && (
                <div className="space-y-6">
                  {/* Brand Lockup & Course Controls */}
                  <div className="flex flex-wrap items-center justify-between gap-4">
                    <div className="flex items-center gap-3.5 min-w-0">
                      <MathTrackLogo size={40} className="shrink-0" />
                      <div className="min-w-0">
                        <h2 className="font-display text-xl sm:text-2xl font-bold tracking-tight text-slate-900 dark:text-slate-50">
                          Math Track by Muhammad Shayan Nawab
                        </h2>
                        <p className="text-xs text-slate-500 dark:text-slate-400 mt-0.5 truncate">
                          {profile.courseTitle} <span aria-hidden="true">·</span>{' '}
                          {metrics.totalChapters} Chapters <span aria-hidden="true">·</span>{' '}
                          Target <span className="font-mono">{profile.targetCompletionDate}</span>
                          {user ? ` · Synced (${user.email ?? 'Google'})` : ''}
                        </p>
                      </div>
                    </div>

                    <div className="flex items-center gap-2 shrink-0">
                      <button
                        type="button"
                        onClick={() => setCourseSettingsOpen(true)}
                        className="pro-btn inline-flex items-center gap-1.5 px-3 py-2 text-xs font-medium border border-slate-200 dark:border-slate-700 bg-white dark:bg-[#101726] text-slate-700 dark:text-slate-200 rounded-lg hover:bg-slate-50 dark:hover:bg-slate-800 whitespace-nowrap"
                      >
                        <Settings className="w-3.5 h-3.5" aria-hidden="true" />
                        Edit Course
                      </button>

                      {chapters.length > 0 && (
                        <>
                          <button
                            type="button"
                            onClick={handleExportCsv}
                            className="pro-btn inline-flex items-center gap-1.5 px-3 py-2 text-xs font-medium border border-slate-200 dark:border-slate-700 bg-white dark:bg-[#101726] text-slate-700 dark:text-slate-200 rounded-lg hover:bg-slate-50 dark:hover:bg-slate-800 whitespace-nowrap"
                          >
                            <Download className="w-3.5 h-3.5" aria-hidden="true" />
                            CSV
                          </button>
                          <button
                            type="button"
                            onClick={handleExportPdf}
                            className="pro-btn inline-flex items-center gap-1.5 px-3 py-2 text-xs font-medium border border-slate-200 dark:border-slate-700 bg-white dark:bg-[#101726] text-slate-700 dark:text-slate-200 rounded-lg hover:bg-slate-50 dark:hover:bg-slate-800 whitespace-nowrap"
                          >
                            <Download className="w-3.5 h-3.5" aria-hidden="true" />
                            PDF
                          </button>
                        </>
                      )}

                      <button
                        type="button"
                        onClick={() => {
                          setEditingChapter(null);
                          setChapterModalOpen(true);
                        }}
                        className="pro-btn inline-flex items-center gap-1.5 px-3.5 py-2 text-xs font-medium bg-slate-900 dark:bg-slate-100 text-white dark:text-slate-900 rounded-lg hover:opacity-90 whitespace-nowrap"
                      >
                        <Plus className="w-3.5 h-3.5" aria-hidden="true" />
                        Add Chapter
                      </button>
                    </div>
                  </div>

              {/* Daily Motivation Quote */}
              <QuoteBanner
                quote={activeQuote}
                currentTopic={currentTopic}
                syllabusPct={metrics.syllabusPct}
                onCycleLocalQuote={() => {
                  setCustomQuote(null);
                  setQuoteOffset((prev) => prev + 1);
                }}
                onApplyCustomQuote={(q) => setCustomQuote(q)}
              />

              {/* Total Academic Efficiency Progress Bar */}
              <EfficiencyBar
                metrics={metrics}
                dailyGoal={profile.dailyExerciseGoal}
                onUpdateGoal={handleUpdateDailyGoal}
              />

              {/* Daily Streak System & Store Daily Progress */}
              <DailyStreakCard
                streak={streakSummary}
                dailyGoal={profile.dailyExerciseGoal}
                todayIso={todayIso}
                dailyRecords={dailyRecords}
                onSaveDailyProgress={handleSaveDailyProgress}
              />

              {/* 4-Column KPI Summary Strip */}
              <section
                aria-label="Course Key Metrics"
                className="pro-card grid grid-cols-2 lg:grid-cols-4 bg-white dark:bg-[#101726] border border-slate-200/90 dark:border-slate-800/90 rounded-xl overflow-hidden"
              >
                <div className="p-5 border-b border-r lg:border-b-0 border-slate-200/80 dark:border-slate-800/80">
                  <div className="text-xs text-slate-500 dark:text-slate-400">Syllabus Done</div>
                  <div
                    data-testid="syllabus-pct"
                    className="text-2xl font-bold font-mono tabular-nums text-slate-900 dark:text-slate-50 mt-1"
                  >
                    {metrics.syllabusPct.toFixed(1)}%
                  </div>
                  <div className="text-xs text-slate-500 dark:text-slate-400 mt-1">
                    {metrics.completedChapters} of {metrics.totalChapters} chapters complete
                  </div>
                </div>

                <div className="p-5 border-b lg:border-b-0 lg:border-r border-slate-200/80 dark:border-slate-800/80">
                  <div className="text-xs text-slate-500 dark:text-slate-400">Exercises Completed</div>
                  <div
                    data-testid="exercises-ratio"
                    className="text-2xl font-bold font-mono tabular-nums text-slate-900 dark:text-slate-50 mt-1"
                  >
                    {metrics.completedExercises} / {metrics.totalExercises}
                  </div>
                  <div className="text-xs text-slate-500 dark:text-slate-400 mt-1">
                    {metrics.remainingExercises} exercises remaining
                  </div>
                </div>

                <div className="p-5 border-r border-slate-200/80 dark:border-slate-800/80">
                  <div className="text-xs text-slate-500 dark:text-slate-400">Weighted Mastery</div>
                  <div
                    data-testid="weighted-mastery"
                    className="text-2xl font-bold font-mono tabular-nums text-slate-900 dark:text-slate-50 mt-1"
                  >
                    {metrics.weightedMasteryPct.toFixed(1)}%
                  </div>
                  <div className="text-xs text-slate-500 dark:text-slate-400 mt-1">
                    Session accuracy avg {metrics.avgAccuracyPct.toFixed(1)}%
                  </div>
                </div>

                <div className="p-5">
                  <div className="text-xs text-slate-500 dark:text-slate-400">Study Streak &amp; Time</div>
                  <div className="text-2xl font-bold font-mono tabular-nums text-slate-900 dark:text-slate-50 mt-1">
                    {metrics.currentStreakDays}d · {roundToOneDecimal(metrics.totalStudyMinutes / 60)}h
                  </div>
                  <div className="text-xs text-slate-500 dark:text-slate-400 mt-1">
                    {metrics.avgExercisesPerActiveDay} exercises / active day
                  </div>
                </div>
              </section>

              {/* Adaptive Body: Clean Onboarding Empty State vs Full Analytics & Table */}
              {chapters.length === 0 ? (
                <section className="pro-card bg-white dark:bg-[#101726] border border-slate-200/90 dark:border-slate-800/90 rounded-xl p-8 sm:p-10 text-center">
                  <div className="max-w-md mx-auto space-y-4">
                    <div className="flex justify-center">
                      <MathTrackLogo size={44} />
                    </div>
                    <h3 className="text-lg font-semibold text-slate-900 dark:text-slate-100">
                      Start tracking your mathematics progress
                    </h3>
                    <p className="text-sm text-slate-500 dark:text-slate-400">
                      Your syllabus is currently empty. Add your chapters and exercise counts to calculate completion percentages, academic efficiency, and study trends.
                    </p>
                    <div className="flex flex-wrap items-center justify-center gap-3 pt-2">
                      <button
                        type="button"
                        onClick={() => {
                          setEditingChapter(null);
                          setChapterModalOpen(true);
                        }}
                        className="pro-btn inline-flex items-center gap-1.5 px-4 py-2.5 text-sm font-medium bg-indigo-600 hover:bg-indigo-700 text-white rounded-lg shadow-xs whitespace-nowrap"
                      >
                        <Plus className="w-4 h-4" aria-hidden="true" />
                        Add First Chapter
                      </button>
                      <button
                        type="button"
                        onClick={() => setCourseSettingsOpen(true)}
                        className="pro-btn inline-flex items-center gap-1.5 px-4 py-2.5 text-sm font-medium border border-slate-200 dark:border-slate-700 text-slate-700 dark:text-slate-200 rounded-lg hover:bg-slate-50 dark:hover:bg-slate-800 whitespace-nowrap"
                      >
                        <Settings className="w-4 h-4" aria-hidden="true" />
                        Course Settings
                      </button>
                    </div>
                  </div>
                </section>
              ) : (
                <>
                  {/* Graphical Progress & Trend Charts */}
                  <TrendCharts
                    points={trendPoints}
                    chapters={chapters}
                    timeframe={timeframe}
                    onTimeframeChange={setTimeframe}
                  />

                  {/* Tabular Overview Snapshot */}
                  <section className="pro-card bg-white dark:bg-[#101726] border border-slate-200/90 dark:border-slate-800/90 rounded-xl overflow-hidden">
                    <div className="px-5 py-4 border-b border-slate-200/80 dark:border-slate-800/80 flex items-center justify-between gap-4">
                      <div>
                        <h3 className="text-base font-semibold text-slate-900 dark:text-slate-100">
                          Active Syllabus Table
                        </h3>
                        <p className="text-xs text-slate-500 dark:text-slate-400 mt-0.5">
                          Quick exercise steppers update syllabus % and trend telemetry in real time
                        </p>
                      </div>
                      <button
                        type="button"
                        onClick={() => setActiveTab('syllabus')}
                        className="text-xs font-medium text-indigo-600 dark:text-indigo-400 hover:underline whitespace-nowrap"
                      >
                        Manage All Chapters
                      </button>
                    </div>

                    <div className="overflow-x-auto">
                      <table className="w-full text-left border-collapse">
                        <thead>
                          <tr className="border-b border-slate-200/80 dark:border-slate-800/80 text-xs font-medium text-slate-500 dark:text-slate-400 bg-slate-50/70 dark:bg-slate-900/50">
                            <th className="py-2.5 px-4">Chapter</th>
                            <th className="py-2.5 px-4">Topic</th>
                            <th className="py-2.5 px-4 text-right">Completed</th>
                            <th className="py-2.5 px-4 text-right">Done %</th>
                            <th className="py-2.5 px-4 text-right">Mastery</th>
                            <th className="py-2.5 px-4 text-right">Actions</th>
                          </tr>
                        </thead>
                        <tbody className="divide-y divide-slate-100 dark:divide-slate-800/70 text-sm">
                          {topChapters.map((ch) => {
                            const pct =
                              ch.totalExercises > 0
                                ? roundToOneDecimal((ch.completedExercises / ch.totalExercises) * 100)
                                : 0;
                            return (
                              <tr key={ch.id} className="hover:bg-slate-50/80 dark:hover:bg-slate-800/40 transition-colors">
                                <td className="py-2.5 px-4 font-medium text-slate-900 dark:text-slate-100 max-w-[260px] truncate">
                                  {ch.title}
                                </td>
                                <td className="py-2.5 px-4 text-xs text-slate-600 dark:text-slate-400 whitespace-nowrap">
                                  {ch.topic}
                                </td>
                                <td className="py-2.5 px-4 text-right font-mono tabular-nums text-xs text-slate-800 dark:text-slate-200 whitespace-nowrap">
                                  {ch.completedExercises} / {ch.totalExercises}
                                </td>
                                <td className="py-2.5 px-4 text-right font-mono tabular-nums text-xs text-slate-800 dark:text-slate-200 whitespace-nowrap">
                                  {pct.toFixed(1)}%
                                </td>
                                <td className="py-2.5 px-4 text-right font-mono tabular-nums text-xs text-slate-700 dark:text-slate-300 whitespace-nowrap">
                                  {ch.masteryRating}%
                                </td>
                                <td className="py-2.5 px-4 text-right whitespace-nowrap">
                                  <div className="inline-flex items-center gap-1">
                                    <button
                                      type="button"
                                      onClick={() => handleStepExercises(ch.id, -1)}
                                      disabled={ch.completedExercises <= 0}
                                      aria-label={`Decrease completed exercises for ${ch.title}`}
                                      className="pro-btn p-1 rounded border border-slate-200 dark:border-slate-700 text-slate-600 dark:text-slate-300 hover:bg-slate-100 dark:hover:bg-slate-800 disabled:opacity-40"
                                    >
                                      <Minus className="w-3 h-3" aria-hidden="true" />
                                    </button>
                                    <button
                                      type="button"
                                      onClick={() => handleStepExercises(ch.id, 1)}
                                      disabled={ch.completedExercises >= ch.totalExercises}
                                      aria-label={`Increase completed exercises for ${ch.title}`}
                                      className="pro-btn px-2 py-1 text-xs font-medium rounded border border-indigo-200 dark:border-indigo-800/80 bg-indigo-50 dark:bg-indigo-950/60 text-indigo-700 dark:text-indigo-300 hover:bg-indigo-100 dark:hover:bg-indigo-900/60 disabled:opacity-40"
                                    >
                                      +1
                                    </button>
                                    <button
                                      type="button"
                                      onClick={() => {
                                        setEditingChapter(ch);
                                        setChapterModalOpen(true);
                                      }}
                                      aria-label={`Edit ${ch.title}`}
                                      className="pro-btn p-1 rounded border border-slate-200 dark:border-slate-700 text-slate-600 dark:text-slate-300 hover:bg-slate-100 dark:hover:bg-slate-800"
                                    >
                                      <Pencil className="w-3 h-3" aria-hidden="true" />
                                    </button>
                                    <button
                                      type="button"
                                      onClick={() => setChapterToDelete(ch)}
                                      aria-label={`Delete ${ch.title}`}
                                      className="pro-btn p-1 rounded border border-slate-200 dark:border-slate-700 text-rose-600 dark:text-rose-400 hover:bg-rose-50 dark:hover:bg-rose-950/40"
                                    >
                                      <Trash2 className="w-3 h-3" aria-hidden="true" />
                                    </button>
                                  </div>
                                </td>
                              </tr>
                            );
                          })}
                        </tbody>
                      </table>
                    </div>
                  </section>
                </>
              )}
            </div>
          )}

          {activeTab === 'syllabus' && (
            <SyllabusView
              chapters={chapters}
              onAddChapter={() => {
                setEditingChapter(null);
                setChapterModalOpen(true);
              }}
              onEditChapter={(ch) => {
                setEditingChapter(ch);
                setChapterModalOpen(true);
              }}
              onRequestDeleteChapter={(ch) => setChapterToDelete(ch)}
              onStepExercises={handleStepExercises}
              onQuickLogSession={(chId) => {
                setLogDefaultChapterId(chId);
                setLogModalOpen(true);
              }}
            />
          )}

          {activeTab === 'analytics' && (
            <AnalyticsView
              profile={profile}
              chapters={chapters}
              logs={logs}
              metrics={metrics}
              trendPoints={trendPoints}
              timeframe={timeframe}
              onTimeframeChange={setTimeframe}
              onExportCsv={handleExportCsv}
              onExportPdf={handleExportPdf}
              onOpenLogModal={() => {
                setLogDefaultChapterId(undefined);
                setLogModalOpen(true);
              }}
              onDeleteLog={handleDeleteLog}
            />
          )}

          {activeTab === 'workspace' && (
            <WorkspacePanel
              user={user}
              accessToken={accessToken}
              cloudOnline={cloudOnline}
              isLoggingIn={isLoggingIn}
              onGoogleLogin={handleGoogleLogin}
              onSignOut={handleSignOut}
              profile={profile}
              chapters={chapters}
              metrics={metrics}
            />
          )}

          {activeTab === 'coach' && (
            <AiCoachView
              messages={messages}
              onAppendMessages={handleAppendMessages}
              onClearMessages={() => setMessages([])}
              profile={profile}
              chapters={chapters}
              metrics={metrics}
            />
          )}
          </div>
        </main>
      </div>

      {/* Modals */}
      <ChapterModal
        open={chapterModalOpen}
        initialChapter={editingChapter}
        nextOrder={chapters.length}
        onSave={handleSaveChapter}
        onClose={() => {
          setChapterModalOpen(false);
          setEditingChapter(null);
        }}
      />

      <StudyLogModal
        open={logModalOpen}
        chapters={chapters}
        defaultChapterId={logDefaultChapterId}
        onSave={handleSaveStudyLog}
        onClose={() => setLogModalOpen(false)}
      />

      <ConfirmDialog
        open={Boolean(chapterToDelete)}
        title="Delete chapter from syllabus?"
        description={`Are you sure you want to remove "${chapterToDelete?.title ?? ''}"? Your historical study logs will remain, and syllabus totals will recalculate immediately.`}
        confirmLabel="Delete Chapter"
        tone="danger"
        onConfirm={handleConfirmDeleteChapter}
        onCancel={() => setChapterToDelete(null)}
      />

      <CourseSettingsModal
        open={courseSettingsOpen}
        profile={profile}
        hasData={chapters.length > 0 || logs.length > 0}
        onSave={handleSaveCourseSettings}
        onRequestClearAll={() => setClearAllConfirmOpen(true)}
        onClose={() => setCourseSettingsOpen(false)}
      />

      <ConfirmDialog
        open={clearAllConfirmOpen}
        title="Clear all chapters and study logs?"
        description="This will remove all chapters, exercise counts, study logs, and AI coach messages so you can start completely fresh."
        confirmLabel="Clear All Data"
        tone="danger"
        onConfirm={handleClearAllData}
        onCancel={() => setClearAllConfirmOpen(false)}
      />
    </div>
  );
}
