# Security Specification & Payload-First TDD

## Data Invariants
1. Every document under `/users/{userId}` and its subcollections (`chapters`, `studyLogs`, `chatThreads`, `dailyProgress`) is strictly isolated to the authenticated, email-verified owner (`request.auth.uid == userId` and `data.userId == request.auth.uid`).
2. `completedExercises` in `MathChapter` can never be negative or exceed `totalExercises` (`totalExercises >= 1 && totalExercises <= 10000`).
3. A `StudyLog` referencing a `chapterId` can only be created if the parent `MathChapter` document exists at `/users/{userId}/chapters/{chapterId}` and belongs to the same user.
4. `DailyProgress` documents under `/users/{userId}/dailyProgress/{dateId}` require `dateId` to match `YYYY-MM-DD` and `incoming().date == dateId`, with `date` and `userId` immutable on update.
5. `userId` and `createdAt` are immutable once created (`incoming().userId == existing().userId && incoming().createdAt == existing().createdAt`).
6. All `createdAt` and `updatedAt` timestamps must equal `request.time`.
7. No arbitrary extra keys ("shadow fields") are permitted on any write.

## Dirty Dozen Malicious Payloads (Must Return PERMISSION_DENIED)
1. **Unauthenticated Create**: Creating `/users/u1/chapters/c1` with `request.auth == null`.
2. **Unverified Email Write**: Creating a chapter when `request.auth.token.email_verified == false`.
3. **Cross-User Identity Spoofing**: User `u2` creating `/users/u1/chapters/c1` or setting `userId: "u1"` in payload.
4. **Shadow Field Injection**: Creating a `MathChapter` with an extra field `{ isAdmin: true }`.
5. **Path ID Poisoning**: Creating a document with ID exceeding 128 characters or containing `$` / `.` characters.
6. **Overflow Exercise Count**: Creating or updating a `MathChapter` with `completedExercises: 30, totalExercises: 20`.
7. **Resource Exhaustion String**: Setting `title` to a 5,000-character string or `notes` to 100,000 characters.
8. **Client-Forged Timestamp**: Setting `createdAt` or `updatedAt` to a past client timestamp instead of `request.time`.
9. **Immutable Owner Tampering**: Updating a `MathChapter` to change `userId` or `createdAt`.
10. **Orphan StudyLog Creation**: Creating a `StudyLog` with a `chapterId` that does not exist under `/users/{userId}/chapters/{chapterId}`.
11. **Terminal/Invalid Status Transition**: Setting `status` to `"hacked"` instead of `['not_started', 'in_progress', 'completed']`.
12. **Cross-User List Scraping**: User `u2` attempting to list `/users/u1/chapters` or `/users/u1/studyLogs`.
