import { useMemo, useState } from 'react';
import {
  BarChart3,
  Church,
  CheckCircle2,
  Users,
  ChevronLeft,
  ChevronRight,
  CalendarDays,
  Award,
  AlertCircle,
} from 'lucide-react';
import {
  ARABIC_MONTHS,
  formatArabicFullFriday,
  formatArabicShortDate,
  fromDateKey,
  getAllFridaysInYear,
  getLatestFriday,
  getWeekNumberForFriday,
  toDateKey,
} from '../utils/dates';
import {
  getEffectiveVisitationStatus,
  type AttendanceRecord,
  type Servant,
  type Student,
  type VisitationAssignment,
} from '../types';

type PeriodMode = 'year' | 'six_months' | 'month' | 'friday';

interface DashboardViewProps {
  students: Student[];
  servants: Servant[];
  attendanceRecords: AttendanceRecord[];
  assignments: VisitationAssignment[];
  selectedYear: number;
  onSelectYear: (year: number) => void;
}

interface BarBucket {
  label: string;
  liturgy: number;
  service: number;
  absent: number;
  fridaysCount: number;
  visitationDone: number;
  totalRecorded: number;
}

export function DashboardView({
  students,
  servants,
  attendanceRecords,
  assignments,
  selectedYear,
  onSelectYear,
}: DashboardViewProps) {
  const now = new Date();
  const currentYear = now.getFullYear();
  const [period, setPeriod] = useState<PeriodMode>('year');
  const [selectedMonth, setSelectedMonth] = useState(now.getMonth()); // 0..11
  const [halfYear, setHalfYear] = useState<'h1' | 'h2'>(now.getMonth() < 6 ? 'h1' : 'h2');

  const quickYears = useMemo(() => {
    const base = Math.max(currentYear, selectedYear);
    return [base - 3, base - 2, base - 1, base, base + 1].filter((y) => y >= 2020);
  }, [currentYear, selectedYear]);

  const totalFridaysInYear = useMemo(
    () => getAllFridaysInYear(selectedYear).length,
    [selectedYear],
  );

  // Records strictly belonging to the selected year (each year's harvest is completely isolated)
  const yearAttendance = useMemo(
    () => attendanceRecords.filter((r) => r.dateKey.startsWith(`${selectedYear}-`)),
    [attendanceRecords, selectedYear],
  );

  const latestFridayKey = useMemo(() => toDateKey(getLatestFriday()), []);
  const yearAssignments = useMemo(
    () =>
      assignments.filter((a) => {
        const wk = a.weekKey || latestFridayKey;
        return wk.startsWith(`${selectedYear}-`);
      }),
    [assignments, selectedYear, latestFridayKey],
  );

  const recordedFridays = useMemo(() => {
    return Array.from(new Set(yearAttendance.map((r) => r.dateKey)))
      .sort()
      .reverse();
  }, [yearAttendance]);

  const defaultFriday =
    recordedFridays[0] || getAllFridaysInYear(selectedYear)[0] || latestFridayKey;
  const [selectedFriday, setSelectedFriday] = useState<string>(defaultFriday);

  const effectiveFriday = recordedFridays.includes(selectedFriday)
    ? selectedFriday
    : defaultFriday;

  const activeStudents = useMemo(() => students.filter((s) => s.active), [students]);
  const activeServants = useMemo(() => servants.filter((s) => s.active), [servants]);

  // Filter attendance records based on chosen period within the selected year
  const filteredRecords = useMemo(() => {
    return yearAttendance.filter((r) => {
      if (period === 'year') return true;
      if (period === 'friday') return r.dateKey === effectiveFriday;
      const d = fromDateKey(r.dateKey);
      if (period === 'month') return d.getMonth() === selectedMonth;
      if (period === 'six_months') {
        return halfYear === 'h1' ? d.getMonth() < 6 : d.getMonth() >= 6;
      }
      return true;
    });
  }, [yearAttendance, period, effectiveFriday, selectedMonth, halfYear]);

  // Filter visitation assignments for the chosen period within the selected year
  const filteredVisitation = useMemo(() => {
    return yearAssignments.filter((a) => {
      const wk = a.weekKey || latestFridayKey;
      if (period === 'year') return true;
      if (period === 'friday') return wk === effectiveFriday;
      const d = fromDateKey(wk);
      if (period === 'month') return d.getMonth() === selectedMonth;
      if (period === 'six_months') {
        return halfYear === 'h1' ? d.getMonth() < 6 : d.getMonth() >= 6;
      }
      return true;
    });
  }, [yearAssignments, period, effectiveFriday, selectedMonth, halfYear, latestFridayKey]);

  // Full-Year Harvest KPI Summary (always reflects the whole selected year)
  const yearHarvest = useMemo(() => {
    const fridayCount = new Set(yearAttendance.map((r) => r.dateKey)).size;
    const totalEntries = yearAttendance.length;
    const liturgyAttended = yearAttendance.filter((r) => r.liturgyStatus === 'attended').length;
    const servicePresent = yearAttendance.filter((r) => r.meetingStatus === 'present').length;
    const serviceAbsent = yearAttendance.filter((r) => r.meetingStatus === 'absent').length;

    const visitDone = yearAssignments.filter((a) => getEffectiveVisitationStatus(a) === 'done').length;
    const visitNoAnswer = yearAssignments.filter((a) => getEffectiveVisitationStatus(a) === 'no_answer').length;
    const visitBusy = yearAssignments.filter((a) => getEffectiveVisitationStatus(a) === 'busy').length;
    const visitTotal = yearAssignments.length;

    return {
      fridayCount,
      totalEntries,
      liturgyAttended,
      servicePresent,
      serviceAbsent,
      liturgyPct: totalEntries > 0 ? Math.round((liturgyAttended / totalEntries) * 100) : 0,
      servicePct: totalEntries > 0 ? Math.round((servicePresent / totalEntries) * 100) : 0,
      visitDone,
      visitNoAnswer,
      visitBusy,
      visitTotal,
      visitDonePct: visitTotal > 0 ? Math.round((visitDone / visitTotal) * 100) : 0,
    };
  }, [yearAttendance, yearAssignments]);

  // Selected-period summary metrics
  const summary = useMemo(() => {
    const fridayCount = new Set(filteredRecords.map((r) => r.dateKey)).size;
    const totalEntries = filteredRecords.length;
    const liturgyAttended = filteredRecords.filter((r) => r.liturgyStatus === 'attended').length;
    const servicePresent = filteredRecords.filter((r) => r.meetingStatus === 'present').length;
    const serviceAbsent = filteredRecords.filter((r) => r.meetingStatus === 'absent').length;

    return {
      fridayCount,
      totalEntries,
      liturgyAttended,
      servicePresent,
      serviceAbsent,
      liturgyPct: totalEntries > 0 ? Math.round((liturgyAttended / totalEntries) * 100) : 0,
      servicePct: totalEntries > 0 ? Math.round((servicePresent / totalEntries) * 100) : 0,
      absentPct: totalEntries > 0 ? Math.round((serviceAbsent / totalEntries) * 100) : 0,
      avgLiturgy: fridayCount > 0 ? (liturgyAttended / fridayCount).toFixed(1) : '0',
      avgService: fridayCount > 0 ? (servicePresent / fridayCount).toFixed(1) : '0',
    };
  }, [filteredRecords]);

  // Selected-period visitation breakdown
  const visitationStats = useMemo(() => {
    let done = 0;
    let noAnswer = 0;
    let busy = 0;
    let pending = 0;
    for (const a of filteredVisitation) {
      const st = getEffectiveVisitationStatus(a);
      if (st === 'done') done++;
      else if (st === 'no_answer') noAnswer++;
      else if (st === 'busy') busy++;
      else pending++;
    }
    const total = done + noAnswer + busy + pending || 1;
    return {
      done,
      noAnswer,
      busy,
      pending,
      hasData: filteredVisitation.length > 0,
      donePct: filteredVisitation.length > 0 ? Math.round((done / total) * 100) : 0,
      noAnswerPct: filteredVisitation.length > 0 ? Math.round((noAnswer / total) * 100) : 0,
      busyPct: filteredVisitation.length > 0 ? Math.round((busy / total) * 100) : 0,
    };
  }, [filteredVisitation]);

  // Chart buckets
  const chartBuckets = useMemo<BarBucket[]>(() => {
    if (period === 'friday') {
      return [
        {
          label: formatArabicShortDate(effectiveFriday),
          liturgy: summary.liturgyAttended,
          service: summary.servicePresent,
          absent: summary.serviceAbsent,
          fridaysCount: summary.fridayCount,
          visitationDone: visitationStats.done,
          totalRecorded: summary.totalEntries,
        },
      ];
    }

    if (period === 'month') {
      const dates = Array.from(new Set(filteredRecords.map((r) => r.dateKey))).sort();
      return dates.map((dk) => {
        const rows = filteredRecords.filter((r) => r.dateKey === dk);
        const visits = filteredVisitation.filter(
          (a) => (a.weekKey || latestFridayKey) === dk && getEffectiveVisitationStatus(a) === 'done',
        ).length;
        return {
          label: formatArabicShortDate(dk),
          liturgy: rows.filter((r) => r.liturgyStatus === 'attended').length,
          service: rows.filter((r) => r.meetingStatus === 'present').length,
          absent: rows.filter((r) => r.meetingStatus === 'absent').length,
          fridaysCount: 1,
          visitationDone: visits,
          totalRecorded: rows.length,
        };
      });
    }

    if (period === 'six_months') {
      const startMonth = halfYear === 'h1' ? 0 : 6;
      return Array.from({ length: 6 }, (_, i) => {
        const m = startMonth + i;
        const rows = filteredRecords.filter((r) => fromDateKey(r.dateKey).getMonth() === m);
        const visits = filteredVisitation.filter(
          (a) =>
            fromDateKey(a.weekKey || latestFridayKey).getMonth() === m &&
            getEffectiveVisitationStatus(a) === 'done',
        ).length;
        return {
          label: ARABIC_MONTHS[m],
          liturgy: rows.filter((r) => r.liturgyStatus === 'attended').length,
          service: rows.filter((r) => r.meetingStatus === 'present').length,
          absent: rows.filter((r) => r.meetingStatus === 'absent').length,
          fridaysCount: new Set(rows.map((r) => r.dateKey)).size,
          visitationDone: visits,
          totalRecorded: rows.length,
        };
      });
    }

    // 'year': 12-month harvest breakdown
    return Array.from({ length: 12 }, (_, m) => {
      const rows = filteredRecords.filter((r) => fromDateKey(r.dateKey).getMonth() === m);
      const visits = filteredVisitation.filter(
        (a) =>
          fromDateKey(a.weekKey || latestFridayKey).getMonth() === m &&
          getEffectiveVisitationStatus(a) === 'done',
      ).length;
      return {
        label: ARABIC_MONTHS[m],
        liturgy: rows.filter((r) => r.liturgyStatus === 'attended').length,
        service: rows.filter((r) => r.meetingStatus === 'present').length,
        absent: rows.filter((r) => r.meetingStatus === 'absent').length,
        fridaysCount: new Set(rows.map((r) => r.dateKey)).size,
        visitationDone: visits,
        totalRecorded: rows.length,
      };
    });
  }, [period, effectiveFriday, filteredRecords, filteredVisitation, halfYear, summary, visitationStats.done, latestFridayKey]);

  const maxBarValue = useMemo(() => {
    let max = 1;
    for (const b of chartBuckets) {
      max = Math.max(max, b.liturgy, b.service, b.absent);
    }
    return max;
  }, [chartBuckets]);

  // Per-student ranking for chosen period
  const studentBreakdown = useMemo(() => {
    const rows = activeStudents.map((s) => {
      const recs = filteredRecords.filter((r) => r.studentId === s.id);
      const liturgy = recs.filter((r) => r.liturgyStatus === 'attended').length;
      const service = recs.filter((r) => r.meetingStatus === 'present').length;
      const absent = recs.filter((r) => r.meetingStatus === 'absent').length;
      const visitsDone = filteredVisitation.filter(
        (a) => a.studentId === s.id && getEffectiveVisitationStatus(a) === 'done',
      ).length;
      return { student: s, liturgy, service, absent, visitsDone, total: recs.length };
    });
    return {
      top: [...rows]
        .filter((r) => r.liturgy + r.service > 0)
        .sort((a, b) => b.liturgy + b.service - (a.liturgy + a.service))
        .slice(0, 8),
      absentMost: [...rows]
        .filter((r) => r.absent > 0)
        .sort((a, b) => b.absent - a.absent)
        .slice(0, 8),
    };
  }, [activeStudents, filteredRecords, filteredVisitation]);

  const periodLabel = useMemo(() => {
    if (period === 'friday') {
      return `${formatArabicFullFriday(effectiveFriday)} (الأسبوع ${getWeekNumberForFriday(effectiveFriday)})`;
    }
    if (period === 'month') return `شهر ${ARABIC_MONTHS[selectedMonth]} ${selectedYear}`;
    if (period === 'six_months') {
      return halfYear === 'h1'
        ? `النصف الأول (يناير - يونيو) ${selectedYear}`
        : `النصف الثاني (يوليو - ديسمبر) ${selectedYear}`;
    }
    return `الحصاد الكامل لسنة ${selectedYear}`;
  }, [period, effectiveFriday, selectedMonth, selectedYear, halfYear]);

  return (
    <div className="max-w-5xl mx-auto px-4 sm:px-6 py-5 space-y-5 min-w-0">
      {/* Header + Dedicated Year Switcher */}
      <div className="flex flex-col sm:flex-row sm:items-center justify-between gap-3">
        <div className="min-w-0">
          <h1 className="font-display text-2xl font-bold text-[#84c1e4]">
            حصاد السنين والإحصائيات
          </h1>
          <p className="mt-0.5 text-sm text-[#9cb0be]">{periodLabel}</p>
        </div>

        <div className="inline-flex items-center gap-1 self-start bg-[#15212b] border border-[#273846] rounded-xl p-1 shrink-0">
          <button
            type="button"
            onClick={() => onSelectYear(selectedYear - 1)}
            aria-label="السنة السابقة"
            className="min-h-[38px] min-w-[38px] rounded-lg hover:bg-[#1c2a35] text-[#f0f5f9] flex items-center justify-center cursor-pointer"
          >
            <ChevronRight className="w-4 h-4" />
          </button>
          <span className="font-display font-bold text-base text-[#84c1e4] px-2 tabular-nums">
            سنة {selectedYear}
          </span>
          <button
            type="button"
            onClick={() => onSelectYear(selectedYear + 1)}
            aria-label="السنة التالية"
            className="min-h-[38px] min-w-[38px] rounded-lg hover:bg-[#1c2a35] text-[#f0f5f9] flex items-center justify-center cursor-pointer"
          >
            <ChevronLeft className="w-4 h-4" />
          </button>
        </div>
      </div>

      {/* Quick Year Tabs (Separate Harvest per Year) */}
      <div className="flex items-center gap-2 overflow-x-auto pb-1">
        {quickYears.map((y) => {
          const active = y === selectedYear;
          return (
            <button
              key={y}
              type="button"
              onClick={() => onSelectYear(y)}
              className={`shrink-0 min-h-[40px] px-4 rounded-xl text-xs sm:text-sm font-display font-bold tabular-nums transition-colors cursor-pointer whitespace-nowrap inline-flex items-center gap-1.5 ${
                active
                  ? 'bg-[#4c3718] text-[#eab85b] border border-[#eab85b]/50'
                  : 'bg-[#15212b] text-[#9cb0be] border border-[#273846] hover:text-[#f0f5f9]'
              }`}
            >
              <CalendarDays className="w-3.5 h-3.5" />
              حصاد {y}
            </button>
          );
        })}
      </div>

      {/* Full-Year Harvest Snapshot Card */}
      <section className="bg-[#15212b] border border-[#84c1e4]/30 rounded-3xl p-4 sm:p-5 space-y-3">
        <div className="flex flex-wrap items-center justify-between gap-2">
          <h2 className="font-display text-base sm:text-lg font-bold text-[#f0f5f9]">
            ملخص حصاد سنة {selectedYear} بالكامل
          </h2>
          <span className="text-xs text-[#9cb0be] tabular-nums">
            {yearHarvest.fridayCount} / {totalFridaysInYear} جمعة مسجلة · {activeStudents.length} مخدوم · {activeServants.length} خدام
          </span>
        </div>

        <div className="grid grid-cols-2 lg:grid-cols-4 gap-2.5 sm:gap-3">
          <div className="bg-[#1c2a35] border border-[#273846] rounded-2xl p-3.5">
            <p className="text-xs text-[#9cb0be]">القداسات في {selectedYear}</p>
            <p className="mt-1 font-display text-xl sm:text-2xl font-bold text-[#eab85b] tabular-nums">
              {yearHarvest.liturgyAttended}
              <span className="text-xs font-normal text-[#9cb0be] mr-1">
                ({yearHarvest.liturgyPct}%)
              </span>
            </p>
          </div>
          <div className="bg-[#1c2a35] border border-[#273846] rounded-2xl p-3.5">
            <p className="text-xs text-[#9cb0be]">الخدمة في {selectedYear}</p>
            <p className="mt-1 font-display text-xl sm:text-2xl font-bold text-[#34d399] tabular-nums">
              {yearHarvest.servicePresent}
              <span className="text-xs font-normal text-[#9cb0be] mr-1">
                ({yearHarvest.servicePct}%)
              </span>
            </p>
          </div>
          <div className="bg-[#1c2a35] border border-[#273846] rounded-2xl p-3.5">
            <p className="text-xs text-[#9cb0be]">الغياب في {selectedYear}</p>
            <p className="mt-1 font-display text-xl sm:text-2xl font-bold text-[#f87171] tabular-nums">
              {yearHarvest.serviceAbsent}
            </p>
          </div>
          <div className="bg-[#1c2a35] border border-[#273846] rounded-2xl p-3.5">
            <p className="text-xs text-[#9cb0be]">الافتقاد الناجح في {selectedYear}</p>
            <p className="mt-1 font-display text-xl sm:text-2xl font-bold text-[#84c1e4] tabular-nums">
              {yearHarvest.visitDone}
              <span className="text-xs font-normal text-[#9cb0be] mr-1">
                / {yearHarvest.visitTotal}
              </span>
            </p>
          </div>
        </div>
      </section>

      {/* Period Filter Inside Selected Year */}
      <div className="flex items-center gap-1.5 overflow-x-auto pb-1">
        {(
          [
            ['year', `السنة كلها (${selectedYear})`],
            ['six_months', '6 شهور'],
            ['month', 'بالشهر'],
            ['friday', 'بالجمعة'],
          ] as [PeriodMode, string][]
        ).map(([key, label]) => (
          <button
            key={key}
            type="button"
            onClick={() => setPeriod(key)}
            className={`shrink-0 min-h-[40px] px-4 rounded-xl text-xs sm:text-sm font-bold transition-colors cursor-pointer whitespace-nowrap ${
              period === key
                ? 'bg-[#84c1e4] text-[#0e171f]'
                : 'bg-[#1c2a35] border border-[#273846] text-[#9cb0be] hover:text-[#f0f5f9]'
            }`}
          >
            {label}
          </button>
        ))}
      </div>

      {/* Period Sub-Controls */}
      {period === 'friday' && (
        <div className="flex flex-wrap items-center gap-2">
          <span className="text-xs text-[#9cb0be]">اختر الجمعة في {selectedYear}:</span>
          {recordedFridays.length === 0 ? (
            <span className="text-xs text-[#738998]">لا توجد جمع مسجلة في سنة {selectedYear} بعد</span>
          ) : (
            <select
              value={effectiveFriday}
              onChange={(e) => setSelectedFriday(e.target.value)}
              className="min-h-[40px] max-w-full px-3 rounded-xl bg-[#15212b] border border-[#273846] text-sm text-[#f0f5f9] focus:outline-none focus:border-[#84c1e4]"
            >
              {recordedFridays.map((dk) => (
                <option key={dk} value={dk}>
                  {formatArabicFullFriday(dk)}
                </option>
              ))}
            </select>
          )}
        </div>
      )}

      {period === 'month' && (
        <div className="flex flex-wrap items-center gap-2">
          <span className="text-xs text-[#9cb0be]">اختر الشهر:</span>
          <select
            value={selectedMonth}
            onChange={(e) => setSelectedMonth(Number(e.target.value))}
            className="min-h-[40px] px-3 rounded-xl bg-[#15212b] border border-[#273846] text-sm text-[#f0f5f9] focus:outline-none focus:border-[#84c1e4]"
          >
            {ARABIC_MONTHS.map((m, idx) => (
              <option key={m} value={idx}>
                {m} {selectedYear}
              </option>
            ))}
          </select>
        </div>
      )}

      {period === 'six_months' && (
        <div className="inline-flex items-center p-1 bg-[#15212b] border border-[#273846] rounded-xl">
          <button
            type="button"
            onClick={() => setHalfYear('h1')}
            className={`min-h-[36px] px-3.5 rounded-lg text-xs font-semibold cursor-pointer ${
              halfYear === 'h1' ? 'bg-[#203747] text-[#84c1e4]' : 'text-[#9cb0be]'
            }`}
          >
            يناير - يونيو {selectedYear}
          </button>
          <button
            type="button"
            onClick={() => setHalfYear('h2')}
            className={`min-h-[36px] px-3.5 rounded-lg text-xs font-semibold cursor-pointer ${
              halfYear === 'h2' ? 'bg-[#203747] text-[#84c1e4]' : 'text-[#9cb0be]'
            }`}
          >
            يوليو - ديسمبر {selectedYear}
          </button>
        </div>
      )}

      {/* Selected Period KPI Row */}
      <div className="grid grid-cols-2 lg:grid-cols-4 gap-3">
        <div className="bg-[#1c2a35] border border-[#273846] rounded-2xl p-4">
          <div className="flex items-center justify-between text-xs text-[#9cb0be]">
            <span>الجمع المسجلة</span>
            <Users className="w-4 h-4 text-[#84c1e4] shrink-0" />
          </div>
          <p className="mt-1.5 font-display text-2xl font-bold text-[#f0f5f9] tabular-nums">
            {summary.fridayCount}
          </p>
          <p className="mt-0.5 text-xs text-[#738998] tabular-nums">
            {summary.totalEntries} تسجيل حضور
          </p>
        </div>

        <div className="bg-[#1c2a35] border border-[#273846] rounded-2xl p-4">
          <div className="flex items-center justify-between text-xs text-[#9cb0be]">
            <span>حضور القداس</span>
            <Church className="w-4 h-4 text-[#eab85b] shrink-0" />
          </div>
          <p className="mt-1.5 font-display text-2xl font-bold text-[#eab85b] tabular-nums">
            {summary.liturgyAttended}
            <span className="text-xs sm:text-sm font-normal text-[#9cb0be] mr-1">
              ({summary.liturgyPct}%)
            </span>
          </p>
          <p className="mt-0.5 text-xs text-[#738998] tabular-nums">
            متوسط {summary.avgLiturgy} في الجمعة
          </p>
        </div>

        <div className="bg-[#1c2a35] border border-[#273846] rounded-2xl p-4">
          <div className="flex items-center justify-between text-xs text-[#9cb0be]">
            <span>حضور الخدمة</span>
            <CheckCircle2 className="w-4 h-4 text-[#34d399] shrink-0" />
          </div>
          <p className="mt-1.5 font-display text-2xl font-bold text-[#34d399] tabular-nums">
            {summary.servicePresent}
            <span className="text-xs sm:text-sm font-normal text-[#9cb0be] mr-1">
              ({summary.servicePct}%)
            </span>
          </p>
          <p className="mt-0.5 text-xs text-[#738998] tabular-nums">
            متوسط {summary.avgService} في الجمعة
          </p>
        </div>

        <div className="bg-[#1c2a35] border border-[#273846] rounded-2xl p-4">
          <div className="flex items-center justify-between text-xs text-[#9cb0be]">
            <span>الغياب</span>
            <BarChart3 className="w-4 h-4 text-[#f87171] shrink-0" />
          </div>
          <p className="mt-1.5 font-display text-2xl font-bold text-[#f87171] tabular-nums">
            {summary.serviceAbsent}
            <span className="text-xs sm:text-sm font-normal text-[#9cb0be] mr-1">
              ({summary.absentPct}%)
            </span>
          </p>
          <p className="mt-0.5 text-xs text-[#738998] tabular-nums">
            في الفترة المختارة
          </p>
        </div>
      </div>

      {/* Visual Bar Chart + Monthly Harvest Breakdown */}
      <div className="bg-[#1c2a35] border border-[#273846] rounded-2xl p-4 sm:p-5 space-y-4">
        <div className="flex flex-wrap items-center justify-between gap-2">
          <h2 className="font-display text-base font-bold text-[#f0f5f9]">
            {period === 'year'
              ? `حصاد شهور سنة ${selectedYear}`
              : 'مقارنة حضور القداس والخدمة والغياب'}
          </h2>
          <div className="flex flex-wrap items-center gap-3 text-xs text-[#9cb0be]">
            <span className="inline-flex items-center gap-1.5">
              <span className="w-2.5 h-2.5 rounded-sm bg-[#eab85b]" />
              القداس
            </span>
            <span className="inline-flex items-center gap-1.5">
              <span className="w-2.5 h-2.5 rounded-sm bg-[#34d399]" />
              الخدمة
            </span>
            <span className="inline-flex items-center gap-1.5">
              <span className="w-2.5 h-2.5 rounded-sm bg-[#f87171]" />
              غياب
            </span>
          </div>
        </div>

        {summary.totalEntries === 0 && !visitationStats.hasData ? (
          <div className="py-10 text-center text-sm text-[#738998]">
            لا توجد بيانات مسجلة في {periodLabel} بعد.
          </div>
        ) : (
          <div className="space-y-3">
            {chartBuckets.map((b) => (
              <div key={b.label} className="space-y-1">
                <div className="flex flex-wrap items-center justify-between gap-x-3 gap-y-0.5 text-xs tabular-nums">
                  <span className="font-semibold text-[#f0f5f9]">{b.label}</span>
                  <span className="text-[#9cb0be]">
                    قداس: {b.liturgy} · خدمة: {b.service} · غياب: {b.absent}
                    {b.visitationDone > 0 && ` · افتقاد: ${b.visitationDone}`}
                  </span>
                </div>
                <div className="space-y-1">
                  <div className="h-2 w-full rounded-full bg-[#0e171f] overflow-hidden">
                    <div
                      className="h-full rounded-full bg-[#eab85b] transition-all duration-300"
                      style={{ width: `${Math.round((b.liturgy / maxBarValue) * 100)}%` }}
                    />
                  </div>
                  <div className="h-2 w-full rounded-full bg-[#0e171f] overflow-hidden">
                    <div
                      className="h-full rounded-full bg-[#34d399] transition-all duration-300"
                      style={{ width: `${Math.round((b.service / maxBarValue) * 100)}%` }}
                    />
                  </div>
                  <div className="h-2 w-full rounded-full bg-[#0e171f] overflow-hidden">
                    <div
                      className="h-full rounded-full bg-[#f87171] transition-all duration-300"
                      style={{ width: `${Math.round((b.absent / maxBarValue) * 100)}%` }}
                    />
                  </div>
                </div>
              </div>
            ))}
          </div>
        )}
      </div>

      {/* Visitation Harvest for Selected Period */}
      <div className="bg-[#1c2a35] border border-[#273846] rounded-2xl p-4 sm:p-5 space-y-3">
        <div className="flex flex-wrap items-center justify-between gap-2">
          <h2 className="font-display text-base font-bold text-[#f0f5f9]">
            حصاد الافتقاد ({periodLabel})
          </h2>
          <span className="text-xs text-[#84c1e4] font-bold tabular-nums">
            تم {visitationStats.donePct}%
          </span>
        </div>

        <div className="h-3 w-full rounded-full bg-[#0e171f] overflow-hidden flex">
          <div className="h-full bg-[#34d399]" style={{ width: `${visitationStats.donePct}%` }} />
          <div className="h-full bg-[#eab85b]" style={{ width: `${visitationStats.noAnswerPct}%` }} />
          <div className="h-full bg-[#f87171]" style={{ width: `${visitationStats.busyPct}%` }} />
        </div>

        <div className="grid grid-cols-2 sm:grid-cols-4 gap-2 text-xs text-[#9cb0be] tabular-nums">
          <span>تم الافتقاد: <strong className="text-[#34d399]">{visitationStats.done}</strong></span>
          <span>لم يرد: <strong className="text-[#eab85b]">{visitationStats.noAnswer}</strong></span>
          <span>مشغول: <strong className="text-[#f87171]">{visitationStats.busy}</strong></span>
          <span>قيد الانتظار: <strong className="text-[#84c1e4]">{visitationStats.pending}</strong></span>
        </div>
      </div>

      {/* Top Committed Students & Needs Follow-up */}
      <div className="grid grid-cols-1 md:grid-cols-2 gap-4">
        <div className="bg-[#1c2a35] border border-[#273846] rounded-2xl p-4 sm:p-5 space-y-3 min-w-0">
          <h2 className="font-display text-base font-bold text-[#34d399] inline-flex items-center gap-2">
            <Award className="w-4 h-4 shrink-0" />
            أبطال المواظبة في {period === 'year' ? selectedYear : 'الفترة'}
          </h2>
          {studentBreakdown.top.length === 0 ? (
            <p className="text-xs text-[#738998]">لا توجد بيانات كافية بعد.</p>
          ) : (
            <div className="divide-y divide-[#273846]/70">
              {studentBreakdown.top.map((row) => (
                <div
                  key={row.student.id}
                  className="py-2.5 flex items-center justify-between gap-2 text-sm min-w-0"
                >
                  <span className="font-semibold text-[#f0f5f9] truncate">{row.student.name}</span>
                  <span className="text-xs text-[#9cb0be] tabular-nums shrink-0">
                    قداس: <strong className="text-[#eab85b]">{row.liturgy}</strong> · خدمة:{' '}
                    <strong className="text-[#34d399]">{row.service}</strong>
                  </span>
                </div>
              ))}
            </div>
          )}
        </div>

        <div className="bg-[#1c2a35] border border-[#273846] rounded-2xl p-4 sm:p-5 space-y-3 min-w-0">
          <h2 className="font-display text-base font-bold text-[#f87171] inline-flex items-center gap-2">
            <AlertCircle className="w-4 h-4 shrink-0" />
            يحتاجون متابعة وافتقاد
          </h2>
          {studentBreakdown.absentMost.length === 0 ? (
            <p className="text-xs text-[#738998]">لا يوجد غياب مسجل في هذه الفترة.</p>
          ) : (
            <div className="divide-y divide-[#273846]/70">
              {studentBreakdown.absentMost.map((row) => (
                <div
                  key={row.student.id}
                  className="py-2.5 flex items-center justify-between gap-2 text-sm min-w-0"
                >
                  <span className="font-semibold text-[#f0f5f9] truncate">{row.student.name}</span>
                  <span className="text-xs text-[#f87171] font-bold tabular-nums shrink-0">
                    غاب {row.absent} {row.absent === 1 ? 'مرة' : 'مرات'}
                  </span>
                </div>
              ))}
            </div>
          )}
        </div>
      </div>
    </div>
  );
}
