import { useMemo, useState } from 'react';
import {
  Shuffle,
  Check,
  Phone,
  MapPin,
  Loader2,
  Users,
  StickyNote,
  UserCheck,
  PhoneMissed,
  PhoneOff,
  Clock,
  ChevronRight,
  ChevronLeft,
  CalendarDays,
} from 'lucide-react';
import { buildEqualVisitationPlan } from '../utils/visitation';
import { sanitizeTelHref } from '../utils/security';
import {
  formatArabicFullDateTime,
  formatArabicFullFriday,
  formatArabicShortDate,
  getLatestFriday,
  getWeekNumberForFriday,
  getWeeksInYearGroupedByMonth,
  toDateKey,
} from '../utils/dates';
import {
  getEffectiveVisitationStatus,
  LIMITS,
  VISITATION_STATUS_LABELS,
  type AttendanceRecord,
  type Servant,
  type Student,
  type VisitationAssignment,
  type VisitationStatus,
} from '../types';

interface VisitationViewProps {
  students: Student[];
  servants: Servant[];
  assignments: VisitationAssignment[];
  latestAttendanceByStudent: Record<string, AttendanceRecord | undefined>;
  selectedYear: number;
  onSelectYear: (year: number) => void;
  selectedWeekKey: string;
  onSelectWeekKey: (weekKey: string) => void;
  currentUserUid: string;
  onAssignSelected: (
    weekKey: string,
    weekNumber: number,
    selectedStudents: Student[],
    servant: Servant,
  ) => Promise<void>;
  onApplyEqualSplit: (
    weekKey: string,
    weekNumber: number,
    plan: ReturnType<typeof buildEqualVisitationPlan>,
  ) => Promise<void>;
  onUpdateStatus: (
    weekKey: string,
    weekNumber: number,
    student: Student,
    assignment: VisitationAssignment | undefined,
    status: VisitationStatus,
    note: string,
  ) => Promise<void>;
  onGoToStudents: () => void;
  onGoToServants: () => void;
}

type FilterMode = 'all' | 'mine' | 'pending' | 'done' | 'no_answer' | 'busy' | 'unassigned';

export function VisitationView({
  students,
  servants,
  assignments,
  latestAttendanceByStudent,
  selectedYear,
  onSelectYear,
  selectedWeekKey,
  onSelectWeekKey,
  currentUserUid,
  onAssignSelected,
  onApplyEqualSplit,
  onUpdateStatus,
  onGoToStudents,
  onGoToServants,
}: VisitationViewProps) {
  const [viewMode, setViewMode] = useState<'calendar' | 'sheet'>('calendar');

  const [filter, setFilter] = useState<FilterMode>('all');
  const [selectedIds, setSelectedIds] = useState<string[]>([]);
  const [targetServantId, setTargetServantId] = useState('');
  const [assigning, setAssigning] = useState(false);
  const [distributing, setDistributing] = useState(false);
  const [savingStudentId, setSavingStudentId] = useState<string | null>(null);
  const [editingNoteId, setEditingNoteId] = useState<string | null>(null);
  const [noteDraft, setNoteDraft] = useState('');

  const latestFridayKey = useMemo(() => toDateKey(getLatestFriday()), []);
  const selectedWeekNumber = useMemo(
    () => getWeekNumberForFriday(selectedWeekKey),
    [selectedWeekKey],
  );

  const monthGroups = useMemo(
    () => getWeeksInYearGroupedByMonth(selectedYear),
    [selectedYear],
  );

  const activeStudents = useMemo(
    () =>
      students
        .filter((s) => s.active)
        .sort((a, b) => a.name.localeCompare(b.name, 'ar')),
    [students],
  );

  const activeServants = useMemo(
    () =>
      servants
        .filter((s) => s.active)
        .sort((a, b) => a.name.localeCompare(b.name, 'ar')),
    [servants],
  );

  // Per-week summary counts across all weeks of the year
  const summaryByWeek = useMemo(() => {
    const m: Record<string, { assigned: number; done: number; noAnswer: number; busy: number }> = {};
    for (const a of assignments) {
      const wk = a.weekKey || latestFridayKey;
      const cur = m[wk] ?? { assigned: 0, done: 0, noAnswer: 0, busy: 0 };
      cur.assigned++;
      const st = getEffectiveVisitationStatus(a);
      if (st === 'done') cur.done++;
      else if (st === 'no_answer') cur.noAnswer++;
      else if (st === 'busy') cur.busy++;
      m[wk] = cur;
    }
    return m;
  }, [assignments, latestFridayKey]);

  // Assignments belonging to the currently selected week
  const weekAssignmentMap = useMemo(() => {
    const m: Record<string, VisitationAssignment> = {};
    for (const a of assignments) {
      const wk = a.weekKey || latestFridayKey;
      if (wk === selectedWeekKey) {
        m[a.studentId] = a;
      }
    }
    return m;
  }, [assignments, selectedWeekKey, latestFridayKey]);

  const effectiveTargetServant = useMemo(() => {
    if (targetServantId) {
      const found = activeServants.find((s) => s.id === targetServantId);
      if (found) return found;
    }
    return activeServants[0];
  }, [targetServantId, activeServants]);

  const myServantIds = useMemo(
    () => activeServants.filter((s) => s.linkedUid === currentUserUid).map((s) => s.id),
    [activeServants, currentUserUid],
  );

  const stats = useMemo(() => {
    let done = 0;
    let noAnswer = 0;
    let busy = 0;
    let pending = 0;
    let unassigned = 0;
    let mine = 0;

    for (const s of activeStudents) {
      const a = weekAssignmentMap[s.id];
      if (!a) {
        unassigned++;
        pending++;
      } else {
        const st = getEffectiveVisitationStatus(a);
        if (st === 'done') done++;
        else if (st === 'no_answer') noAnswer++;
        else if (st === 'busy') busy++;
        else pending++;
        if (a.servantUid === currentUserUid || myServantIds.includes(a.servantId)) {
          mine++;
        }
      }
    }
    return { done, noAnswer, busy, pending, unassigned, mine };
  }, [activeStudents, weekAssignmentMap, currentUserUid, myServantIds]);

  const filteredStudents = useMemo(() => {
    return activeStudents.filter((s) => {
      const a = weekAssignmentMap[s.id];
      const st = a ? getEffectiveVisitationStatus(a) : 'pending';
      if (filter === 'mine') {
        return Boolean(a && (a.servantUid === currentUserUid || myServantIds.includes(a.servantId)));
      }
      if (filter === 'unassigned') return !a;
      if (filter === 'done') return st === 'done';
      if (filter === 'no_answer') return st === 'no_answer';
      if (filter === 'busy') return st === 'busy';
      if (filter === 'pending') return st === 'pending';
      return true;
    });
  }, [activeStudents, weekAssignmentMap, filter, currentUserUid, myServantIds]);

  const openWeek = (weekKey: string) => {
    onSelectWeekKey(weekKey);
    setSelectedIds([]);
    setFilter('all');
    setEditingNoteId(null);
    setViewMode('sheet');
  };

  const toggleSelect = (id: string) => {
    setSelectedIds((prev) =>
      prev.includes(id) ? prev.filter((x) => x !== id) : [...prev, id],
    );
  };

  const selectAllVisible = () => {
    const visibleIds = filteredStudents.map((s) => s.id);
    const allSelected = visibleIds.every((id) => selectedIds.includes(id));
    if (allSelected) {
      setSelectedIds((prev) => prev.filter((id) => !visibleIds.includes(id)));
    } else {
      setSelectedIds(Array.from(new Set([...selectedIds, ...visibleIds])));
    }
  };

  const handleAssignManual = async () => {
    if (!effectiveTargetServant || selectedIds.length === 0) return;
    const chosen = activeStudents.filter((s) => selectedIds.includes(s.id));
    if (chosen.length === 0) return;
    setAssigning(true);
    try {
      await onAssignSelected(selectedWeekKey, selectedWeekNumber, chosen, effectiveTargetServant);
      setSelectedIds([]);
    } finally {
      setAssigning(false);
    }
  };

  const handleEqualSplit = async () => {
    const plan = buildEqualVisitationPlan(activeStudents, activeServants, {
      prioritizeAbsent: true,
      latestAttendanceByStudent,
    });
    if (plan.length === 0) return;
    setDistributing(true);
    try {
      await onApplyEqualSplit(selectedWeekKey, selectedWeekNumber, plan);
      setSelectedIds([]);
    } finally {
      setDistributing(false);
    }
  };

  const handleStatusChange = async (student: Student, status: VisitationStatus) => {
    const a = weekAssignmentMap[student.id];
    setSavingStudentId(student.id);
    try {
      await onUpdateStatus(selectedWeekKey, selectedWeekNumber, student, a, status, a?.note ?? '');
    } finally {
      setSavingStudentId(null);
    }
  };

  const handleSaveNote = async (student: Student) => {
    const a = weekAssignmentMap[student.id];
    const currentStatus = a ? getEffectiveVisitationStatus(a) : 'pending';
    setSavingStudentId(student.id);
    try {
      await onUpdateStatus(
        selectedWeekKey,
        selectedWeekNumber,
        student,
        a,
        currentStatus,
        noteDraft.trim().slice(0, LIMITS.NOTES),
      );
      setEditingNoteId(null);
    } finally {
      setSavingStudentId(null);
    }
  };

  // ---------- Calendar View: Week 1 to Week 52/53 of the Year ----------
  if (viewMode === 'calendar') {
    return (
      <div className="max-w-5xl mx-auto px-4 sm:px-6 py-5 space-y-5">
        <div className="flex flex-col sm:flex-row sm:items-center justify-between gap-3">
          <div>
            <h1 className="font-display text-2xl font-bold text-[#84c1e4]">
              افتقاد أسابيع السنة
            </h1>
            <p className="mt-1 text-xs sm:text-sm text-[#9cb0be]">
              اختر الأسبوع لتحديد الخدام ومتابعة من تم افتقاده ووقت وتاريخ الافتقاد
            </p>
          </div>

          <div className="inline-flex items-center gap-2 self-start bg-[#15212b] border border-[#273846] rounded-xl p-1">
            <button
              type="button"
              onClick={() => onSelectYear(selectedYear - 1)}
              aria-label="السنة السابقة"
              className="min-h-[38px] min-w-[38px] rounded-lg hover:bg-[#1c2a35] text-[#f0f5f9] flex items-center justify-center cursor-pointer"
            >
              <ChevronRight className="w-4 h-4" />
            </button>
            <span className="font-display font-bold text-base text-[#84c1e4] px-2 tabular-nums">
              {selectedYear}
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

        <div className="space-y-5">
          {monthGroups.map((group) => (
            <section key={group.monthIndex} className="space-y-2.5">
              <h2 className="font-display text-base font-bold text-[#f0f5f9] px-1">
                {group.monthName} {selectedYear}
              </h2>
              <div className="grid grid-cols-2 sm:grid-cols-3 lg:grid-cols-4 gap-2.5">
                {group.weeks.map((wk) => {
                  const sum = summaryByWeek[wk.fridayKey];
                  const isCurrent = wk.fridayKey === latestFridayKey;
                  return (
                    <button
                      key={wk.fridayKey}
                      type="button"
                      onClick={() => openWeek(wk.fridayKey)}
                      className={`text-right rounded-2xl p-3.5 border transition-colors cursor-pointer ${
                        isCurrent
                          ? 'bg-[#203747] border-[#84c1e4]/60 hover:bg-[#274458]'
                          : 'bg-[#1c2a35] border-[#273846] hover:bg-[#233442]'
                      }`}
                    >
                      <div className="flex items-center justify-between gap-2">
                        <span className="font-display text-sm font-bold text-[#84c1e4] tabular-nums">
                          الأسبوع {wk.weekNumber}
                        </span>
                        <CalendarDays
                          className={`w-4 h-4 shrink-0 ${
                            isCurrent ? 'text-[#eab85b]' : 'text-[#738998]'
                          }`}
                        />
                      </div>
                      <p className="mt-1 text-xs font-medium text-[#f0f5f9] tabular-nums">
                        جمعة {formatArabicShortDate(wk.fridayKey)}
                      </p>
                      {sum && sum.assigned > 0 ? (
                        <p className="mt-1.5 text-[11px] text-[#9cb0be] tabular-nums">
                          تم: <strong className="text-[#34d399]">{sum.done}</strong>
                          <span className="mx-1" aria-hidden="true">·</span>
                          لم يرد: <strong className="text-[#eab85b]">{sum.noAnswer}</strong>
                        </p>
                      ) : (
                        <p className="mt-1.5 text-[11px] text-[#738998]">
                          {isCurrent ? 'الأسبوع الحالي' : 'لم يُسجّل بعد'}
                        </p>
                      )}
                    </button>
                  );
                })}
              </div>
            </section>
          ))}
        </div>
      </div>
    );
  }

  // ---------- Sheet View: Selected Week's Visitation ----------
  if (activeStudents.length === 0 || activeServants.length === 0) {
    return (
      <div className="max-w-5xl mx-auto px-4 sm:px-6 py-5 space-y-4">
        <button
          type="button"
          onClick={() => setViewMode('calendar')}
          className="inline-flex items-center gap-1 text-xs font-semibold text-[#84c1e4] hover:underline cursor-pointer"
        >
          <ChevronRight className="w-4 h-4" />
          رجوع لكل أسابيع السنة
        </button>
        <div className="bg-[#1c2a35] border border-[#273846] rounded-2xl p-8 text-center">
          <div className="w-12 h-12 mx-auto mb-3 rounded-xl bg-[#4c3718] flex items-center justify-center text-[#eab85b]">
            <Users className="w-6 h-6" />
          </div>
          <p className="font-display text-base font-bold text-[#f0f5f9]">
            {activeStudents.length === 0 ? 'أضف المخدومين أولاً' : 'أضف أسماء الخدام أولاً'}
          </p>
          <p className="mt-1 text-sm text-[#9cb0be]">
            لتقسيم افتقاد هذا الأسبوع يجب وجود مخدومين وخدام في الفصل.
          </p>
          <button
            type="button"
            onClick={activeStudents.length === 0 ? onGoToStudents : onGoToServants}
            className="mt-4 min-h-[44px] px-6 rounded-xl bg-[#84c1e4] text-[#0e171f] font-display font-bold text-sm cursor-pointer"
          >
            {activeStudents.length === 0 ? 'الذهاب للمخدومين' : 'الذهاب للخدام'}
          </button>
        </div>
      </div>
    );
  }

  const allVisibleSelected =
    filteredStudents.length > 0 && filteredStudents.every((s) => selectedIds.includes(s.id));

  return (
    <div className="max-w-5xl mx-auto px-4 sm:px-6 py-5 space-y-5">
      <div className="flex flex-col sm:flex-row sm:items-center justify-between gap-3">
        <div>
          <button
            type="button"
            onClick={() => setViewMode('calendar')}
            className="inline-flex items-center gap-1 text-xs font-semibold text-[#84c1e4] hover:underline mb-1 cursor-pointer"
          >
            <ChevronRight className="w-4 h-4" />
            رجوع لكل أسابيع السنة
          </button>
          <h1 className="font-display text-2xl font-bold text-[#84c1e4] tabular-nums">
            افتقاد الأسبوع {selectedWeekNumber}
          </h1>
          <p className="mt-0.5 text-xs sm:text-sm text-[#9cb0be]">
            {formatArabicFullFriday(selectedWeekKey)} · يُسجل اليوم والساعة تلقائياً عند الضغط على تم
          </p>
        </div>

        <button
          type="button"
          onClick={() => void handleEqualSplit()}
          disabled={distributing}
          className="min-h-[42px] px-4 rounded-xl bg-[#15212b] border border-[#273846] hover:bg-[#233442] text-[#f0f5f9] text-xs sm:text-sm font-semibold inline-flex items-center gap-1.5 self-start cursor-pointer disabled:opacity-50"
        >
          {distributing ? (
            <Loader2 className="w-4 h-4 animate-spin" />
          ) : (
            <Shuffle className="w-4 h-4 text-[#eab85b]" />
          )}
          تقسيم تلقائي بالتساوي لهذا الأسبوع
        </button>
      </div>

      {/* Manual Multi-Select Assignment Bar */}
      <div className="bg-[#1c2a35] border border-[#273846] rounded-2xl p-4 flex flex-col md:flex-row md:items-center justify-between gap-3">
        <div className="flex flex-wrap items-center gap-3">
          <button
            type="button"
            onClick={selectAllVisible}
            className="min-h-[40px] px-3.5 rounded-xl bg-[#0e171f] border border-[#273846] text-xs font-semibold text-[#f0f5f9] inline-flex items-center gap-2 cursor-pointer"
          >
            <span
              className={`w-4 h-4 rounded border flex items-center justify-center ${
                allVisibleSelected
                  ? 'bg-[#84c1e4] border-[#84c1e4] text-[#0e171f]'
                  : 'border-[#738998]'
              }`}
            >
              {allVisibleSelected && <Check className="w-3 h-3 stroke-[3]" />}
            </span>
            {allVisibleSelected ? 'إلغاء تحديد الكل' : 'تحديد الكل'}
          </button>
          <span className="text-xs sm:text-sm text-[#9cb0be] tabular-nums">
            المحدد: <strong className="text-[#84c1e4]">{selectedIds.length}</strong> مخدوم
          </span>
        </div>

        <div className="flex flex-wrap items-center gap-2">
          <select
            aria-label="اختر الخادم المسؤول"
            value={effectiveTargetServant?.id ?? ''}
            onChange={(e) => setTargetServantId(e.target.value)}
            className="min-h-[42px] px-3 rounded-xl bg-[#0e171f] border border-[#273846] text-sm text-[#f0f5f9] focus:outline-none focus:border-[#84c1e4]"
          >
            {activeServants.map((srv) => (
              <option key={srv.id} value={srv.id}>
                الخادم: {srv.name}
              </option>
            ))}
          </select>

          <button
            type="button"
            onClick={() => void handleAssignManual()}
            disabled={assigning || selectedIds.length === 0 || !effectiveTargetServant}
            className="min-h-[42px] px-5 rounded-xl bg-[#84c1e4] hover:bg-[#9ad0ee] text-[#0e171f] font-display font-bold text-sm inline-flex items-center gap-2 cursor-pointer disabled:opacity-40"
          >
            {assigning ? <Loader2 className="w-4 h-4 animate-spin" /> : <UserCheck className="w-4 h-4" />}
            تعيين المحدد للخادم
          </button>
        </div>
      </div>

      {/* Summary Counts */}
      <div className="grid grid-cols-2 sm:grid-cols-4 gap-3">
        <div className="bg-[#1c2a35] border border-[#273846] rounded-2xl p-3.5">
          <p className="text-xs text-[#9cb0be]">تم الافتقاد ✓</p>
          <p className="mt-1 font-display text-2xl font-bold text-[#34d399] tabular-nums">
            {stats.done}
          </p>
        </div>
        <div className="bg-[#1c2a35] border border-[#273846] rounded-2xl p-3.5">
          <p className="text-xs text-[#9cb0be]">لم يرد</p>
          <p className="mt-1 font-display text-2xl font-bold text-[#eab85b] tabular-nums">
            {stats.noAnswer}
          </p>
        </div>
        <div className="bg-[#1c2a35] border border-[#273846] rounded-2xl p-3.5">
          <p className="text-xs text-[#9cb0be]">مشغول</p>
          <p className="mt-1 font-display text-2xl font-bold text-[#f87171] tabular-nums">
            {stats.busy}
          </p>
        </div>
        <div className="bg-[#1c2a35] border border-[#273846] rounded-2xl p-3.5">
          <p className="text-xs text-[#9cb0be]">لم يتم</p>
          <p className="mt-1 font-display text-2xl font-bold text-[#84c1e4] tabular-nums">
            {stats.pending}
          </p>
        </div>
      </div>

      {/* Filter Tabs */}
      <div className="flex items-center gap-1.5 overflow-x-auto pb-1">
        {(
          [
            ['all', `الكل (${activeStudents.length})`],
            ['mine', `افتقادي (${stats.mine})`],
            ['pending', `لم يتم (${stats.pending})`],
            ['done', `تم (${stats.done})`],
            ['no_answer', `لم يرد (${stats.noAnswer})`],
            ['busy', `مشغول (${stats.busy})`],
            ['unassigned', `غير موزع (${stats.unassigned})`],
          ] as [FilterMode, string][]
        ).map(([key, label]) => (
          <button
            key={key}
            type="button"
            onClick={() => setFilter(key)}
            className={`shrink-0 min-h-[38px] px-3.5 rounded-xl text-xs font-semibold tabular-nums cursor-pointer whitespace-nowrap ${
              filter === key
                ? 'bg-[#203747] text-[#84c1e4] border border-[#84c1e4]/40'
                : 'bg-[#15212b] text-[#9cb0be] border border-transparent hover:text-[#f0f5f9]'
            }`}
          >
            {label}
          </button>
        ))}
      </div>

      {/* Student Visitation Rows */}
      <div className="space-y-2.5">
        {filteredStudents.length === 0 ? (
          <div className="bg-[#1c2a35] border border-[#273846] rounded-2xl p-6 text-center text-sm text-[#9cb0be]">
            لا توجد أسماء ضمن هذا الفلتر حالياً.
          </div>
        ) : (
          filteredStudents.map((student) => {
            const a = weekAssignmentMap[student.id];
            const status = a ? getEffectiveVisitationStatus(a) : 'pending';
            const att = latestAttendanceByStudent[student.id];
            const selected = selectedIds.includes(student.id);
            const isSaving = savingStudentId === student.id;
            const isEditing = editingNoteId === student.id;
            const timestampText = a?.visitedAt ? formatArabicFullDateTime(a.visitedAt) : '';

            return (
              <div
                key={student.id}
                className={`bg-[#1c2a35] border rounded-2xl p-4 space-y-3 transition-colors ${
                  selected ? 'border-[#84c1e4]' : 'border-[#273846]'
                }`}
              >
                <div className="flex flex-col lg:flex-row lg:items-center justify-between gap-3">
                  <div className="flex items-start gap-3 min-w-0">
                    <button
                      type="button"
                      onClick={() => toggleSelect(student.id)}
                      aria-label={`تحديد ${student.name}`}
                      className="min-h-[40px] min-w-[40px] -mr-1 rounded-xl flex items-center justify-center shrink-0 hover:bg-[#233442] cursor-pointer"
                    >
                      <span
                        className={`w-5 h-5 rounded-md border flex items-center justify-center transition-colors ${
                          selected
                            ? 'bg-[#84c1e4] border-[#84c1e4] text-[#0e171f]'
                            : 'border-[#738998]'
                        }`}
                      >
                        {selected && <Check className="w-3.5 h-3.5 stroke-[3]" />}
                      </span>
                    </button>

                    <div className="min-w-0">
                      <div className="flex items-center gap-2">
                        <h3 className="font-display text-base font-bold text-[#f0f5f9] truncate">
                          {student.name}
                        </h3>
                        {isSaving && (
                          <Loader2 className="w-3.5 h-3.5 text-[#84c1e4] animate-spin shrink-0" />
                        )}
                      </div>

                      <p className="mt-0.5 text-xs text-[#9cb0be] leading-relaxed">
                        <span>
                          الخادم:{' '}
                          <strong className={a ? 'text-[#84c1e4]' : 'text-[#738998]'}>
                            {a ? a.servantName : 'غير محدد'}
                          </strong>
                        </span>
                        <span className="mx-1.5" aria-hidden="true">·</span>
                        <span
                          className={
                            status === 'done'
                              ? 'text-[#34d399] font-semibold'
                              : status === 'no_answer'
                                ? 'text-[#eab85b] font-semibold'
                                : status === 'busy'
                                  ? 'text-[#f87171] font-semibold'
                                  : 'text-[#9cb0be]'
                          }
                        >
                          {VISITATION_STATUS_LABELS[status]}
                        </span>
                        {att && (
                          <>
                            <span className="mx-1.5" aria-hidden="true">·</span>
                            <span
                              className={
                                att.meetingStatus === 'absent'
                                  ? 'text-[#f87171]'
                                  : 'text-[#34d399]'
                              }
                            >
                              {att.meetingStatus === 'absent' ? 'غاب آخر جمعة' : 'حضر آخر جمعة'}
                            </span>
                          </>
                        )}
                      </p>

                      {/* Exact automatic date & time stamp */}
                      {timestampText && status !== 'pending' && (
                        <p className="mt-1 text-xs text-[#eab85b] tabular-nums inline-flex flex-wrap items-center gap-1">
                          <Clock className="w-3.5 h-3.5 shrink-0" />
                          <span>{timestampText}</span>
                          {a?.visitedByName && (
                            <span className="text-[#9cb0be]"> · بواسطة {a.visitedByName}</span>
                          )}
                        </p>
                      )}

                      {(student.parentPhone || student.address) && (
                        <div className="mt-1 flex flex-wrap items-center gap-x-3 gap-y-1 text-xs text-[#9cb0be]">
                          {student.parentPhone && (
                            <a
                              href={sanitizeTelHref(student.parentPhone)}
                              className="inline-flex items-center gap-1 text-[#84c1e4] hover:underline tabular-nums"
                              dir="ltr"
                            >
                              <Phone className="w-3.5 h-3.5" />
                              {student.parentPhone}
                            </a>
                          )}
                          {student.address && (
                            <span className="inline-flex items-center gap-1">
                              <MapPin className="w-3.5 h-3.5 text-[#738998]" />
                              {student.address}
                            </span>
                          )}
                        </div>
                      )}

                      {a?.note && (
                        <p className="mt-1 text-xs text-[#f0f5f9]/85">ملاحظة: {a.note}</p>
                      )}
                    </div>
                  </div>

                  {/* Quick 4-state status buttons */}
                  <div className="flex flex-wrap items-center gap-1.5 shrink-0">
                    <button
                      type="button"
                      onClick={() => void handleStatusChange(student, 'done')}
                      className={`min-h-[38px] px-3 rounded-xl text-xs font-bold inline-flex items-center gap-1 cursor-pointer transition-colors ${
                        status === 'done'
                          ? 'bg-[#10b981]/25 text-[#34d399] border border-[#34d399]/50'
                          : 'bg-[#15212b] text-[#9cb0be] border border-[#273846] hover:text-[#f0f5f9]'
                      }`}
                    >
                      <Check className="w-3.5 h-3.5" />
                      تم
                    </button>
                    <button
                      type="button"
                      onClick={() => void handleStatusChange(student, 'no_answer')}
                      className={`min-h-[38px] px-3 rounded-xl text-xs font-bold inline-flex items-center gap-1 cursor-pointer transition-colors ${
                        status === 'no_answer'
                          ? 'bg-[#4c3718] text-[#eab85b] border border-[#eab85b]/50'
                          : 'bg-[#15212b] text-[#9cb0be] border border-[#273846] hover:text-[#f0f5f9]'
                      }`}
                    >
                      <PhoneMissed className="w-3.5 h-3.5" />
                      لم يرد
                    </button>
                    <button
                      type="button"
                      onClick={() => void handleStatusChange(student, 'busy')}
                      className={`min-h-[38px] px-3 rounded-xl text-xs font-bold inline-flex items-center gap-1 cursor-pointer transition-colors ${
                        status === 'busy'
                          ? 'bg-[#ef4444]/20 text-[#f87171] border border-[#f87171]/50'
                          : 'bg-[#15212b] text-[#9cb0be] border border-[#273846] hover:text-[#f0f5f9]'
                      }`}
                    >
                      <PhoneOff className="w-3.5 h-3.5" />
                      مشغول
                    </button>
                    <button
                      type="button"
                      onClick={() => void handleStatusChange(student, 'pending')}
                      className={`min-h-[38px] px-3 rounded-xl text-xs font-bold inline-flex items-center gap-1 cursor-pointer transition-colors ${
                        status === 'pending'
                          ? 'bg-[#203747] text-[#84c1e4] border border-[#84c1e4]/40'
                          : 'bg-[#15212b] text-[#9cb0be] border border-[#273846] hover:text-[#f0f5f9]'
                      }`}
                    >
                      <Clock className="w-3.5 h-3.5" />
                      لم يتم
                    </button>

                    <button
                      type="button"
                      onClick={() => {
                        if (isEditing) {
                          setEditingNoteId(null);
                        } else {
                          setNoteDraft(a?.note ?? '');
                          setEditingNoteId(student.id);
                        }
                      }}
                      aria-label="إضافة ملاحظة"
                      className={`min-h-[38px] min-w-[38px] rounded-xl border flex items-center justify-center cursor-pointer ${
                        a?.note
                          ? 'bg-[#203747] border-[#84c1e4]/40 text-[#84c1e4]'
                          : 'bg-[#15212b] border-[#273846] text-[#9cb0be] hover:text-[#f0f5f9]'
                      }`}
                    >
                      <StickyNote className="w-4 h-4" />
                    </button>
                  </div>
                </div>

                {isEditing && (
                  <div className="pt-2.5 border-t border-[#273846] flex flex-col sm:flex-row gap-2">
                    <input
                      type="text"
                      maxLength={LIMITS.NOTES}
                      value={noteDraft}
                      onChange={(e) => setNoteDraft(e.target.value)}
                      placeholder="اكتب ملاحظة الافتقاد..."
                      className="flex-1 min-h-[40px] px-3 rounded-xl bg-[#0e171f] border border-[#273846] text-sm text-[#f0f5f9] focus:outline-none focus:border-[#84c1e4]"
                    />
                    <div className="flex gap-2">
                      <button
                        type="button"
                        onClick={() => void handleSaveNote(student)}
                        className="min-h-[40px] px-4 rounded-xl bg-[#84c1e4] text-[#0e171f] text-sm font-bold cursor-pointer"
                      >
                        حفظ الملاحظة
                      </button>
                      <button
                        type="button"
                        onClick={() => setEditingNoteId(null)}
                        className="min-h-[40px] px-3 rounded-xl bg-[#15212b] text-[#9cb0be] text-sm cursor-pointer"
                      >
                        إلغاء
                      </button>
                    </div>
                  </div>
                )}
              </div>
            );
          })
        )}
      </div>
    </div>
  );
}
