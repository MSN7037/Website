import jsPDF from 'jspdf';
import autoTable from 'jspdf-autotable';
import type { CourseMetrics, CourseProfile, MathChapter, StudyLog } from '../types/math';
import { roundToOneDecimal } from './mathMetrics';

export function exportProgressPdf(
  profile: CourseProfile,
  chapters: MathChapter[],
  logs: StudyLog[],
  metrics: CourseMetrics,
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
    head: [['Syllabus Done', 'Exercises Solved', 'Academic Efficiency', 'Weighted Mastery', 'Study Time']],
    body: [[
      `${metrics.syllabusPct}%`,
      `${metrics.completedExercises} / ${metrics.totalExercises}`,
      `${metrics.academicEfficiencyScore}% (${metrics.efficiencyBand})`,
      `${metrics.weightedMasteryPct}%`,
      `${roundToOneDecimal(metrics.totalStudyMinutes / 60)} hrs (${metrics.currentStreakDays}d streak)`,
    ]],
    theme: 'grid',
    headStyles: { fillColor: [29, 78, 216], textColor: 255, fontSize: 9 },
    bodyStyles: { fontSize: 9, textColor: [15, 23, 42] },
    margin: { left: 40, right: 40 },
  });

  const afterSummaryY = (doc as unknown as { lastAutoTable?: { finalY: number } }).lastAutoTable?.finalY ?? 150;

  doc.setFont('helvetica', 'bold');
  doc.setFontSize(12);
  doc.setTextColor(15, 23, 42);
  doc.text('Chapter-by-Chapter Syllabus Progress', 40, afterSummaryY + 24);

  autoTable(doc, {
    startY: afterSummaryY + 34,
    head: [['Chapter', 'Topic', 'Exercises', 'Done %', 'Mastery', 'Target Date']],
    body: [...chapters]
      .sort((a, b) => a.order - b.order)
      .map((ch) => {
        const pct = ch.totalExercises > 0 ? roundToOneDecimal((ch.completedExercises / ch.totalExercises) * 100) : 0;
        return [
          ch.title,
          ch.topic,
          `${ch.completedExercises} / ${ch.totalExercises}`,
          `${pct}%`,
          `${ch.masteryRating}%`,
          ch.targetDate,
        ];
      }),
    theme: 'striped',
    headStyles: { fillColor: [15, 23, 42], textColor: 255, fontSize: 8.5 },
    bodyStyles: { fontSize: 8.5, textColor: [30, 41, 59] },
    margin: { left: 40, right: 40 },
  });

  const afterChaptersY = (doc as unknown as { lastAutoTable?: { finalY: number } }).lastAutoTable?.finalY ?? 360;

  doc.setFont('helvetica', 'bold');
  doc.setFontSize(12);
  doc.text('Recent Study Sessions', 40, afterChaptersY + 24);

  autoTable(doc, {
    startY: afterChaptersY + 34,
    head: [['Date', 'Chapter', 'Solved', 'Accuracy', 'Duration', 'Notes']],
    body: [...logs]
      .sort((a, b) => b.date.localeCompare(a.date))
      .slice(0, 15)
      .map((l) => [
        l.date,
        l.chapterTitle,
        String(l.exercisesCompleted),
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
