import type { AttendanceRecord, Servant, Student } from '../types';

export interface ProposedAssignment {
  studentId: string;
  studentName: string;
  servantId: string;
  servantName: string;
  servantUid: string;
}

/**
 * Distributes active students evenly across active servants using round-robin,
 * ensuring the difference between any two servants is at most 1 student.
 */
export function buildEqualVisitationPlan(
  students: Student[],
  servants: Servant[],
  options: {
    shuffle?: boolean;
    prioritizeAbsent?: boolean;
    latestAttendanceByStudent?: Record<string, AttendanceRecord | undefined>;
  } = {},
): ProposedAssignment[] {
  const activeStudents = students.filter((s) => s.active);
  const activeServants = servants.filter((s) => s.active);

  if (activeStudents.length === 0 || activeServants.length === 0) {
    return [];
  }

  let orderedStudents = [...activeStudents];

  if (options.shuffle) {
    for (let i = orderedStudents.length - 1; i > 0; i--) {
      const j = Math.floor(Math.random() * (i + 1));
      [orderedStudents[i], orderedStudents[j]] = [orderedStudents[j], orderedStudents[i]];
    }
  } else {
    orderedStudents.sort((a, b) => a.name.localeCompare(b.name, 'ar'));
  }

  if (options.prioritizeAbsent && options.latestAttendanceByStudent) {
    const map = options.latestAttendanceByStudent;
    orderedStudents = [
      ...orderedStudents.filter((s) => map[s.id]?.meetingStatus === 'absent'),
      ...orderedStudents.filter((s) => map[s.id]?.meetingStatus !== 'absent'),
    ];
  }

  const orderedServants = [...activeServants].sort((a, b) => a.name.localeCompare(b.name, 'ar'));

  return orderedStudents.map((student, index) => {
    const servant = orderedServants[index % orderedServants.length];
    return {
      studentId: student.id,
      studentName: student.name,
      servantId: servant.id,
      servantName: servant.name,
      servantUid: servant.linkedUid || '',
    };
  });
}

export function getQuotaSummary(studentCount: number, servantCount: number): string {
  if (servantCount === 0) return 'أضف خدام أولاً للتقسيم';
  if (studentCount === 0) return 'لا يوجد مخدومون نشطون';
  const min = Math.floor(studentCount / servantCount);
  const max = Math.ceil(studentCount / servantCount);
  if (min === max) {
    return `${min} مخدومين لكل خادم بالتساوي`;
  }
  return `من ${min} إلى ${max} مخدومين لكل خادم`;
}
