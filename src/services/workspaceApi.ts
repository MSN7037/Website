import type { CourseMetrics, CourseProfile, MathChapter } from '../types/math';
import { roundToOneDecimal } from '../utils/mathMetrics';

export interface WorkspaceTaskList {
  id: string;
  title: string;
}

export interface WorkspaceTaskItem {
  id: string;
  title: string;
  status: string;
  due?: string;
  notes?: string;
}

export interface WorkspaceCalendarEvent {
  id: string;
  summary: string;
  start?: { dateTime?: string; date?: string };
  end?: { dateTime?: string; date?: string };
  htmlLink?: string;
}

async function workspaceFetch<T>(url: string, accessToken: string, init?: RequestInit): Promise<T> {
  const res = await fetch(url, {
    ...init,
    headers: {
      Authorization: `Bearer ${accessToken}`,
      'Content-Type': 'application/json',
      ...(init?.headers ?? {}),
    },
  });
  const data = await res.json().catch(() => ({}));
  if (!res.ok) {
    const errMsg =
      (data as { error?: { message?: string } })?.error?.message ||
      `Google Workspace API error (${res.status})`;
    throw new Error(errMsg);
  }
  return data as T;
}

// --- Google Tasks ---
export async function listTaskLists(accessToken: string): Promise<WorkspaceTaskList[]> {
  const data = await workspaceFetch<{ items?: WorkspaceTaskList[] }>(
    'https://tasks.googleapis.com/tasks/v1/users/@me/lists',
    accessToken,
  );
  return data.items ?? [];
}

export async function listTasks(accessToken: string, taskListId: string): Promise<WorkspaceTaskItem[]> {
  const safeId = encodeURIComponent(taskListId.trim());
  const data = await workspaceFetch<{ items?: WorkspaceTaskItem[] }>(
    `https://tasks.googleapis.com/tasks/v1/lists/${safeId}/tasks?maxResults=25`,
    accessToken,
  );
  return data.items ?? [];
}

export async function createChapterTask(
  accessToken: string,
  taskListId: string,
  chapter: MathChapter,
): Promise<WorkspaceTaskItem> {
  const safeId = encodeURIComponent(taskListId.trim());
  const remaining = Math.max(0, chapter.totalExercises - chapter.completedExercises);
  return workspaceFetch<WorkspaceTaskItem>(
    `https://tasks.googleapis.com/tasks/v1/lists/${safeId}/tasks`,
    accessToken,
    {
      method: 'POST',
      body: JSON.stringify({
        title: `Math Practice: ${chapter.title} (${remaining} exercises left)`,
        notes: `Topic: ${chapter.topic}\nCompleted: ${chapter.completedExercises}/${chapter.totalExercises}\nNotes: ${chapter.notes}`,
        due: `${chapter.targetDate}T23:59:00.000Z`,
      }),
    },
  );
}

// --- Google Calendar ---
export async function listUpcomingCalendarEvents(
  accessToken: string,
): Promise<WorkspaceCalendarEvent[]> {
  const timeMin = encodeURIComponent(new Date().toISOString());
  const data = await workspaceFetch<{ items?: WorkspaceCalendarEvent[] }>(
    `https://www.googleapis.com/calendar/v3/calendars/primary/events?timeMin=${timeMin}&maxResults=8&singleEvents=true&orderBy=startTime`,
    accessToken,
  );
  return data.items ?? [];
}

export async function createMathStudyCalendarEvent(
  accessToken: string,
  params: {
    summary: string;
    description: string;
    date: string;
    startTime: string;
    durationMinutes: number;
  },
): Promise<WorkspaceCalendarEvent> {
  const startDt = new Date(`${params.date}T${params.startTime}:00`);
  const endDt = new Date(startDt.getTime() + params.durationMinutes * 60_000);
  return workspaceFetch<WorkspaceCalendarEvent>(
    'https://www.googleapis.com/calendar/v3/calendars/primary/events',
    accessToken,
    {
      method: 'POST',
      body: JSON.stringify({
        summary: params.summary,
        description: params.description,
        start: { dateTime: startDt.toISOString() },
        end: { dateTime: endDt.toISOString() },
      }),
    },
  );
}

// --- Google Sheets ---
export async function exportSyllabusToGoogleSheet(
  accessToken: string,
  profile: CourseProfile,
  chapters: MathChapter[],
  metrics: CourseMetrics,
): Promise<{ spreadsheetId: string; spreadsheetUrl: string }> {
  const created = await workspaceFetch<{
    spreadsheetId: string;
    spreadsheetUrl: string;
    sheets?: Array<{ properties?: { title?: string } }>;
  }>('https://sheets.googleapis.com/v4/spreadsheets', accessToken, {
    method: 'POST',
    body: JSON.stringify({
      properties: {
        title: `${profile.courseTitle} — Progress Tracker (${new Date().toISOString().slice(0, 10)})`,
      },
    }),
  });

  const firstSheetTitle = created.sheets?.[0]?.properties?.title || 'Sheet1';
  const safeRange = encodeURIComponent(`${firstSheetTitle}!A1`);

  const rows: Array<Array<string | number>> = [
    ['Course', profile.courseTitle, 'Syllabus Done %', `${metrics.syllabusPct}%`, 'Academic Efficiency', `${metrics.academicEfficiencyScore}% (${metrics.efficiencyBand})`],
    ['Completed Exercises', `${metrics.completedExercises} / ${metrics.totalExercises}`, 'Weighted Mastery', `${metrics.weightedMasteryPct}%`, 'Study Hours', roundToOneDecimal(metrics.totalStudyMinutes / 60)],
    [],
    ['Order', 'Chapter Title', 'Topic', 'Completed', 'Total', 'Completion %', 'Mastery %', 'Status', 'Target Date'],
    ...chapters
      .slice()
      .sort((a, b) => a.order - b.order)
      .map((ch) => [
        ch.order + 1,
        ch.title,
        ch.topic,
        ch.completedExercises,
        ch.totalExercises,
        ch.totalExercises > 0 ? roundToOneDecimal((ch.completedExercises / ch.totalExercises) * 100) : 0,
        ch.masteryRating,
        ch.status,
        ch.targetDate,
      ]),
  ];

  await workspaceFetch(
    `https://sheets.googleapis.com/v4/spreadsheets/${encodeURIComponent(created.spreadsheetId)}/values/${safeRange}?valueInputOption=USER_ENTERED`,
    accessToken,
    {
      method: 'PUT',
      body: JSON.stringify({ values: rows }),
    },
  );

  return {
    spreadsheetId: created.spreadsheetId,
    spreadsheetUrl: created.spreadsheetUrl,
  };
}

// --- Google Docs ---
export async function exportReportToGoogleDoc(
  accessToken: string,
  profile: CourseProfile,
  chapters: MathChapter[],
  metrics: CourseMetrics,
): Promise<{ documentId: string; documentUrl: string }> {
  const doc = await workspaceFetch<{ documentId: string }>(
    'https://docs.googleapis.com/v1/documents',
    accessToken,
    {
      method: 'POST',
      body: JSON.stringify({
        title: `${profile.courseTitle} — Mathematics Progress Report`,
      }),
    },
  );

  const lines = [
    `${profile.courseTitle} — Academic Progress Report\n`,
    `Generated: ${new Date().toISOString().slice(0, 10)}\n`,
    `Syllabus Completed: ${metrics.syllabusPct}% (${metrics.completedExercises} / ${metrics.totalExercises} exercises)\n`,
    `Academic Efficiency: ${metrics.academicEfficiencyScore}% (${metrics.efficiencyBand})\n`,
    `Weighted Mastery: ${metrics.weightedMasteryPct}%  |  Current Streak: ${metrics.currentStreakDays} days\n\n`,
    `Chapter Breakdown:\n`,
    ...chapters
      .slice()
      .sort((a, b) => a.order - b.order)
      .map((ch) => {
        const pct = ch.totalExercises > 0 ? roundToOneDecimal((ch.completedExercises / ch.totalExercises) * 100) : 0;
        return `• ${ch.title} [${ch.topic}] — ${ch.completedExercises}/${ch.totalExercises} (${pct}%), Mastery ${ch.masteryRating}%, Target ${ch.targetDate}\n`;
      }),
  ].join('');

  await workspaceFetch(
    `https://docs.googleapis.com/v1/documents/${encodeURIComponent(doc.documentId)}:batchUpdate`,
    accessToken,
    {
      method: 'POST',
      body: JSON.stringify({
        requests: [
          {
            insertText: {
              location: { index: 1 },
              text: lines,
            },
          },
        ],
      }),
    },
  );

  return {
    documentId: doc.documentId,
    documentUrl: `https://docs.google.com/document/d/${doc.documentId}/edit`,
  };
}

// --- Google Forms ---
export async function createMathCheckInForm(
  accessToken: string,
  chapter: MathChapter,
): Promise<{ formId: string; responderUri: string }> {
  const created = await workspaceFetch<{ formId: string; responderUri: string }>(
    'https://forms.googleapis.com/v1/forms',
    accessToken,
    {
      method: 'POST',
      body: JSON.stringify({
        info: {
          title: `Math Self-Check: ${chapter.title}`,
          documentTitle: `Math Self-Check - ${chapter.title}`,
        },
      }),
    },
  );

  const safeFormId = encodeURIComponent(created.formId.trim());
  await workspaceFetch(
    `https://forms.googleapis.com/v1/forms/${safeFormId}:batchUpdate`,
    accessToken,
    {
      method: 'POST',
      body: JSON.stringify({
        requests: [
          {
            updateFormInfo: {
              info: {
                description: `Topic: ${chapter.topic}. Log your confidence, solved exercise count, and proof bottlenecks.`,
              },
              updateMask: 'description',
            },
          },
          {
            createItem: {
              item: {
                title: 'How many exercises did you complete cleanly without hints?',
                questionItem: {
                  question: {
                    required: true,
                    textQuestion: { paragraph: false },
                  },
                },
              },
              location: { index: 0 },
            },
          },
          {
            createItem: {
              item: {
                title: 'Rate your conceptual mastery for this chapter (1 = Needs Review, 5 = Proof-Ready)',
                questionItem: {
                  question: {
                    required: true,
                    scaleQuestion: { low: 1, high: 5 },
                  },
                },
              },
              location: { index: 1 },
            },
          },
          {
            createItem: {
              item: {
                title: 'Which theorem or exercise needs follow-up review?',
                questionItem: {
                  question: {
                    required: false,
                    textQuestion: { paragraph: true },
                  },
                },
              },
              location: { index: 2 },
            },
          },
        ],
      }),
    },
  );

  return {
    formId: created.formId,
    responderUri: created.responderUri,
  };
}

export async function fetchFormResponsesCount(
  accessToken: string,
  formId: string,
): Promise<{ count: number }> {
  const safeFormId = encodeURIComponent(formId.trim());
  const data = await workspaceFetch<{ responses?: Array<unknown> }>(
    `https://forms.googleapis.com/v1/forms/${safeFormId}/responses`,
    accessToken,
  );
  return { count: data.responses?.length ?? 0 };
}

// --- Google Keep (Enterprise Workspace API) ---
export async function createEnterpriseKeepNote(
  accessToken: string,
  title: string,
  textContent: string,
): Promise<{ name: string }> {
  return workspaceFetch<{ name: string }>('https://keep.googleapis.com/v1/notes', accessToken, {
    method: 'POST',
    body: JSON.stringify({
      title,
      body: {
        text: {
          text: textContent,
        },
      },
    }),
  });
}
