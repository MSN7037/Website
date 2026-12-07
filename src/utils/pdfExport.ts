import jsPDF from 'jspdf';
import autoTable from 'jspdf-autotable';
import type { CourseMetrics, CourseProfile, MathChapter, MathExercise, StudyLog } from '../types/math';
import { getChapterAggregatedStats, roundToOneDecimal } from './mathMetrics';

export function exportProgressPdf(
  profile: CourseProfile,
  chapters: MathChapter[],
  logs: StudyLog[],
  metrics: CourseMetrics,
  exercises: MathExercise[] = [],
): void {
  const doc = new jsPDF({ unit: 'pt', format: 'a4' });
  const generatedDate = new Date().toISOString().slice(0, 10);

  doc.setFont('helvetica', 'bold');
  doc.setFontSize(18);
  doc.setTextColor(15, 23, 42);
  doc.text('Mathematics Academic Progress Report', 40, 48);

  doc.setFont('helvetica', 'normal');
  doc.setFontSize(10);
  doc.setTextColor(71, 85, 105);
  doc.text(`${profile.courseTitle}  ·  Generated ${generatedDate}  ·  Target Completion: ${profile.targetCompletionDate}`, 40, 66);

  // Summary KPIs
  autoTable(doc, {
    startY: 84,
    head: [['Syllabus Done', 'Exercises', 'Questions Solved', 'Academic Efficiency', 'Weighted Mastery', 'Study Time']],
    body: [[
      `${metrics.syllabusPct}%`,
      `${metrics.completedExercises} / ${metrics.totalExercises}`,
      `${metrics.completedQuestions} / ${metrics.totalQuestions} qs`,
      `${metrics.academicEfficiencyScore}% (${metrics.efficiencyBand})`,
      `${metrics.weightedMasteryPct}%`,
      `${roundToOneDecimal(metrics.totalStudyMinutes / 60)} hrs (${metrics.currentStreakDays}d streak)`,
    ]],
    theme: 'grid',
    headStyles: { fillColor: [29, 78, 216], textColor: 255, fontSize: 8.5 },
    bodyStyles: { fontSize: 8.5, textColor: [15, 23, 42] },
    margin: { left: 40, right: 40 },
  });

  let currentY = (doc as unknown as { lastAutoTable?: { finalY: number } }).lastAutoTable?.finalY ?? 150;

  if (exercises.length > 0) {
    doc.setFont('helvetica', 'bold');
    doc.setFontSize(12);
    doc.setTextColor(15, 23, 42);
    doc.text('Exercise-by-Exercise Progress', 40, currentY + 24);

    autoTable(doc, {
      startY: currentY + 34,
      head: [['Exercise', 'Topic', 'Questions', 'Done %', 'Mastery', 'Target Date']],
      body: [...exercises]
        .sort((a, b) => a.order - b.order)
        .map((ex) => {
          const pct = ex.totalQuestions > 0 ? roundToOneDecimal((ex.completedQuestions / ex.totalQuestions) * 100) : 0;
          return [
            ex.title,
            ex.topic,
            `${ex.completedQuestions} / ${ex.totalQuestions} qs`,
            `${pct}%`,
            `${ex.masteryRating}%`,
            ex.targetDate,
          ];
        }),
      theme: 'striped',
      headStyles: { fillColor: [15, 23, 42], textColor: 255, fontSize: 8.5 },
      bodyStyles: { fontSize: 8.5, textColor: [30, 41, 59] },
      margin: { left: 40, right: 40 },
    });

    currentY = (doc as unknown as { lastAutoTable?: { finalY: number } }).lastAutoTable?.finalY ?? currentY + 120;
  }

  if (chapters.length > 0) {
    doc.setFont('helvetica', 'bold');
    doc.setFontSize(12);
    doc.setTextColor(15, 23, 42);
    doc.text('Chapter-by-Chapter Syllabus Progress', 40, currentY + 24);

    autoTable(doc, {
      startY: currentY + 34,
      head: [['Chapter', 'Topic', 'Exercises', 'Questions', 'Done %', 'Mastery', 'Target Date']],
      body: [...chapters]
        .sort((a, b) => a.order - b.order)
        .map((ch) => {
          const chStats = getChapterAggregatedStats(ch, exercises);
          return [
            ch.title,
            ch.topic,
            `${chStats.completedExercises} / ${chStats.totalExercises}`,
            `${chStats.completedQuestions} / ${chStats.totalQuestions} qs`,
            `${chStats.completionPct}%`,
            `${chStats.masteryRating}%`,
            ch.targetDate,
          ];
        }),
      theme: 'striped',
      headStyles: { fillColor: [15, 23, 42], textColor: 255, fontSize: 8.5 },
      bodyStyles: { fontSize: 8.5, textColor: [30, 41, 59] },
      margin: { left: 40, right: 40 },
    });

    currentY = (doc as unknown as { lastAutoTable?: { finalY: number } }).lastAutoTable?.finalY ?? currentY + 120;
  }

  doc.setFont('helvetica', 'bold');
  doc.setFontSize(12);
  doc.setTextColor(15, 23, 42);
  doc.text('Recent Study Sessions', 40, currentY + 24);

  autoTable(doc, {
    startY: currentY + 34,
    head: [['Date', 'Exercise / Chapter', 'Solved', 'Accuracy', 'Duration', 'Notes']],
    body: [...logs]
      .sort((a, b) => b.date.localeCompare(a.date))
      .slice(0, 15)
      .map((l) => [
        l.date,
        l.exerciseTitle || l.chapterTitle,
        `${l.questionsCompleted} qs`,
        `${l.accuracyPct}%`,
        `${l.minutesSpent}m`,
        l.notes || '-',
      ]),
    theme: 'striped',
    headStyles: { fillColor: [51, 65, 85], textColor: 255, fontSize: 8.5 },
    bodyStyles: { fontSize: 8, textColor: [30, 41, 59] },
    margin: { left: 40, right: 40 },
  });

  const safeFile = profile.courseTitle.toLowerCase().replace(/[^a-z0-9]+/g, '-').slice(0, 40) || 'math-progress';
  doc.save(`${safeFile}-report-${generatedDate}.pdf`);
}
