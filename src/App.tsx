import React, { useCallback, useEffect, useMemo, useState } from 'react';
import {
  BarChart3,
  BookOpen,
  Download,
  Layers,
  LayoutDashboard,
  Menu,
  Moon,
  Plus,
  Settings,
  Sun,
  X,
} from 'lucide-react';
import type {
  ActiveTab,
  CourseProfile,
  DailyProgressRecord,
  DailyQuote,
  FlashcardStatus,
  FormulaFlashcard,
  MathChapter,
  MathExercise,
  StudyLog,
} from './types/math';
import {
  buildCsvReport,
  buildTrendSeries,
  calculateCourseMetrics,
  computeStreakSummary,
  deriveChapterStatus,
  getDailyMathQuote,
} from './utils/mathMetrics';
import { createInitialStudyLogs, DEFAULT_PROFILE, INITIAL_CHAPTERS, INITIAL_EXERCISES } from './utils/seedData';
import { exportProgressPdf } from './utils/pdfExport';
import { QuoteBanner } from './components/QuoteBanner';
import { CondensedStatsAndStreak } from './components/CondensedStatsAndStreak';
import { ExerciseBanners } from './components/ExerciseBanners';
import { ExerciseModal } from './components/ExerciseModal';
import { ExerciseDetailModal, type DailyExerciseQuestionsInput } from './components/ExerciseDetailModal';
import { SyllabusView } from './components/SyllabusView';
import { AnalyticsView } from './components/AnalyticsView';
import { FlashcardsView } from './components/FlashcardsView';
import { ChapterModal } from './components/ChapterModal';
import { StudyLogModal } from './components/StudyLogModal';
import { ConfirmDialog } from './components/ConfirmDialog';
import { CourseSettingsModal } from './components/CourseSettingsModal';
import { MathTrackLogo } from './components/MathTrackLogo';
import { ScrollReveal } from './components/ScrollReveal';

const STORAGE_KEY = 'mathtrack_state_v2';

interface LocalState {
  profile: CourseProfile;
  chapters: MathChapter[];
  exercises: MathExercise[];
  logs: StudyLog[];
  dailyRecords: DailyProgressRecord[];
  flashcards: FormulaFlashcard[];
}

function loadInitialLocalState(): LocalState {
  try {
    const raw = localStorage.getItem(STORAGE_KEY);
    if (raw) {
      const parsed = JSON.parse(raw) as Record<string, unknown>;
      const rawProfile = parsed.profile as Record<string, unknown> | undefined;
      if (rawProfile && Array.isArray(parsed.chapters) && Array.isArray(parsed.logs)) {
        const profile: CourseProfile = {
          ...DEFAULT_PROFILE,
          courseTitle: typeof rawProfile.courseTitle === 'string' ? rawProfile.courseTitle : DEFAULT_PROFILE.courseTitle,
          dailyQuestionGoal: Number(rawProfile.dailyQuestionGoal ?? rawProfile.dailyExerciseGoal ?? DEFAULT_PROFILE.dailyQuestionGoal),
          targetCompletionDate:
            typeof rawProfile.targetCompletionDate === 'string'
              ? rawProfile.targetCompletionDate
              : DEFAULT_PROFILE.targetCompletionDate,
          theme: rawProfile.theme === 'dark' ? 'dark' : 'light',
        };
        const chapters: MathChapter[] = (parsed.chapters as Array<Record<string, unknown>>).map((ch) => ({
          id: String(ch.id ?? ''),
          order: Number(ch.order ?? 0),
          title: String(ch.title ?? ''),
          topic: String(ch.topic ?? 'Mathematics'),
          totalQuestions: Number(ch.totalQuestions ?? ch.totalExercises ?? 1),
          completedQuestions: Number(ch.completedQuestions ?? ch.completedExercises ?? 0),
          masteryRating: Number(ch.masteryRating ?? 0),
          status:
            ch.status === 'completed' || ch.status === 'in_progress'
              ? ch.status
              : deriveChapterStatus(
                  Number(ch.completedQuestions ?? ch.completedExercises ?? 0),
                  Number(ch.totalQuestions ?? ch.totalExercises ?? 1),
                ),
          targetDate: String(ch.targetDate ?? DEFAULT_PROFILE.targetCompletionDate),
          notes: String(ch.notes ?? ''),
        }));
        const exercises: MathExercise[] = Array.isArray(parsed.exercises)
          ? (parsed.exercises as Array<Record<string, unknown>>).map((ex) => ({
              id: String(ex.id ?? ''),
              order: Number(ex.order ?? 0),
              title: String(ex.title ?? ''),
              topic: String(ex.topic ?? 'Mathematics'),
              chapterId: typeof ex.chapterId === 'string' && ex.chapterId ? ex.chapterId : undefined,
              totalQuestions: Number(ex.totalQuestions ?? 1),
              completedQuestions: Number(ex.completedQuestions ?? 0),
              masteryRating: Number(ex.masteryRating ?? 0),
              status:
                ex.status === 'completed' || ex.status === 'in_progress'
                  ? ex.status
                  : deriveChapterStatus(Number(ex.completedQuestions ?? 0), Number(ex.totalQuestions ?? 1)),
              targetDate: String(ex.targetDate ?? DEFAULT_PROFILE.targetCompletionDate),
              notes: String(ex.notes ?? ''),
            }))
          : [];
        const logs: StudyLog[] = (parsed.logs as Array<Record<string, unknown>>).map((log) => ({
          id: String(log.id ?? ''),
          chapterId: String(log.chapterId ?? ''),
          chapterTitle: String(log.chapterTitle ?? ''),
          exerciseId: typeof log.exerciseId === 'string' && log.exerciseId ? log.exerciseId : undefined,
          exerciseTitle: typeof log.exerciseTitle === 'string' && log.exerciseTitle ? log.exerciseTitle : undefined,
          date: String(log.date ?? ''),
          questionsCompleted: Number(log.questionsCompleted ?? log.exercisesCompleted ?? 0),
          accuracyPct: Number(log.accuracyPct ?? 0),
          minutesSpent: Number(log.minutesSpent ?? 0),
          notes: String(log.notes ?? ''),
        }));
        const dailyRecords: DailyProgressRecord[] = Array.isArray(parsed.dailyRecords)
          ? (parsed.dailyRecords as Array<Record<string, unknown>>).map((rec) => ({
              date: String(rec.date ?? ''),
              questionsSolved: Number(rec.questionsSolved ?? rec.exercisesSolved ?? 0),
              minutesSpent: Number(rec.minutesSpent ?? 0),
              goalTarget: Number(rec.goalTarget ?? profile.dailyQuestionGoal),
              goalMet: Boolean(rec.goalMet),
              checkedIn: Boolean(rec.checkedIn),
              focusTopic: String(rec.focusTopic ?? ''),
              reflection: String(rec.reflection ?? ''),
              updatedAt: typeof rec.updatedAt === 'string' ? rec.updatedAt : undefined,
            }))
          : [];
        return {
          profile,
          chapters,
          exercises,
          logs,
          dailyRecords,
          flashcards: Array.isArray(parsed.flashcards) ? (parsed.flashcards as FormulaFlashcard[]) : [],
        };
      }
    }
  } catch {
    // Fall back to deterministic seed data
  }
  return {
    profile: DEFAULT_PROFILE,
    chapters: INITIAL_CHAPTERS,
    exercises: INITIAL_EXERCISES,
    logs: createInitialStudyLogs(),
    dailyRecords: [],
    flashcards: [],
  };
}

const NAV_ITEMS: Array<{ id: ActiveTab; label: string; icon: React.ComponentType<{ className?: string }> }> = [
  { id: 'overview', label: 'Overview', icon: LayoutDashboard },
  { id: 'syllabus', label: 'Chapters', icon: BookOpen },
  { id: 'analytics', label: 'Trends & Reports', icon: BarChart3 },
  { id: 'flashcards', label: 'Flashcards', icon: Layers },
];

export default function App() {
  const initialState = useMemo(() => loadInitialLocalState(), []);
  const [profile, setProfile] = useState<CourseProfile>(initialState.profile);
  const [chapters, setChapters] = useState<MathChapter[]>(initialState.chapters);
  const [exercises, setExercises] = useState<MathExercise[]>(initialState.exercises);
  const [logs, setLogs] = useState<StudyLog[]>(initialState.logs);
  const [dailyRecords, setDailyRecords] = useState<DailyProgressRecord[]>(initialState.dailyRecords);
  const [flashcards, setFlashcards] = useState<FormulaFlashcard[]>(initialState.flashcards);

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
  const [exerciseModalOpen, setExerciseModalOpen] = useState(false);
  const [editingExercise, setEditingExercise] = useState<MathExercise | null>(null);
  const [selectedExerciseId, setSelectedExerciseId] = useState<string | null>(null);
  const [exerciseToDelete, setExerciseToDelete] = useState<MathExercise | null>(null);
  const [logModalOpen, setLogModalOpen] = useState(false);
  const [logDefaultChapterId, setLogDefaultChapterId] = useState<string | undefined>(undefined);
  const [logDefaultExerciseId, setLogDefaultExerciseId] = useState<string | undefined>(undefined);
  const [chapterToDelete, setChapterToDelete] = useState<MathChapter | null>(null);
  const [courseSettingsOpen, setCourseSettingsOpen] = useState(false);
  const [clearAllConfirmOpen, setClearAllConfirmOpen] = useState(false);
  const [scrollProgress, setScrollProgress] = useState(0);
  const [isScrolled, setIsScrolled] = useState(false);

  // Sync dark mode class on <html>
  useEffect(() => {
    const root = document.documentElement;
    if (profile.theme === 'dark') {
      root.classList.add('dark');
    } else {
      root.classList.remove('dark');
    }
  }, [profile.theme]);

  // Smooth scroll progress & sticky header state
  useEffect(() => {
    let rafId = 0;
    const updateScroll = () => {
      rafId = 0;
      const scrollTop = window.scrollY || document.documentElement.scrollTop || 0;
      const docHeight = document.documentElement.scrollHeight - window.innerHeight;
      setIsScrolled(scrollTop > 8);
      setScrollProgress(docHeight > 0 ? Math.min(1, Math.max(0, scrollTop / docHeight)) : 0);
    };

    const onScroll = () => {
      if (!rafId) {
        rafId = requestAnimationFrame(updateScroll);
      }
    };

    updateScroll();
    window.addEventListener('scroll', onScroll, { passive: true });
    window.addEventListener('resize', onScroll, { passive: true });
    return () => {
      if (rafId) cancelAnimationFrame(rafId);
      window.removeEventListener('scroll', onScroll);
      window.removeEventListener('resize', onScroll);
    };
  }, [activeTab, chapters.length, exercises.length, flashcards.length]);

  // Persist local state
  useEffect(() => {
    try {
      const payload: LocalState = { profile, chapters, exercises, logs, dailyRecords, flashcards };
      localStorage.setItem(STORAGE_KEY, JSON.stringify(payload));
    } catch {
      // Ignore storage quota errors
    }
  }, [profile, chapters, exercises, logs, dailyRecords, flashcards]);

  const metrics = useMemo(
    () => calculateCourseMetrics(chapters, logs, profile.dailyQuestionGoal, todayIso, dailyRecords, exercises),
    [chapters, logs, profile.dailyQuestionGoal, todayIso, dailyRecords, exercises],
  );

  const streakSummary = useMemo(
    () => computeStreakSummary(logs, dailyRecords, profile.dailyQuestionGoal, todayIso),
    [logs, dailyRecords, profile.dailyQuestionGoal, todayIso],
  );

  const trendPoints = useMemo(() => {
    const limit = timeframe === '7d' ? 7 : timeframe === '14d' ? 14 : 365;
    return buildTrendSeries(chapters, logs, limit, dailyRecords, exercises);
  }, [chapters, logs, timeframe, dailyRecords, exercises]);

  const currentTopic = useMemo(() => {
    const activeEx = exercises.find((e) => e.status === 'in_progress') ?? exercises[0];
    if (activeEx) return activeEx.topic;
    const active = chapters.find((c) => c.status === 'in_progress') ?? chapters[0];
    return active?.topic ?? 'Mathematics';
  }, [exercises, chapters]);

  const selectedExercise = useMemo(
    () => exercises.find((e) => e.id === selectedExerciseId) ?? null,
    [exercises, selectedExerciseId],
  );

  const handleToggleTheme = useCallback(() => {
    setProfile((prev) => ({
      ...prev,
      theme: prev.theme === 'dark' ? 'light' : 'dark',
    }));
  }, []);

  const handleUpdateDailyGoal = useCallback((nextGoal: number) => {
    setProfile((prev) => ({ ...prev, dailyQuestionGoal: nextGoal }));
  }, []);

  const handleSaveCourseSettings = useCallback((updated: CourseProfile) => {
    setProfile(updated);
  }, []);

  const handleClearAllData = useCallback(() => {
    const resetProfile: CourseProfile = {
      ...DEFAULT_PROFILE,
      theme: profile.theme,
    };
    setChapters([]);
    setExercises([]);
    setLogs([]);
    setDailyRecords([]);
    setFlashcards([]);
    setSelectedExerciseId(null);
    setProfile(resetProfile);
    setClearAllConfirmOpen(false);
  }, [profile.theme]);

  const handleSaveDailyProgress = useCallback((record: DailyProgressRecord) => {
    setDailyRecords((prev) => {
      const filtered = prev.filter((r) => r.date !== record.date);
      return [record, ...filtered].sort((a, b) => b.date.localeCompare(a.date));
    });
  }, []);

  const handleSaveChapter = useCallback(
    (
      chapter: MathChapter,
      isNew: boolean,
      selectedExerciseIds: string[],
      newExercises: MathExercise[],
    ) => {
      setChapters((prev) => {
        if (isNew) {
          return [...prev, chapter];
        }
        return prev.map((c) => (c.id === chapter.id ? chapter : c));
      });

      const selectedSet = new Set(selectedExerciseIds);
      setExercises((prev) => {
        const updated = prev.map((ex) => {
          if (selectedSet.has(ex.id)) {
            return { ...ex, chapterId: chapter.id };
          }
          if (ex.chapterId === chapter.id) {
            return { ...ex, chapterId: undefined };
          }
          return ex;
        });
        return newExercises.length > 0 ? [...updated, ...newExercises] : updated;
      });

      if (!isNew) {
        setLogs((prev) =>
          prev.map((l) => (l.chapterId === chapter.id ? { ...l, chapterTitle: chapter.title } : l)),
        );
      }
    },
    [],
  );

  const handleStepQuestions = useCallback(
    (chapterId: string, delta: number) => {
      const linked = exercises
        .filter((ex) => ex.chapterId === chapterId)
        .sort((a, b) => a.order - b.order);

      if (linked.length > 0) {
        const targetChapter = chapters.find((ch) => ch.id === chapterId);
        const targetEx =
          delta > 0
            ? linked.find((ex) => ex.completedQuestions < ex.totalQuestions)
            : [...linked].reverse().find((ex) => ex.completedQuestions > 0);

        if (!targetEx) return;

        setExercises((prev) =>
          prev.map((ex) => {
            if (ex.id !== targetEx.id) return ex;
            const nextCompleted = Math.max(0, Math.min(ex.totalQuestions, ex.completedQuestions + delta));
            return {
              ...ex,
              completedQuestions: nextCompleted,
              status: deriveChapterStatus(nextCompleted, ex.totalQuestions),
            };
          }),
        );

        if (delta > 0) {
          const quickLog: StudyLog = {
            id: `log_${Date.now().toString(36)}_${Math.random().toString(36).slice(2, 6)}`,
            chapterId,
            chapterTitle: targetChapter?.title ?? '',
            exerciseId: targetEx.id,
            exerciseTitle: targetEx.title,
            date: todayIso,
            questionsCompleted: delta,
            accuracyPct: targetEx.masteryRating > 0 ? targetEx.masteryRating : 85,
            minutesSpent: 15,
            notes: 'Quick question check-off',
          };
          setLogs((prev) => [quickLog, ...prev]);
        }
        return;
      }

      let updatedChapter: MathChapter | null = null;
      setChapters((prev) =>
        prev.map((ch) => {
          if (ch.id !== chapterId) return ch;
          const nextCompleted = Math.max(0, Math.min(ch.totalQuestions, ch.completedQuestions + delta));
          updatedChapter = {
            ...ch,
            completedQuestions: nextCompleted,
            status: deriveChapterStatus(nextCompleted, ch.totalQuestions),
          };
          return updatedChapter;
        }),
      );

      // When incrementing positively, also update today's trend point smoothly
      if (delta > 0 && updatedChapter) {
        const ch = updatedChapter as MathChapter;
        const quickLog: StudyLog = {
          id: `log_${Date.now().toString(36)}_${Math.random().toString(36).slice(2, 6)}`,
          chapterId: ch.id,
          chapterTitle: ch.title,
          date: todayIso,
          questionsCompleted: delta,
          accuracyPct: ch.masteryRating > 0 ? ch.masteryRating : 85,
          minutesSpent: 15,
          notes: 'Quick question check-off',
        };
        setLogs((prev) => [quickLog, ...prev]);
      }
    },
    [exercises, chapters, todayIso],
  );

  const handleSaveExercise = useCallback((exercise: MathExercise, isNew: boolean) => {
    setExercises((prev) => {
      if (isNew) {
        return [...prev, exercise];
      }
      return prev.map((ex) => (ex.id === exercise.id ? exercise : ex));
    });
    if (!isNew) {
      setLogs((prev) =>
        prev.map((l) => (l.exerciseId === exercise.id ? { ...l, exerciseTitle: exercise.title } : l)),
      );
    }
  }, []);

  const handleConfirmDeleteExercise = useCallback(() => {
    if (!exerciseToDelete) return;
    const idToDelete = exerciseToDelete.id;
    setExercises((prev) => prev.filter((ex) => ex.id !== idToDelete));
    if (selectedExerciseId === idToDelete) {
      setSelectedExerciseId(null);
    }
    setExerciseToDelete(null);
  }, [exerciseToDelete, selectedExerciseId]);

  const handleAddDailyExerciseQuestions = useCallback(
    (exerciseId: string, input: DailyExerciseQuestionsInput) => {
      const targetExercise = exercises.find((ex) => ex.id === exerciseId);
      if (!targetExercise) return;

      const linkedChapter = targetExercise.chapterId
        ? chapters.find((ch) => ch.id === targetExercise.chapterId)
        : undefined;

      setExercises((prev) =>
        prev.map((ex) => {
          if (ex.id !== exerciseId) return ex;
          const nextCompleted = Math.min(ex.totalQuestions, ex.completedQuestions + input.questionsCompleted);
          const nextMastery =
            ex.masteryRating > 0
              ? Math.round(ex.masteryRating * 0.65 + input.accuracyPct * 0.35)
              : input.accuracyPct;
          return {
            ...ex,
            completedQuestions: nextCompleted,
            masteryRating: nextMastery,
            status: deriveChapterStatus(nextCompleted, ex.totalQuestions),
          };
        }),
      );

      const newLog: StudyLog = {
        id: `log_${Date.now().toString(36)}_${Math.random().toString(36).slice(2, 6)}`,
        chapterId: linkedChapter?.id ?? '',
        chapterTitle: linkedChapter?.title ?? '',
        exerciseId: targetExercise.id,
        exerciseTitle: targetExercise.title,
        date: input.date,
        questionsCompleted: input.questionsCompleted,
        accuracyPct: input.accuracyPct,
        minutesSpent: input.minutesSpent,
        notes: input.notes,
      };
      setLogs((prev) => [newLog, ...prev]);

      // Keep any pre-existing manual daily progress record in sync so daily qs accumulate
      setDailyRecords((prev) =>
        prev.map((rec) => {
          if (rec.date !== input.date) return rec;
          const nextQs = rec.questionsSolved + input.questionsCompleted;
          const nextMins = rec.minutesSpent + input.minutesSpent;
          return {
            ...rec,
            questionsSolved: nextQs,
            minutesSpent: nextMins,
            goalMet: nextQs >= rec.goalTarget,
            checkedIn: true,
            updatedAt: new Date().toISOString(),
          };
        }),
      );
    },
    [exercises, chapters],
  );

  const handleConfirmDeleteChapter = useCallback(() => {
    if (!chapterToDelete) return;
    const idToDelete = chapterToDelete.id;
    setChapters((prev) => prev.filter((c) => c.id !== idToDelete));
    setExercises((prev) =>
      prev.map((ex) => (ex.chapterId === idToDelete ? { ...ex, chapterId: undefined } : ex)),
    );
    setChapterToDelete(null);
  }, [chapterToDelete]);

  const handleSaveStudyLog = useCallback((log: StudyLog) => {
    setLogs((prev) => [log, ...prev]);

    if (log.questionsCompleted > 0 && log.exerciseId) {
      setExercises((prev) =>
        prev.map((ex) => {
          if (ex.id !== log.exerciseId) return ex;
          const nextCompleted = Math.min(ex.totalQuestions, ex.completedQuestions + log.questionsCompleted);
          const nextMastery =
            ex.masteryRating > 0
              ? Math.round(ex.masteryRating * 0.65 + log.accuracyPct * 0.35)
              : log.accuracyPct;
          return {
            ...ex,
            completedQuestions: nextCompleted,
            masteryRating: nextMastery,
            status: deriveChapterStatus(nextCompleted, ex.totalQuestions),
          };
        }),
      );
    } else if (log.questionsCompleted > 0 && log.chapterId) {
      setChapters((prev) =>
        prev.map((ch) => {
          if (ch.id !== log.chapterId) return ch;
          const nextCompleted = Math.min(ch.totalQuestions, ch.completedQuestions + log.questionsCompleted);
          const nextMastery =
            ch.masteryRating > 0
              ? Math.round(ch.masteryRating * 0.65 + log.accuracyPct * 0.35)
              : log.accuracyPct;
          return {
            ...ch,
            completedQuestions: nextCompleted,
            masteryRating: nextMastery,
            status: deriveChapterStatus(nextCompleted, ch.totalQuestions),
          };
        }),
      );
    }
  }, []);

  const handleDeleteLog = useCallback((logId: string) => {
    setLogs((prev) => prev.filter((l) => l.id !== logId));
  }, []);

  const handleSaveFlashcard = useCallback((card: FormulaFlashcard, isNew: boolean) => {
    setFlashcards((prev) => {
      if (isNew) {
        return [card, ...prev];
      }
      return prev.map((c) => (c.id === card.id ? card : c));
    });
  }, []);

  const handleDeleteFlashcard = useCallback((id: string) => {
    setFlashcards((prev) => prev.filter((c) => c.id !== id));
  }, []);

  const handleUpdateFlashcardStatus = useCallback(
    (id: string, status: FlashcardStatus, incrementReview = false) => {
      const nowIso = new Date().toISOString();
      setFlashcards((prev) =>
        prev.map((c) =>
          c.id === id
            ? {
                ...c,
                status,
                reviewCount: incrementReview ? c.reviewCount + 1 : c.reviewCount,
                updatedAt: nowIso,
              }
            : c,
        ),
      );
    },
    [],
  );

  const handleExportCsv = useCallback(() => {
    const csv = buildCsvReport(profile, chapters, logs, metrics, exercises);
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
  }, [profile, chapters, logs, metrics, exercises, todayIso]);

  const handleExportPdf = useCallback(() => {
    exportProgressPdf(profile, chapters, logs, metrics, exercises);
  }, [profile, chapters, logs, metrics, exercises]);

  const activeNavTitle = NAV_ITEMS.find((i) => i.id === activeTab)?.label ?? 'Overview';

  return (
    <div className="min-h-screen flex bg-[#F8FAFC] dark:bg-[#090D16] text-slate-900 dark:text-slate-100">
      {/* Desktop Sidebar */}
      <aside className="hidden lg:flex lg:flex-col lg:w-64 lg:shrink-0 lg:sticky lg:top-0 lg:h-screen border-r border-slate-200/90 dark:border-slate-800/90 bg-white dark:bg-[#101726]">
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

        <div className="p-4 border-t border-slate-200/80 dark:border-slate-800/80">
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
            <nav className="p-3 space-y-1">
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
          </aside>
        </div>
      )}

      {/* Main Content Shell */}
      <div className="flex-1 min-w-0 flex flex-col">
        {/* Top Bar Contract */}
        <header
          className={`sticky top-0 z-30 h-16 px-4 sm:px-8 border-b border-slate-200/80 dark:border-slate-800/80 bg-white/90 dark:bg-[#101726]/90 backdrop-blur-md flex items-center justify-between gap-4 transition-shadow duration-200 ${
            isScrolled ? 'shadow-sm dark:shadow-slate-950/60' : ''
          }`}
        >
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

            {(exercises.length > 0 || chapters.length > 0) && (
              <button
                type="button"
                onClick={() => {
                  setLogDefaultChapterId(undefined);
                  setLogDefaultExerciseId(undefined);
                  setLogModalOpen(true);
                }}
                className="pro-btn inline-flex items-center gap-1.5 px-4 py-2 text-xs font-medium bg-indigo-600 hover:bg-indigo-700 text-white rounded-lg shadow-xs whitespace-nowrap shrink-0"
              >
                <Plus className="w-3.5 h-3.5" aria-hidden="true" />
                Log Session
              </button>
            )}
          </div>

          <div
            aria-hidden="true"
            className="scroll-progress-bar absolute left-0 right-0 bottom-0 h-[2px] bg-indigo-600 dark:bg-indigo-400 pointer-events-none"
            style={{ transform: `scaleX(${scrollProgress})` }}
          />
        </header>

        {/* Viewport Body */}
        <main className="flex-1 p-4 sm:p-8 max-w-[1240px] w-full mx-auto space-y-6">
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
                          {metrics.totalExercises} Exercises <span aria-hidden="true">·</span>{' '}
                          Target <span className="font-mono">{profile.targetCompletionDate}</span>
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

                      {(exercises.length > 0 || chapters.length > 0 || logs.length > 0) && (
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
                          setEditingExercise(null);
                          setExerciseModalOpen(true);
                        }}
                        className="pro-btn inline-flex items-center gap-1.5 px-3.5 py-2 text-xs font-medium bg-slate-900 dark:bg-slate-100 text-white dark:text-slate-900 rounded-lg hover:opacity-90 whitespace-nowrap"
                      >
                        <Plus className="w-3.5 h-3.5" aria-hidden="true" />
                        Add Exercise
                      </button>
                    </div>
                  </div>

                  {/* Daily Motivation Quote */}
                  <ScrollReveal variant="up" delayMs={30}>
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
                  </ScrollReveal>

                  {/* Overall Streak & Condensed Compiled Stats */}
                  <ScrollReveal variant="up" delayMs={50}>
                    <CondensedStatsAndStreak
                      metrics={metrics}
                      streak={streakSummary}
                      dailyGoal={profile.dailyQuestionGoal}
                      todayIso={todayIso}
                      dailyRecords={dailyRecords}
                      onUpdateGoal={handleUpdateDailyGoal}
                      onSaveDailyProgress={handleSaveDailyProgress}
                    />
                  </ScrollReveal>

                  {/* Clickable Exercise Banners */}
                  <ExerciseBanners
                    exercises={exercises}
                    chapters={chapters}
                    onAddExercise={() => {
                      setEditingExercise(null);
                      setExerciseModalOpen(true);
                    }}
                    onEditExercise={(ex) => {
                      setEditingExercise(ex);
                      setExerciseModalOpen(true);
                    }}
                    onSelectExercise={(ex) => setSelectedExerciseId(ex.id)}
                  />
                </div>
              )}

              {activeTab === 'syllabus' && (
                <SyllabusView
                  chapters={chapters}
                  exercises={exercises}
                  onAddChapter={() => {
                    setEditingChapter(null);
                    setChapterModalOpen(true);
                  }}
                  onEditChapter={(ch) => {
                    setEditingChapter(ch);
                    setChapterModalOpen(true);
                  }}
                  onRequestDeleteChapter={(ch) => setChapterToDelete(ch)}
                  onStepQuestions={handleStepQuestions}
                  onQuickLogSession={(chId) => {
                    const firstIncomplete =
                      exercises.find(
                        (ex) => ex.chapterId === chId && ex.completedQuestions < ex.totalQuestions,
                      ) ?? exercises.find((ex) => ex.chapterId === chId);
                    setLogDefaultChapterId(chId);
                    setLogDefaultExerciseId(firstIncomplete?.id);
                    setLogModalOpen(true);
                  }}
                />
              )}

              {activeTab === 'analytics' && (
                <AnalyticsView
                  profile={profile}
                  chapters={chapters}
                  exercises={exercises}
                  logs={logs}
                  metrics={metrics}
                  trendPoints={trendPoints}
                  timeframe={timeframe}
                  onTimeframeChange={setTimeframe}
                  onExportCsv={handleExportCsv}
                  onExportPdf={handleExportPdf}
                  onOpenLogModal={() => {
                    setLogDefaultChapterId(undefined);
                    setLogDefaultExerciseId(undefined);
                    setLogModalOpen(true);
                  }}
                  onDeleteLog={handleDeleteLog}
                />
              )}

              {activeTab === 'flashcards' && (
                <FlashcardsView
                  flashcards={flashcards}
                  chapters={chapters}
                  onSaveFlashcard={handleSaveFlashcard}
                  onDeleteFlashcard={handleDeleteFlashcard}
                  onUpdateFlashcardStatus={handleUpdateFlashcardStatus}
                />
              )}
          </div>
        </main>
      </div>

      {/* Modals */}
      <ExerciseModal
        open={exerciseModalOpen}
        initialExercise={editingExercise}
        chapters={chapters}
        nextOrder={exercises.length}
        onSave={handleSaveExercise}
        onClose={() => {
          setExerciseModalOpen(false);
          setEditingExercise(null);
        }}
      />

      <ExerciseDetailModal
        open={Boolean(selectedExercise)}
        exercise={selectedExercise}
        chapters={chapters}
        logs={logs}
        todayIso={todayIso}
        onAddDailyQuestions={handleAddDailyExerciseQuestions}
        onEditExercise={(ex) => {
          setEditingExercise(ex);
          setExerciseModalOpen(true);
        }}
        onRequestDeleteExercise={(ex) => setExerciseToDelete(ex)}
        onDeleteLog={handleDeleteLog}
        onClose={() => setSelectedExerciseId(null)}
      />

      <ConfirmDialog
        open={Boolean(exerciseToDelete)}
        title="Delete exercise?"
        description={`Are you sure you want to remove "${exerciseToDelete?.title ?? ''}"? Compiled totals will recalculate immediately.`}
        confirmLabel="Delete Exercise"
        tone="danger"
        onConfirm={handleConfirmDeleteExercise}
        onCancel={() => setExerciseToDelete(null)}
      />

      <ChapterModal
        open={chapterModalOpen}
        initialChapter={editingChapter}
        chapters={chapters}
        exercises={exercises}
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
        exercises={exercises}
        defaultChapterId={logDefaultChapterId}
        defaultExerciseId={logDefaultExerciseId}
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
        hasData={exercises.length > 0 || chapters.length > 0 || logs.length > 0 || dailyRecords.length > 0 || flashcards.length > 0}
        onSave={handleSaveCourseSettings}
        onRequestClearAll={() => setClearAllConfirmOpen(true)}
        onClose={() => setCourseSettingsOpen(false)}
      />

      <ConfirmDialog
        open={clearAllConfirmOpen}
        title="Clear all exercises, chapters, and study logs?"
        description="This will remove all exercises, chapters, question counts, study logs, daily progress records, and flashcards so you can start completely fresh."
        confirmLabel="Clear All Data"
        tone="danger"
        onConfirm={handleClearAllData}
        onCancel={() => setClearAllConfirmOpen(false)}
      />
    </div>
  );
}
