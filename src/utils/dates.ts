export const ARABIC_MONTHS = [
  'يناير',
  'فبراير',
  'مارس',
  'أبريل',
  'مايو',
  'يونيو',
  'يوليو',
  'أغسطس',
  'سبتمبر',
  'أكتوبر',
  'نوفمبر',
  'ديسمبر',
];

const ARABIC_DAYS = [
  'الأحد',
  'الاثنين',
  'الثلاثاء',
  'الأربعاء',
  'الخميس',
  'الجمعة',
  'السبت',
];

export function toDateKey(date: Date): string {
  const y = date.getFullYear();
  const m = String(date.getMonth() + 1).padStart(2, '0');
  const d = String(date.getDate()).padStart(2, '0');
  return `${y}-${m}-${d}`;
}

export function fromDateKey(dateKey: string): Date {
  const [y, m, d] = dateKey.split('-').map(Number);
  return new Date(y, (m || 1) - 1, d || 1);
}

/**
 * Returns the nearest Friday date: if today is Friday returns today,
 * otherwise returns the most recent Friday.
 */
export function getLatestFriday(base: Date = new Date()): Date {
  const d = new Date(base.getFullYear(), base.getMonth(), base.getDate());
  const day = d.getDay(); // 0=Sun, 5=Fri, 6=Sat
  const diff = (day - 5 + 7) % 7;
  d.setDate(d.getDate() - diff);
  return d;
}

/**
 * Returns ALL Fridays (52 or 53) in a given calendar year.
 */
export function getAllFridaysInYear(year: number): string[] {
  const fridays: string[] = [];
  const d = new Date(year, 0, 1);
  const offset = (5 - d.getDay() + 7) % 7;
  d.setDate(d.getDate() + offset);
  while (d.getFullYear() === year) {
    fridays.push(toDateKey(d));
    d.setDate(d.getDate() + 7);
  }
  return fridays;
}

export interface YearWeekInfo {
  weekNumber: number; // 1..53
  fridayKey: string;  // YYYY-MM-DD
  monthIndex: number; // 0..11
  monthName: string;
}

export function getWeeksInYearGroupedByMonth(
  year: number,
): { monthIndex: number; monthName: string; weeks: YearWeekInfo[] }[] {
  const fridays = getAllFridaysInYear(year);
  const allWeeks: YearWeekInfo[] = fridays.map((dk, idx) => {
    const m = Number(dk.split('-')[1]) - 1;
    return {
      weekNumber: idx + 1,
      fridayKey: dk,
      monthIndex: m,
      monthName: ARABIC_MONTHS[m],
    };
  });

  const groups: { monthIndex: number; monthName: string; weeks: YearWeekInfo[] }[] = [];
  for (let m = 0; m < 12; m++) {
    const weeks = allWeeks.filter((w) => w.monthIndex === m);
    if (weeks.length > 0) {
      groups.push({ monthIndex: m, monthName: ARABIC_MONTHS[m], weeks });
    }
  }
  return groups;
}

export function getWeekNumberForFriday(fridayKey: string): number {
  const year = Number(fridayKey.split('-')[0]);
  const fridays = getAllFridaysInYear(year);
  const idx = fridays.indexOf(fridayKey);
  return idx >= 0 ? idx + 1 : 1;
}

export function getFridaysGroupedByMonth(
  year: number,
): { monthIndex: number; monthName: string; fridays: string[] }[] {
  const all = getAllFridaysInYear(year);
  const groups: { monthIndex: number; monthName: string; fridays: string[] }[] = [];
  for (let m = 0; m < 12; m++) {
    const fridays = all.filter((dk) => Number(dk.split('-')[1]) - 1 === m);
    if (fridays.length > 0) {
      groups.push({ monthIndex: m, monthName: ARABIC_MONTHS[m], fridays });
    }
  }
  return groups;
}

export function formatArabicShortDate(dateKey: string): string {
  const d = fromDateKey(dateKey);
  return `${d.getDate()} ${ARABIC_MONTHS[d.getMonth()]}`;
}

export function formatArabicFullFriday(dateKey: string): string {
  const d = fromDateKey(dateKey);
  return `الجمعة ${d.getDate()} ${ARABIC_MONTHS[d.getMonth()]} ${d.getFullYear()}`;
}

export function getDefaultCycleLabel(base: Date = new Date()): string {
  return `دورة ${ARABIC_MONTHS[base.getMonth()]} ${base.getFullYear()}`;
}

export function formatMessageTime(ts?: { toDate?: () => Date } | null): string {
  if (!ts || typeof ts.toDate !== 'function') return 'الآن';
  const d = ts.toDate();
  const hours = d.getHours();
  const mins = String(d.getMinutes()).padStart(2, '0');
  const period = hours >= 12 ? 'م' : 'ص';
  const h12 = hours % 12 === 0 ? 12 : hours % 12;
  return `${h12}:${mins} ${period}`;
}

export function formatIsoShortDate(iso: string): string {
  if (!iso) return '';
  const d = new Date(iso);
  if (Number.isNaN(d.getTime())) return '';
  return `${d.getDate()} ${ARABIC_MONTHS[d.getMonth()]}`;
}

/**
 * Formats an ISO timestamp into full Arabic day, date, and exact clock time (AM/PM).
 * Example: "الثلاثاء 22 ديسمبر 2026 · الساعة 3:08 م"
 */
export function formatArabicFullDateTime(iso: string): string {
  if (!iso) return '';
  const d = new Date(iso);
  if (Number.isNaN(d.getTime())) return '';
  const dayName = ARABIC_DAYS[d.getDay()];
  const hours = d.getHours();
  const mins = String(d.getMinutes()).padStart(2, '0');
  const period = hours >= 12 ? 'م' : 'ص';
  const h12 = hours % 12 === 0 ? 12 : hours % 12;
  return `${dayName} ${d.getDate()} ${ARABIC_MONTHS[d.getMonth()]} ${d.getFullYear()} · الساعة ${h12}:${mins} ${period}`;
}
