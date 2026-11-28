import { initializeApp } from 'firebase/app';
import {
  getAuth,
  GoogleAuthProvider,
  onAuthStateChanged,
  signInWithPopup,
  signOut,
  type User,
} from 'firebase/auth';
import {
  collection,
  deleteDoc,
  doc,
  getDoc,
  getDocFromServer,
  getFirestore,
  onSnapshot,
  orderBy,
  query,
  serverTimestamp,
  setDoc,
  updateDoc,
  where,
  type Unsubscribe,
} from 'firebase/firestore';
import firebaseConfig from '../../firebase-applet-config.json';
import type {
  CourseProfile,
  DailyProgressRecord,
  MathChapter,
  StudyLog,
  TutorMessage,
} from '../types/math';

export const WORKSPACE_SCOPES = [
  'https://www.googleapis.com/auth/tasks',
  'https://www.googleapis.com/auth/calendar.events',
  'https://www.googleapis.com/auth/documents',
  'https://www.googleapis.com/auth/spreadsheets',
  'https://www.googleapis.com/auth/forms.body',
  'https://www.googleapis.com/auth/forms.responses.readonly',
  'https://www.googleapis.com/auth/drive.file',
] as const;

const app = initializeApp(firebaseConfig);
export const auth = getAuth(app);

const configuredDbId = (firebaseConfig as { firestoreDatabaseId?: string }).firestoreDatabaseId;
export const db = configuredDbId ? getFirestore(app, configuredDbId) : getFirestore(app);

const provider = new GoogleAuthProvider();
for (const scope of WORKSPACE_SCOPES) {
  provider.addScope(scope);
}

// Strict in-memory token cache (never persisted to localStorage or sessionStorage)
let cachedAccessToken: string | null = null;
let isSigningIn = false;

export enum OperationType {
  CREATE = 'create',
  UPDATE = 'update',
  DELETE = 'delete',
  LIST = 'list',
  GET = 'get',
  WRITE = 'write',
}

export interface FirestoreErrorInfo {
  error: string;
  operationType: OperationType;
  path: string | null;
  authInfo: {
    userId?: string | null;
    email?: string | null;
    emailVerified?: boolean | null;
    isAnonymous?: boolean | null;
    tenantId?: string | null;
    providerInfo?: {
      providerId?: string | null;
      email?: string | null;
    }[];
  };
}

export function handleFirestoreError(
  error: unknown,
  operationType: OperationType,
  path: string | null,
): never {
  const errInfo: FirestoreErrorInfo = {
    error: error instanceof Error ? error.message : String(error),
    authInfo: {
      userId: auth.currentUser?.uid,
      email: auth.currentUser?.email,
      emailVerified: auth.currentUser?.emailVerified,
      isAnonymous: auth.currentUser?.isAnonymous,
      tenantId: auth.currentUser?.tenantId,
      providerInfo:
        auth.currentUser?.providerData?.map((p) => ({
          providerId: p.providerId,
          email: p.email,
        })) || [],
    },
    operationType,
    path,
  };
  console.error('Firestore Error: ', JSON.stringify(errInfo));
  throw new Error(JSON.stringify(errInfo));
}

export async function testFirestoreConnection(): Promise<{ online: boolean; note?: string }> {
  try {
    await getDocFromServer(doc(db, 'test', 'connection'));
    return { online: true };
  } catch (error) {
    if (error instanceof Error && error.message.includes('the client is offline')) {
      console.error('Please check your Firebase configuration.');
      return { online: false, note: 'Firestore client appears offline.' };
    }
    // Permission-denied proves the server responded and client is online
    return { online: true };
  }
}

export function initFirebaseAuth(
  onSignedIn: (user: User, accessToken: string | null) => void,
  onSignedOut: () => void,
): Unsubscribe {
  return onAuthStateChanged(auth, (user) => {
    if (user) {
      onSignedIn(user, cachedAccessToken);
    } else if (!isSigningIn) {
      cachedAccessToken = null;
      onSignedOut();
    }
  });
}

export async function signInWithGoogleWorkspace(): Promise<{
  user: User;
  accessToken: string | null;
}> {
  isSigningIn = true;
  try {
    const result = await signInWithPopup(auth, provider);
    const credential = GoogleAuthProvider.credentialFromResult(result);
    cachedAccessToken = credential?.accessToken ?? null;
    return { user: result.user, accessToken: cachedAccessToken };
  } finally {
    isSigningIn = false;
  }
}

export function getWorkspaceAccessToken(): string | null {
  return cachedAccessToken;
}

export async function signOutUser(): Promise<void> {
  cachedAccessToken = null;
  await signOut(auth);
}

// --- Firestore Sync Helpers ---
export function subscribeToUserData(
  userId: string,
  callbacks: {
    onProfile: (profile: CourseProfile | null) => void;
    onChapters: (chapters: MathChapter[]) => void;
    onLogs: (logs: StudyLog[]) => void;
    onDailyProgress?: (records: DailyProgressRecord[]) => void;
    onError: (message: string) => void;
  },
): Unsubscribe {
  const profilePath = `users/${userId}`;
  const chaptersPath = `users/${userId}/chapters`;
  const logsPath = `users/${userId}/studyLogs`;
  const dailyPath = `users/${userId}/dailyProgress`;

  const unsubProfile = onSnapshot(
    doc(db, 'users', userId),
    (snap) => {
      if (snap.exists()) {
        const d = snap.data();
        callbacks.onProfile({
          courseTitle: String(d.courseTitle ?? 'Mathematics Course'),
          dailyExerciseGoal: Number(d.dailyExerciseGoal ?? 8),
          targetCompletionDate: String(d.targetCompletionDate ?? '2026-12-20'),
          theme: d.theme === 'dark' ? 'dark' : 'light',
        });
      } else {
        callbacks.onProfile(null);
      }
    },
    (err) => {
      try {
        handleFirestoreError(err, OperationType.GET, profilePath);
      } catch (wrapped) {
        callbacks.onError(wrapped instanceof Error ? wrapped.message : String(wrapped));
      }
    },
  );

  const chaptersQuery = query(
    collection(db, 'users', userId, 'chapters'),
    where('userId', '==', userId),
    orderBy('order', 'asc'),
  );

  const unsubChapters = onSnapshot(
    chaptersQuery,
    (snap) => {
      const items: MathChapter[] = snap.docs.map((d) => {
        const data = d.data();
        return {
          id: d.id,
          order: Number(data.order ?? 0),
          title: String(data.title ?? ''),
          topic: String(data.topic ?? 'Mathematics'),
          totalExercises: Number(data.totalExercises ?? 1),
          completedExercises: Number(data.completedExercises ?? 0),
          masteryRating: Number(data.masteryRating ?? 0),
          status:
            data.status === 'completed' || data.status === 'in_progress'
              ? data.status
              : 'not_started',
          targetDate: String(data.targetDate ?? '2026-12-20'),
          notes: String(data.notes ?? ''),
        };
      });
      callbacks.onChapters(items);
    },
    (err) => {
      try {
        handleFirestoreError(err, OperationType.LIST, chaptersPath);
      } catch (wrapped) {
        callbacks.onError(wrapped instanceof Error ? wrapped.message : String(wrapped));
      }
    },
  );

  const logsQuery = query(
    collection(db, 'users', userId, 'studyLogs'),
    where('userId', '==', userId),
    orderBy('date', 'desc'),
  );

  const unsubLogs = onSnapshot(
    logsQuery,
    (snap) => {
      const items: StudyLog[] = snap.docs.map((d) => {
        const data = d.data();
        return {
          id: d.id,
          chapterId: String(data.chapterId ?? ''),
          chapterTitle: String(data.chapterTitle ?? ''),
          date: String(data.date ?? ''),
          exercisesCompleted: Number(data.exercisesCompleted ?? 0),
          accuracyPct: Number(data.accuracyPct ?? 0),
          minutesSpent: Number(data.minutesSpent ?? 1),
          notes: String(data.notes ?? ''),
        };
      });
      callbacks.onLogs(items);
    },
    (err) => {
      try {
        handleFirestoreError(err, OperationType.LIST, logsPath);
      } catch (wrapped) {
        callbacks.onError(wrapped instanceof Error ? wrapped.message : String(wrapped));
      }
    },
  );

  const dailyQuery = query(
    collection(db, 'users', userId, 'dailyProgress'),
    where('userId', '==', userId),
    orderBy('date', 'desc'),
  );

  const unsubDaily = onSnapshot(
    dailyQuery,
    (snap) => {
      if (!callbacks.onDailyProgress) return;
      const items: DailyProgressRecord[] = snap.docs.map((d) => {
        const data = d.data();
        return {
          date: String(data.date ?? d.id),
          exercisesSolved: Number(data.exercisesSolved ?? 0),
          minutesSpent: Number(data.minutesSpent ?? 0),
          goalTarget: Number(data.goalTarget ?? 5),
          goalMet: Boolean(data.goalMet),
          checkedIn: Boolean(data.checkedIn),
          focusTopic: String(data.focusTopic ?? ''),
          reflection: String(data.reflection ?? ''),
        };
      });
      callbacks.onDailyProgress(items);
    },
    (err) => {
      try {
        handleFirestoreError(err, OperationType.LIST, dailyPath);
      } catch (wrapped) {
        callbacks.onError(wrapped instanceof Error ? wrapped.message : String(wrapped));
      }
    },
  );

  return () => {
    unsubProfile();
    unsubChapters();
    unsubLogs();
    unsubDaily();
  };
}

export async function saveProfileToCloud(
  userId: string,
  profile: CourseProfile,
  isNew: boolean,
): Promise<void> {
  const path = `users/${userId}`;
  try {
    const ref = doc(db, 'users', userId);
    if (isNew) {
      await setDoc(ref, {
        userId,
        courseTitle: profile.courseTitle.slice(0, 120),
        dailyExerciseGoal: Math.max(1, Math.min(500, Math.round(profile.dailyExerciseGoal))),
        targetCompletionDate: profile.targetCompletionDate,
        theme: profile.theme,
        createdAt: serverTimestamp(),
        updatedAt: serverTimestamp(),
      });
    } else {
      await updateDoc(ref, {
        courseTitle: profile.courseTitle.slice(0, 120),
        dailyExerciseGoal: Math.max(1, Math.min(500, Math.round(profile.dailyExerciseGoal))),
        targetCompletionDate: profile.targetCompletionDate,
        theme: profile.theme,
        updatedAt: serverTimestamp(),
      });
    }
  } catch (err) {
    handleFirestoreError(err, isNew ? OperationType.CREATE : OperationType.UPDATE, path);
  }
}

export async function upsertChapterToCloud(
  userId: string,
  chapter: MathChapter,
  isNew: boolean,
): Promise<void> {
  const path = `users/${userId}/chapters/${chapter.id}`;
  try {
    const ref = doc(db, 'users', userId, 'chapters', chapter.id);
    if (isNew) {
      await setDoc(ref, {
        userId,
        order: chapter.order,
        title: chapter.title.slice(0, 140),
        topic: chapter.topic.slice(0, 60),
        totalExercises: chapter.totalExercises,
        completedExercises: chapter.completedExercises,
        masteryRating: chapter.masteryRating,
        status: chapter.status,
        targetDate: chapter.targetDate,
        notes: chapter.notes.slice(0, 1000),
        createdAt: serverTimestamp(),
        updatedAt: serverTimestamp(),
      });
    } else {
      await updateDoc(ref, {
        order: chapter.order,
        title: chapter.title.slice(0, 140),
        topic: chapter.topic.slice(0, 60),
        totalExercises: chapter.totalExercises,
        completedExercises: chapter.completedExercises,
        masteryRating: chapter.masteryRating,
        status: chapter.status,
        targetDate: chapter.targetDate,
        notes: chapter.notes.slice(0, 1000),
        updatedAt: serverTimestamp(),
      });
    }
  } catch (err) {
    handleFirestoreError(err, isNew ? OperationType.CREATE : OperationType.UPDATE, path);
  }
}

export async function deleteChapterFromCloud(userId: string, chapterId: string): Promise<void> {
  const path = `users/${userId}/chapters/${chapterId}`;
  try {
    await deleteDoc(doc(db, 'users', userId, 'chapters', chapterId));
  } catch (err) {
    handleFirestoreError(err, OperationType.DELETE, path);
  }
}

export async function createStudyLogInCloud(userId: string, log: StudyLog): Promise<void> {
  const path = `users/${userId}/studyLogs/${log.id}`;
  try {
    await setDoc(doc(db, 'users', userId, 'studyLogs', log.id), {
      userId,
      chapterId: log.chapterId,
      chapterTitle: log.chapterTitle.slice(0, 140),
      date: log.date,
      exercisesCompleted: log.exercisesCompleted,
      accuracyPct: log.accuracyPct,
      minutesSpent: log.minutesSpent,
      notes: log.notes.slice(0, 500),
      createdAt: serverTimestamp(),
    });
  } catch (err) {
    handleFirestoreError(err, OperationType.CREATE, path);
  }
}

export async function saveTutorMessageToCloud(
  userId: string,
  msg: TutorMessage,
): Promise<void> {
  const path = `users/${userId}/chatThreads/${msg.id}`;
  try {
    await setDoc(doc(db, 'users', userId, 'chatThreads', msg.id), {
      userId,
      role: msg.role,
      content: msg.content.slice(0, 8000),
      createdAt: serverTimestamp(),
    });
  } catch (err) {
    handleFirestoreError(err, OperationType.CREATE, path);
  }
}

export async function saveDailyProgressToCloud(
  userId: string,
  record: DailyProgressRecord,
): Promise<void> {
  const path = `users/${userId}/dailyProgress/${record.date}`;
  try {
    const ref = doc(db, 'users', userId, 'dailyProgress', record.date);
    const snap = await getDoc(ref);
    const payload = {
      exercisesSolved: Math.max(0, Math.min(2000, Math.round(record.exercisesSolved))),
      minutesSpent: Math.max(0, Math.min(1440, Math.round(record.minutesSpent))),
      goalTarget: Math.max(1, Math.min(500, Math.round(record.goalTarget))),
      goalMet: Boolean(record.goalMet),
      checkedIn: Boolean(record.checkedIn),
      focusTopic: record.focusTopic.slice(0, 80),
      reflection: record.reflection.slice(0, 500),
      updatedAt: serverTimestamp(),
    };

    if (snap.exists()) {
      await updateDoc(ref, payload);
    } else {
      await setDoc(ref, {
        userId,
        date: record.date,
        ...payload,
        createdAt: serverTimestamp(),
      });
    }
  } catch (err) {
    handleFirestoreError(err, OperationType.WRITE, path);
  }
}

export async function deleteDailyProgressFromCloud(userId: string, date: string): Promise<void> {
  const path = `users/${userId}/dailyProgress/${date}`;
  try {
    await deleteDoc(doc(db, 'users', userId, 'dailyProgress', date));
  } catch (err) {
    handleFirestoreError(err, OperationType.DELETE, path);
  }
}
