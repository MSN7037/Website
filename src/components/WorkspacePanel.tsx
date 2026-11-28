import React, { useState } from 'react';
import type { User } from 'firebase/auth';
import {
  Calendar,
  CheckSquare,
  Cloud,
  Copy,
  ExternalLink,
  FileSpreadsheet,
  FileText,
  ListChecks,
  LogOut,
  StickyNote,
} from 'lucide-react';
import type { CourseMetrics, CourseProfile, MathChapter } from '../types/math';
import {
  createChapterTask,
  createEnterpriseKeepNote,
  createMathCheckInForm,
  createMathStudyCalendarEvent,
  exportReportToGoogleDoc,
  exportSyllabusToGoogleSheet,
  fetchFormResponsesCount,
  listTaskLists,
  listTasks,
  listUpcomingCalendarEvents,
  type WorkspaceCalendarEvent,
  type WorkspaceTaskItem,
  type WorkspaceTaskList,
} from '../services/workspaceApi';
import { ConfirmDialog } from './ConfirmDialog';

interface WorkspacePanelProps {
  user: User | null;
  accessToken: string | null;
  cloudOnline: boolean;
  isLoggingIn: boolean;
  onGoogleLogin: () => Promise<void>;
  onSignOut: () => Promise<void>;
  profile: CourseProfile;
  chapters: MathChapter[];
  metrics: CourseMetrics;
}

interface PendingConfirm {
  title: string;
  description: string;
  confirmLabel: string;
  action: () => Promise<void>;
}

export const WorkspacePanel: React.FC<WorkspacePanelProps> = ({
  user,
  accessToken,
  cloudOnline,
  isLoggingIn,
  onGoogleLogin,
  onSignOut,
  profile,
  chapters,
  metrics,
}) => {
  const [statusMsg, setStatusMsg] = useState<string | null>(null);
  const [errorMsg, setErrorMsg] = useState<string | null>(null);
  const [busy, setBusy] = useState(false);
  const [pendingConfirm, setPendingConfirm] = useState<PendingConfirm | null>(null);

  // Tasks state
  const [taskLists, setTaskLists] = useState<WorkspaceTaskList[]>([]);
  const [selectedListId, setSelectedListId] = useState<string>('@default');
  const [tasks, setTasks] = useState<WorkspaceTaskItem[]>([]);
  const [selectedChapterId, setSelectedChapterId] = useState<string>(chapters[0]?.id ?? '');

  // Calendar state
  const [calendarEvents, setCalendarEvents] = useState<WorkspaceCalendarEvent[]>([]);
  const [calDate, setCalDate] = useState(new Date().toISOString().slice(0, 10));
  const [calTime, setCalTime] = useState('18:00');
  const [calMinutes, setCalMinutes] = useState('60');

  // Exports & Forms state
  const [sheetUrl, setSheetUrl] = useState<string | null>(null);
  const [docUrl, setDocUrl] = useState<string | null>(null);
  const [formResult, setFormResult] = useState<{
    formId: string;
    responderUri: string;
    responses?: number;
  } | null>(null);

  // Google Keep Note Draft
  const defaultKeepDraft = React.useMemo(() => {
    const active = chapters.filter((c) => c.status !== 'completed');
    const bullets =
      active.length > 0
        ? active
            .slice(0, 4)
            .map((c) => `[ ] ${c.title}: ${c.completedExercises}/${c.totalExercises} exercises`)
            .join('\n')
        : '[x] All chapters completed!';
    return `${profile.courseTitle} — Study Checklist (${metrics.syllabusPct}% done)\n${bullets}\nAcademic Efficiency: ${metrics.academicEfficiencyScore}% (${metrics.efficiencyBand})`;
  }, [chapters, metrics, profile.courseTitle]);

  const [keepDraft, setKeepDraft] = useState(defaultKeepDraft);
  const [copiedKeep, setCopiedKeep] = useState(false);

  const activeChapter =
    chapters.find((c) => c.id === selectedChapterId) ??
    chapters.find((c) => c.status !== 'completed') ??
    chapters[0];

  const requireToken = (): string | null => {
    if (!accessToken) {
      setErrorMsg('Please sign in with Google below to authorize Workspace actions.');
      return null;
    }
    return accessToken;
  };

  const runConfirmed = async () => {
    if (!pendingConfirm) return;
    setBusy(true);
    setErrorMsg(null);
    setStatusMsg(null);
    try {
      await pendingConfirm.action();
    } catch (err) {
      setErrorMsg(err instanceof Error ? err.message : 'Workspace request failed.');
    } finally {
      setBusy(false);
      setPendingConfirm(null);
    }
  };

  const handleLoadTasks = async () => {
    const token = requireToken();
    if (!token) return;
    setBusy(true);
    setErrorMsg(null);
    try {
      const lists = await listTaskLists(token);
      setTaskLists(lists);
      const listId = lists[0]?.id ?? '@default';
      setSelectedListId(listId);
      const items = await listTasks(token, listId);
      setTasks(items);
      setStatusMsg(`Loaded ${items.length} tasks from Google Tasks.`);
    } catch (err) {
      setErrorMsg(err instanceof Error ? err.message : 'Could not fetch Google Tasks.');
    } finally {
      setBusy(false);
    }
  };

  const handleLoadCalendar = async () => {
    const token = requireToken();
    if (!token) return;
    setBusy(true);
    setErrorMsg(null);
    try {
      const events = await listUpcomingCalendarEvents(token);
      setCalendarEvents(events);
      setStatusMsg(`Loaded ${events.length} upcoming Google Calendar events.`);
    } catch (err) {
      setErrorMsg(err instanceof Error ? err.message : 'Could not load Google Calendar events.');
    } finally {
      setBusy(false);
    }
  };

  return (
    <div className="space-y-6">
      {/* Cloud Sync & Google Account Connection Card */}
      <section className="bg-white dark:bg-[#101726] border border-slate-200 dark:border-slate-800 rounded-xl p-5 flex flex-wrap items-center justify-between gap-4">
        <div className="space-y-1">
          <div className="flex items-center gap-2">
            <Cloud className="w-4 h-4 text-indigo-600 dark:text-indigo-400" aria-hidden="true" />
            <h2 className="text-base font-semibold text-slate-900 dark:text-slate-100">
              Cross-Device Sync &amp; Google Workspace
            </h2>
          </div>
          <p className="text-xs text-slate-500 dark:text-slate-400">
            {user
              ? `Signed in as ${user.email ?? user.displayName ?? 'Google Account'} · Cloud sync ${cloudOnline ? 'connected' : 'pending'}`
              : 'Sign in with Google to sync chapters and study logs across devices and connect Google Workspace tools.'}
          </p>
        </div>

        <div className="flex items-center gap-3 shrink-0">
          {!user || !accessToken ? (
            <button
              type="button"
              onClick={onGoogleLogin}
              disabled={isLoggingIn}
              className="gsi-material-button"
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
                <span className="gsi-material-button-contents">
                  {isLoggingIn ? 'Signing in...' : user ? 'Reconnect Google Workspace' : 'Sign in with Google'}
                </span>
              </div>
            </button>
          ) : null}

          {user && (
            <button
              type="button"
              onClick={onSignOut}
              className="inline-flex items-center gap-1.5 px-3 py-2 text-xs font-medium border border-slate-200 dark:border-slate-700 text-slate-700 dark:text-slate-300 rounded-lg hover:bg-slate-50 dark:hover:bg-slate-800 transition-colors"
            >
              <LogOut className="w-3.5 h-3.5" aria-hidden="true" />
              Sign out
            </button>
          )}
        </div>
      </section>

      {(statusMsg || errorMsg) && (
        <div
          role={errorMsg ? 'alert' : 'status'}
          className={`p-3.5 rounded-xl border text-xs font-medium ${
            errorMsg
              ? 'bg-rose-50 dark:bg-rose-950/40 border-rose-200 dark:border-rose-900 text-rose-700 dark:text-rose-300'
              : 'bg-emerald-50 dark:bg-emerald-950/40 border-emerald-200 dark:border-emerald-900 text-emerald-700 dark:text-emerald-300'
          }`}
        >
          {errorMsg || statusMsg}
        </div>
      )}

      {/* Chapter Selector for Task/Form/Calendar Actions */}
      {chapters.length > 0 && (
        <div className="bg-white dark:bg-[#101726] border border-slate-200 dark:border-slate-800 rounded-xl p-4 flex flex-wrap items-center justify-between gap-4">
          <label
            htmlFor="workspace-chapter-select"
            className="text-xs font-medium text-slate-700 dark:text-slate-300"
          >
            Target Chapter for Tasks, Calendar &amp; Forms:
          </label>
          <select
            id="workspace-chapter-select"
            value={activeChapter?.id ?? ''}
            onChange={(e) => setSelectedChapterId(e.target.value)}
            className="flex-1 max-w-md px-3 py-1.5 text-sm bg-slate-50 dark:bg-slate-900 border border-slate-200 dark:border-slate-700 rounded-lg text-slate-900 dark:text-slate-100"
          >
            {chapters.map((ch) => (
              <option key={ch.id} value={ch.id}>
                {ch.title} ({ch.completedExercises}/{ch.totalExercises})
              </option>
            ))}
          </select>
        </div>
      )}

      {/* 6 Google Workspace Service Cards */}
      <div className="grid grid-cols-1 md:grid-cols-2 gap-5">
        {/* 1. Google Tasks */}
        <article className="bg-white dark:bg-[#101726] border border-slate-200 dark:border-slate-800 rounded-xl p-5 space-y-4">
          <div className="flex items-center justify-between gap-2">
            <div className="flex items-center gap-2">
              <CheckSquare className="w-4 h-4 text-indigo-600 dark:text-indigo-400" aria-hidden="true" />
              <h3 className="text-sm font-semibold text-slate-900 dark:text-slate-100">
                Google Tasks
              </h3>
            </div>
            <button
              type="button"
              onClick={handleLoadTasks}
              disabled={busy}
              className="text-xs font-medium text-indigo-600 dark:text-indigo-400 hover:underline"
            >
              Refresh Lists
            </button>
          </div>
          <p className="text-xs text-slate-500 dark:text-slate-400">
            Turn incomplete math chapters into actionable Google Tasks with due dates.
          </p>
          {taskLists.length > 0 && (
            <select
              aria-label="Select Google Task list"
              value={selectedListId}
              onChange={(e) => setSelectedListId(e.target.value)}
              className="w-full px-3 py-1.5 text-xs bg-slate-50 dark:bg-slate-900 border border-slate-200 dark:border-slate-700 rounded-lg"
            >
              {taskLists.map((tl) => (
                <option key={tl.id} value={tl.id}>
                  {tl.title}
                </option>
              ))}
            </select>
          )}
          <button
            type="button"
            disabled={busy || !activeChapter}
            onClick={() => {
              const token = requireToken();
              if (!token || !activeChapter) return;
              setPendingConfirm({
                title: 'Create task in Google Tasks?',
                description: `This will add a new task for "${activeChapter.title}" (${Math.max(0, activeChapter.totalExercises - activeChapter.completedExercises)} exercises remaining) due ${activeChapter.targetDate} to your Google Tasks list.`,
                confirmLabel: 'Create Task',
                action: async () => {
                  const created = await createChapterTask(token, selectedListId, activeChapter);
                  setTasks((prev) => [created, ...prev]);
                  setStatusMsg(`Added "${created.title}" to Google Tasks.`);
                },
              });
            }}
            className="w-full px-3.5 py-2 text-xs font-medium bg-indigo-600 hover:bg-indigo-700 text-white rounded-lg transition-colors disabled:opacity-50"
          >
            Sync Selected Chapter to Google Tasks
          </button>
          {tasks.length > 0 && (
            <ul className="space-y-1.5 pt-2 border-t border-slate-100 dark:border-slate-800 text-xs max-h-32 overflow-y-auto">
              {tasks.slice(0, 5).map((t) => (
                <li key={t.id} className="flex items-center justify-between gap-2 text-slate-700 dark:text-slate-300">
                  <span className="truncate">{t.title}</span>
                  <span className="font-mono text-[11px] text-slate-400 shrink-0">{t.status}</span>
                </li>
              ))}
            </ul>
          )}
        </article>

        {/* 2. Google Calendar */}
        <article className="bg-white dark:bg-[#101726] border border-slate-200 dark:border-slate-800 rounded-xl p-5 space-y-4">
          <div className="flex items-center justify-between gap-2">
            <div className="flex items-center gap-2">
              <Calendar className="w-4 h-4 text-indigo-600 dark:text-indigo-400" aria-hidden="true" />
              <h3 className="text-sm font-semibold text-slate-900 dark:text-slate-100">
                Google Calendar
              </h3>
            </div>
            <button
              type="button"
              onClick={handleLoadCalendar}
              disabled={busy}
              className="text-xs font-medium text-indigo-600 dark:text-indigo-400 hover:underline"
            >
              View Upcoming
            </button>
          </div>
          <p className="text-xs text-slate-500 dark:text-slate-400">
            Schedule focused mathematics problem-solving blocks directly on your primary calendar.
          </p>
          <div className="grid grid-cols-3 gap-2">
            <input
              type="date"
              aria-label="Study session date"
              value={calDate}
              onChange={(e) => setCalDate(e.target.value)}
              className="px-2 py-1.5 text-xs font-mono bg-slate-50 dark:bg-slate-900 border border-slate-200 dark:border-slate-700 rounded-lg"
            />
            <input
              type="time"
              aria-label="Study session start time"
              value={calTime}
              onChange={(e) => setCalTime(e.target.value)}
              className="px-2 py-1.5 text-xs font-mono bg-slate-50 dark:bg-slate-900 border border-slate-200 dark:border-slate-700 rounded-lg"
            />
            <input
              type="number"
              min={15}
              max={240}
              aria-label="Study duration in minutes"
              value={calMinutes}
              onChange={(e) => setCalMinutes(e.target.value)}
              className="px-2 py-1.5 text-xs font-mono bg-slate-50 dark:bg-slate-900 border border-slate-200 dark:border-slate-700 rounded-lg"
            />
          </div>
          <button
            type="button"
            disabled={busy || !activeChapter}
            onClick={() => {
              const token = requireToken();
              if (!token || !activeChapter) return;
              const mins = Math.max(15, Math.min(240, Number.parseInt(calMinutes, 10) || 60));
              setPendingConfirm({
                title: 'Schedule study session on Google Calendar?',
                description: `This will create a ${mins}-minute event "Math Study: ${activeChapter.title}" on ${calDate} at ${calTime} on your primary Google Calendar.`,
                confirmLabel: 'Create Event',
                action: async () => {
                  const ev = await createMathStudyCalendarEvent(token, {
                    summary: `Math Study: ${activeChapter.title}`,
                    description: `Topic: ${activeChapter.topic}\nProgress: ${activeChapter.completedExercises}/${activeChapter.totalExercises} exercises.`,
                    date: calDate,
                    startTime: calTime,
                    durationMinutes: mins,
                  });
                  setCalendarEvents((prev) => [ev, ...prev]);
                  setStatusMsg(`Scheduled "${ev.summary}" on Google Calendar.`);
                },
              });
            }}
            className="w-full px-3.5 py-2 text-xs font-medium bg-indigo-600 hover:bg-indigo-700 text-white rounded-lg transition-colors disabled:opacity-50"
          >
            Schedule Math Study Block
          </button>
          {calendarEvents.length > 0 && (
            <ul className="space-y-1.5 pt-2 border-t border-slate-100 dark:border-slate-800 text-xs max-h-32 overflow-y-auto">
              {calendarEvents.slice(0, 4).map((ev) => (
                <li key={ev.id} className="flex items-center justify-between gap-2 text-slate-700 dark:text-slate-300">
                  <span className="truncate">{ev.summary}</span>
                  <span className="font-mono text-[11px] text-slate-400 shrink-0">
                    {(ev.start?.dateTime ?? ev.start?.date ?? '').slice(0, 10)}
                  </span>
                </li>
              ))}
            </ul>
          )}
        </article>

        {/* 3. Google Sheets */}
        <article className="bg-white dark:bg-[#101726] border border-slate-200 dark:border-slate-800 rounded-xl p-5 space-y-4">
          <div className="flex items-center gap-2">
            <FileSpreadsheet className="w-4 h-4 text-emerald-700 dark:text-emerald-400" aria-hidden="true" />
            <h3 className="text-sm font-semibold text-slate-900 dark:text-slate-100">
              Google Sheets
            </h3>
          </div>
          <p className="text-xs text-slate-500 dark:text-slate-400">
            Create a live Google Sheets workbook with all {chapters.length} chapters, exercise counts, mastery ratings, and academic efficiency totals.
          </p>
          <button
            type="button"
            disabled={busy || chapters.length === 0}
            onClick={() => {
              const token = requireToken();
              if (!token) return;
              setPendingConfirm({
                title: 'Export syllabus to a new Google Sheet?',
                description: `This will create a new spreadsheet in your Google Drive containing ${chapters.length} chapter rows and your overall efficiency summary.`,
                confirmLabel: 'Create Google Sheet',
                action: async () => {
                  const res = await exportSyllabusToGoogleSheet(token, profile, chapters, metrics);
                  setSheetUrl(res.spreadsheetUrl);
                  setStatusMsg('Created live Google Sheet with your mathematics progress.');
                },
              });
            }}
            className="w-full px-3.5 py-2 text-xs font-medium border border-slate-200 dark:border-slate-700 text-slate-800 dark:text-slate-100 hover:bg-slate-50 dark:hover:bg-slate-800 rounded-lg transition-colors disabled:opacity-50"
          >
            Export Progress Table to Google Sheets
          </button>
          {sheetUrl && (
            <a
              href={sheetUrl}
              target="_blank"
              rel="noopener noreferrer"
              className="inline-flex items-center gap-1.5 text-xs font-medium text-indigo-600 dark:text-indigo-400 hover:underline"
            >
              Open Spreadsheet in Google Sheets <ExternalLink className="w-3.5 h-3.5" aria-hidden="true" />
            </a>
          )}
        </article>

        {/* 4. Google Docs */}
        <article className="bg-white dark:bg-[#101726] border border-slate-200 dark:border-slate-800 rounded-xl p-5 space-y-4">
          <div className="flex items-center gap-2">
            <FileText className="w-4 h-4 text-indigo-600 dark:text-indigo-400" aria-hidden="true" />
            <h3 className="text-sm font-semibold text-slate-900 dark:text-slate-100">
              Google Docs
            </h3>
          </div>
          <p className="text-xs text-slate-500 dark:text-slate-400">
            Generate a formatted academic progress summary document in Google Docs for advisors or study records.
          </p>
          <button
            type="button"
            disabled={busy || chapters.length === 0}
            onClick={() => {
              const token = requireToken();
              if (!token) return;
              setPendingConfirm({
                title: 'Create report in Google Docs?',
                description: `This will create a new Google Doc titled "${profile.courseTitle} — Mathematics Progress Report" in your Drive.`,
                confirmLabel: 'Create Google Doc',
                action: async () => {
                  const res = await exportReportToGoogleDoc(token, profile, chapters, metrics);
                  setDocUrl(res.documentUrl);
                  setStatusMsg('Created Mathematics Progress Report in Google Docs.');
                },
              });
            }}
            className="w-full px-3.5 py-2 text-xs font-medium border border-slate-200 dark:border-slate-700 text-slate-800 dark:text-slate-100 hover:bg-slate-50 dark:hover:bg-slate-800 rounded-lg transition-colors disabled:opacity-50"
          >
            Generate Report in Google Docs
          </button>
          {docUrl && (
            <a
              href={docUrl}
              target="_blank"
              rel="noopener noreferrer"
              className="inline-flex items-center gap-1.5 text-xs font-medium text-indigo-600 dark:text-indigo-400 hover:underline"
            >
              Open Document in Google Docs <ExternalLink className="w-3.5 h-3.5" aria-hidden="true" />
            </a>
          )}
        </article>

        {/* 5. Google Forms */}
        <article className="bg-white dark:bg-[#101726] border border-slate-200 dark:border-slate-800 rounded-xl p-5 space-y-4">
          <div className="flex items-center gap-2">
            <ListChecks className="w-4 h-4 text-indigo-600 dark:text-indigo-400" aria-hidden="true" />
            <h3 className="text-sm font-semibold text-slate-900 dark:text-slate-100">
              Google Forms
            </h3>
          </div>
          <p className="text-xs text-slate-500 dark:text-slate-400">
            Build a chapter mastery self-check quiz in Google Forms and inspect submitted check-in counts.
          </p>
          <button
            type="button"
            disabled={busy || !activeChapter}
            onClick={() => {
              const token = requireToken();
              if (!token || !activeChapter) return;
              setPendingConfirm({
                title: 'Create self-check quiz in Google Forms?',
                description: `This will create a new Google Form "Math Self-Check: ${activeChapter.title}" with 3 reflection and mastery questions.`,
                confirmLabel: 'Create Google Form',
                action: async () => {
                  const res = await createMathCheckInForm(token, activeChapter);
                  setFormResult(res);
                  setStatusMsg(`Created Google Form for "${activeChapter.title}".`);
                },
              });
            }}
            className="w-full px-3.5 py-2 text-xs font-medium border border-slate-200 dark:border-slate-700 text-slate-800 dark:text-slate-100 hover:bg-slate-50 dark:hover:bg-slate-800 rounded-lg transition-colors disabled:opacity-50"
          >
            Create Chapter Self-Check Form
          </button>
          {formResult && (
            <div className="flex flex-wrap items-center justify-between gap-2 text-xs pt-1">
              <a
                href={formResult.responderUri}
                target="_blank"
                rel="noopener noreferrer"
                className="inline-flex items-center gap-1 font-medium text-indigo-600 dark:text-indigo-400 hover:underline"
              >
                Open Form <ExternalLink className="w-3 h-3" aria-hidden="true" />
              </a>
              <button
                type="button"
                onClick={async () => {
                  const token = requireToken();
                  if (!token) return;
                  try {
                    const { count } = await fetchFormResponsesCount(token, formResult.formId);
                    setFormResult((prev) => (prev ? { ...prev, responses: count } : prev));
                  } catch (err) {
                    setErrorMsg(err instanceof Error ? err.message : 'Unable to fetch responses.');
                  }
                }}
                className="text-slate-600 dark:text-slate-300 hover:underline font-mono"
              >
                {formResult.responses !== undefined
                  ? `Responses: ${formResult.responses}`
                  : 'Check Responses'}
              </button>
            </div>
          )}
        </article>

        {/* 6. Google Keep */}
        <article className="bg-white dark:bg-[#101726] border border-slate-200 dark:border-slate-800 rounded-xl p-5 space-y-4">
          <div className="flex items-center justify-between gap-2">
            <div className="flex items-center gap-2">
              <StickyNote className="w-4 h-4 text-amber-600 dark:text-amber-400" aria-hidden="true" />
              <h3 className="text-sm font-semibold text-slate-900 dark:text-slate-100">
                Google Keep
              </h3>
            </div>
            <a
              href="https://keep.google.com/"
              target="_blank"
              rel="noopener noreferrer"
              className="inline-flex items-center gap-1 text-xs font-medium text-indigo-600 dark:text-indigo-400 hover:underline"
            >
              Open Keep <ExternalLink className="w-3 h-3" aria-hidden="true" />
            </a>
          </div>
          <p className="text-xs text-slate-500 dark:text-slate-400">
            Format quick formula &amp; theorem checklists for Google Keep. Direct Keep API sync is supported for Google Workspace Enterprise accounts with domain-wide delegation; consumer accounts can copy directly into Keep.
          </p>
          <textarea
            aria-label="Google Keep study note draft"
            rows={4}
            value={keepDraft}
            onChange={(e) => setKeepDraft(e.target.value)}
            className="w-full px-3 py-2 text-xs font-mono bg-slate-50 dark:bg-slate-900 border border-slate-200 dark:border-slate-700 rounded-lg text-slate-800 dark:text-slate-200"
          />
          <div className="flex flex-wrap items-center gap-2">
            <button
              type="button"
              onClick={async () => {
                await navigator.clipboard?.writeText(keepDraft);
                setCopiedKeep(true);
                setTimeout(() => setCopiedKeep(false), 2000);
              }}
              className="inline-flex items-center gap-1.5 px-3 py-1.5 text-xs font-medium border border-slate-200 dark:border-slate-700 rounded-lg hover:bg-slate-50 dark:hover:bg-slate-800"
            >
              <Copy className="w-3.5 h-3.5" aria-hidden="true" />
              {copiedKeep ? 'Copied for Keep' : 'Copy Note'}
            </button>
            <button
              type="button"
              disabled={busy}
              onClick={() => {
                const token = requireToken();
                if (!token) return;
                setPendingConfirm({
                  title: 'Send note to Google Keep Enterprise API?',
                  description:
                    'This attempts to create a Google Keep note via keep.googleapis.com. Note: Google Keep API requires an Enterprise Workspace domain-delegated account.',
                  confirmLabel: 'Create Keep Note',
                  action: async () => {
                    await createEnterpriseKeepNote(
                      token,
                      `${profile.courseTitle} — Study Checklist`,
                      keepDraft,
                    );
                    setStatusMsg('Created note in Google Keep.');
                  },
                });
              }}
              className="px-3 py-1.5 text-xs font-medium bg-slate-900 dark:bg-slate-100 text-white dark:text-slate-900 rounded-lg hover:opacity-90 disabled:opacity-50"
            >
              Sync via Keep API
            </button>
          </div>
        </article>
      </div>

      <ConfirmDialog
        open={Boolean(pendingConfirm)}
        title={pendingConfirm?.title ?? ''}
        description={pendingConfirm?.description ?? ''}
        confirmLabel={pendingConfirm?.confirmLabel ?? 'Confirm'}
        busy={busy}
        onConfirm={runConfirmed}
        onCancel={() => !busy && setPendingConfirm(null)}
      />
    </div>
  );
};
