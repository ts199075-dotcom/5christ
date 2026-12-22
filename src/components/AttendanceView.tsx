import { useMemo, useState } from 'react';
import {
  CheckCircle2,
  XCircle,
  Church,
  Search,
  CheckCheck,
  StickyNote,
  ChevronRight,
  ChevronLeft,
  Clock,
  CalendarDays,
  Loader2,
} from 'lucide-react';
import {
  formatArabicFullFriday,
  formatArabicShortDate,
  getFridaysGroupedByMonth,
  getLatestFriday,
  toDateKey,
} from '../utils/dates';
import {
  FRIDAY_SCHEDULE,
  LIMITS,
  type AttendanceRecord,
  type LiturgyStatus,
  type MeetingStatus,
  type Student,
} from '../types';

interface AttendanceViewProps {
  students: Student[];
  selectedYear: number;
  onSelectYear: (year: number) => void;
  selectedDateKey: string;
  onSelectDateKey: (dateKey: string) => void;
  recordsForDate: AttendanceRecord[];
  allRecords: AttendanceRecord[];
  onUpsertAttendance: (
    studentId: string,
    updates: { meetingStatus: MeetingStatus; liturgyStatus: LiturgyStatus; note: string },
  ) => Promise<void>;
  onMarkAllPresent: (studentIds: string[]) => Promise<void>;
  onGoToStudents: () => void;
}

type FilterMode = 'all' | 'liturgy' | 'service' | 'absent_service' | 'unmarked';

export function AttendanceView({
  students,
  selectedYear,
  onSelectYear,
  selectedDateKey,
  onSelectDateKey,
  recordsForDate,
  allRecords,
  onUpsertAttendance,
  onMarkAllPresent,
  onGoToStudents,
}: AttendanceViewProps) {
  const [viewMode, setViewMode] = useState<'calendar' | 'sheet'>('calendar');
  const [search, setSearch] = useState('');
  const [filter, setFilter] = useState<FilterMode>('all');
  const [bulkLoading, setBulkLoading] = useState(false);
  const [savingId, setSavingId] = useState<string | null>(null);
  const [editingNoteId, setEditingNoteId] = useState<string | null>(null);
  const [noteDraft, setNoteDraft] = useState('');

  const latestFridayKey = useMemo(() => toDateKey(getLatestFriday()), []);

  const activeStudents = useMemo(
    () =>
      students
        .filter((s) => s.active)
        .sort((a, b) => a.name.localeCompare(b.name, 'ar')),
    [students],
  );

  const monthGroups = useMemo(
    () => getFridaysGroupedByMonth(selectedYear),
    [selectedYear],
  );

  // Per-Friday summary map for the full-year calendar
  const summaryByDate = useMemo(() => {
    const m: Record<string, { liturgy: number; service: number; recorded: number }> = {};
    for (const r of allRecords) {
      const cur = m[r.dateKey] ?? { liturgy: 0, service: 0, recorded: 0 };
      cur.recorded++;
      if (r.liturgyStatus === 'attended') cur.liturgy++;
      if (r.meetingStatus === 'present') cur.service++;
      m[r.dateKey] = cur;
    }
    return m;
  }, [allRecords]);

  const recordMap = useMemo(() => {
    const map: Record<string, AttendanceRecord> = {};
    for (const r of recordsForDate) {
      map[r.studentId] = r;
    }
    return map;
  }, [recordsForDate]);

  const stats = useMemo(() => {
    let servicePresent = 0;
    let serviceAbsent = 0;
    let liturgyPresent = 0;
    let unmarked = 0;
    for (const s of activeStudents) {
      const r = recordMap[s.id];
      if (!r) {
        unmarked++;
      } else {
        if (r.meetingStatus === 'present') servicePresent++;
        else serviceAbsent++;
        if (r.liturgyStatus === 'attended') liturgyPresent++;
      }
    }
    return { servicePresent, serviceAbsent, liturgyPresent, unmarked };
  }, [activeStudents, recordMap]);

  const filteredStudents = useMemo(() => {
    const q = search.trim().toLowerCase();
    return activeStudents.filter((s) => {
      if (q && !s.name.toLowerCase().includes(q)) return false;
      const r = recordMap[s.id];
      if (filter === 'liturgy') return r?.liturgyStatus === 'attended';
      if (filter === 'service') return r?.meetingStatus === 'present';
      if (filter === 'absent_service') return r?.meetingStatus === 'absent';
      if (filter === 'unmarked') return !r;
      return true;
    });
  }, [activeStudents, search, filter, recordMap]);

  const openFriday = (dateKey: string) => {
    onSelectDateKey(dateKey);
    setFilter('all');
    setSearch('');
    setViewMode('sheet');
  };

  const handleToggleLiturgy = async (studentId: string, nextLiturgy: LiturgyStatus) => {
    const existing = recordMap[studentId];
    setSavingId(studentId);
    try {
      await onUpsertAttendance(studentId, {
        liturgyStatus: nextLiturgy,
        meetingStatus: existing ? existing.meetingStatus : 'absent',
        note: existing?.note ?? '',
      });
    } finally {
      setSavingId(null);
    }
  };

  const handleToggleService = async (studentId: string, nextService: MeetingStatus) => {
    const existing = recordMap[studentId];
    setSavingId(studentId);
    try {
      await onUpsertAttendance(studentId, {
        meetingStatus: nextService,
        liturgyStatus: existing ? existing.liturgyStatus : 'missed',
        note: existing?.note ?? '',
      });
    } finally {
      setSavingId(null);
    }
  };

  const handleSaveNote = async (studentId: string) => {
    const existing = recordMap[studentId];
    setSavingId(studentId);
    try {
      await onUpsertAttendance(studentId, {
        meetingStatus: existing?.meetingStatus ?? 'present',
        liturgyStatus: existing?.liturgyStatus ?? 'missed',
        note: noteDraft.trim().slice(0, LIMITS.ATTENDANCE_NOTE),
      });
      setEditingNoteId(null);
    } finally {
      setSavingId(null);
    }
  };

  const handleMarkAll = async () => {
    const unmarkedIds = activeStudents.filter((s) => !recordMap[s.id]).map((s) => s.id);
    if (unmarkedIds.length === 0) return;
    setBulkLoading(true);
    try {
      await onMarkAllPresent(unmarkedIds);
    } finally {
      setBulkLoading(false);
    }
  };

  // ---------- Calendar View: ALL Fridays of the Year ----------
  if (viewMode === 'calendar') {
    return (
      <div className="max-w-5xl mx-auto px-4 sm:px-6 py-5 space-y-5">
        <div className="flex flex-col sm:flex-row sm:items-center justify-between gap-3">
          <div>
            <h1 className="font-display text-2xl font-bold text-[#84c1e4]">
              جمعات السنة والحضور
            </h1>
            <p className="mt-1 text-xs sm:text-sm text-[#9cb0be]">
              اضغط على أي جمعة لعرض وتسجيل حضور المخدومين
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

        {/* Weekly Friday Schedule Notice */}
        <div className="bg-[#15212b] border border-[#273846] rounded-2xl p-4 grid grid-cols-1 sm:grid-cols-2 gap-3 text-sm">
          <div className="flex items-center gap-3">
            <div className="w-10 h-10 shrink-0 rounded-xl bg-[#4c3718] flex items-center justify-center text-[#eab85b]">
              <Church className="w-5 h-5" />
            </div>
            <div>
              <p className="font-display font-bold text-[#f0f5f9]">القداس الإلهي</p>
              <p className="text-xs text-[#eab85b] tabular-nums">{FRIDAY_SCHEDULE.liturgy}</p>
            </div>
          </div>
          <div className="flex items-center gap-3">
            <div className="w-10 h-10 shrink-0 rounded-xl bg-[#203747] flex items-center justify-center text-[#84c1e4]">
              <Clock className="w-5 h-5" />
            </div>
            <div>
              <p className="font-display font-bold text-[#f0f5f9]">الخدمة (اجتماع الفصل)</p>
              <p className="text-xs text-[#84c1e4] tabular-nums">{FRIDAY_SCHEDULE.service}</p>
            </div>
          </div>
        </div>

        {/* All Fridays grouped by month */}
        <div className="space-y-5">
          {monthGroups.map((group) => (
            <section key={group.monthIndex} className="space-y-2.5">
              <h2 className="font-display text-base font-bold text-[#f0f5f9] px-1">
                {group.monthName} {selectedYear}
              </h2>
              <div className="grid grid-cols-2 sm:grid-cols-3 lg:grid-cols-4 gap-2.5">
                {group.fridays.map((dk) => {
                  const sum = summaryByDate[dk];
                  const isCurrent = dk === latestFridayKey;
                  return (
                    <button
                      key={dk}
                      type="button"
                      onClick={() => openFriday(dk)}
                      className={`text-right rounded-2xl p-3.5 border transition-colors cursor-pointer ${
                        isCurrent
                          ? 'bg-[#203747] border-[#84c1e4]/60 hover:bg-[#274458]'
                          : 'bg-[#1c2a35] border-[#273846] hover:bg-[#233442]'
                      }`}
                    >
                      <div className="flex items-center justify-between gap-2">
                        <span className="font-display text-sm font-bold text-[#f0f5f9] tabular-nums">
                          {formatArabicShortDate(dk)}
                        </span>
                        <CalendarDays
                          className={`w-4 h-4 shrink-0 ${
                            isCurrent ? 'text-[#84c1e4]' : 'text-[#738998]'
                          }`}
                        />
                      </div>
                      {sum && sum.recorded > 0 ? (
                        <p className="mt-2 text-xs text-[#9cb0be] tabular-nums leading-relaxed">
                          القداس: <strong className="text-[#eab85b]">{sum.liturgy}</strong>
                          <span className="mx-1" aria-hidden="true">·</span>
                          الخدمة: <strong className="text-[#34d399]">{sum.service}</strong>
                        </p>
                      ) : (
                        <p className="mt-2 text-xs text-[#738998]">
                          {isCurrent ? 'الجمعة الحالية' : 'لم يُسجّل بعد'}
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

  // ---------- Sheet View: Attendance inside one selected Friday ----------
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
            رجوع لكل جمعات السنة
          </button>
          <h1 className="font-display text-2xl font-bold text-[#84c1e4]">
            {formatArabicFullFriday(selectedDateKey)}
          </h1>
          <p className="mt-1 text-xs sm:text-sm text-[#9cb0be] tabular-nums">
            القداس: {FRIDAY_SCHEDULE.liturgy}
            <span className="mx-2" aria-hidden="true">·</span>
            الخدمة: {FRIDAY_SCHEDULE.service}
          </p>
        </div>

        {activeStudents.length > 0 && stats.unmarked > 0 && (
          <button
            type="button"
            onClick={() => void handleMarkAll()}
            disabled={bulkLoading}
            className="min-h-[44px] px-4 rounded-xl bg-[#4c3718] hover:bg-[#5e441e] text-[#eab85b] font-semibold text-sm inline-flex items-center justify-center gap-2 self-start cursor-pointer disabled:opacity-60"
          >
            {bulkLoading ? (
              <Loader2 className="w-4 h-4 animate-spin" />
            ) : (
              <CheckCheck className="w-4 h-4" />
            )}
            تسجيل الباقي حاضر ({stats.unmarked})
          </button>
        )}
      </div>

      {activeStudents.length === 0 ? (
        <div className="bg-[#1c2a35] border border-[#273846] rounded-2xl p-8 text-center">
          <p className="font-display text-lg font-bold text-[#f0f5f9]">
            لا يوجد مخدومون مسجلون بعد
          </p>
          <p className="mt-2 text-sm text-[#9cb0be]">
            أضف أسماء مخدومي فصل سنة خامسة أولاً لتبدأ تسجيل حضور هذه الجمعة.
          </p>
          <button
            type="button"
            onClick={onGoToStudents}
            className="mt-5 min-h-[44px] px-6 rounded-xl bg-[#84c1e4] text-[#0e171f] font-display font-bold text-sm cursor-pointer"
          >
            الذهاب إلى صفحة المخدومين
          </button>
        </div>
      ) : (
        <>
          {/* Live counts row */}
          <div className="grid grid-cols-2 sm:grid-cols-4 gap-3">
            <div className="bg-[#1c2a35] border border-[#273846] rounded-2xl p-3.5">
              <p className="text-xs text-[#9cb0be]">حضر القداس (7 - 9 ص)</p>
              <p className="mt-1 font-display text-2xl font-bold text-[#eab85b] tabular-nums">
                {stats.liturgyPresent}
              </p>
            </div>
            <div className="bg-[#1c2a35] border border-[#273846] rounded-2xl p-3.5">
              <p className="text-xs text-[#9cb0be]">حضر الخدمة (9:30 - 11)</p>
              <p className="mt-1 font-display text-2xl font-bold text-[#34d399] tabular-nums">
                {stats.servicePresent}
              </p>
            </div>
            <div className="bg-[#1c2a35] border border-[#273846] rounded-2xl p-3.5">
              <p className="text-xs text-[#9cb0be]">غائب الخدمة</p>
              <p className="mt-1 font-display text-2xl font-bold text-[#f87171] tabular-nums">
                {stats.serviceAbsent}
              </p>
            </div>
            <div className="bg-[#1c2a35] border border-[#273846] rounded-2xl p-3.5">
              <p className="text-xs text-[#9cb0be]">لم يُسجّل</p>
              <p className="mt-1 font-display text-2xl font-bold text-[#84c1e4] tabular-nums">
                {stats.unmarked}
              </p>
            </div>
          </div>

          {/* Search & Filters */}
          <div className="flex flex-col md:flex-row md:items-center gap-3">
            <div className="relative flex-1">
              <Search className="w-4 h-4 text-[#738998] absolute right-3.5 top-1/2 -translate-y-1/2 pointer-events-none" />
              <input
                type="search"
                value={search}
                onChange={(e) => setSearch(e.target.value)}
                placeholder="ابحث باسم المخدوم..."
                className="w-full min-h-[44px] pr-10 pl-4 rounded-xl bg-[#15212b] border border-[#273846] text-sm text-[#f0f5f9] placeholder:text-[#738998] focus:outline-none focus:border-[#84c1e4]"
              />
            </div>

            <div className="flex items-center gap-1.5 overflow-x-auto pb-1">
              {(
                [
                  ['all', `الكل (${activeStudents.length})`],
                  ['liturgy', `حضر القداس (${stats.liturgyPresent})`],
                  ['service', `حضر الخدمة (${stats.servicePresent})`],
                  ['absent_service', `غاب (${stats.serviceAbsent})`],
                  ['unmarked', `لم يُسجّل (${stats.unmarked})`],
                ] as [FilterMode, string][]
              ).map(([key, label]) => (
                <button
                  key={key}
                  type="button"
                  onClick={() => setFilter(key)}
                  className={`shrink-0 min-h-[38px] px-3.5 rounded-lg text-xs font-semibold tabular-nums cursor-pointer whitespace-nowrap ${
                    filter === key
                      ? 'bg-[#203747] text-[#84c1e4] border border-[#84c1e4]/40'
                      : 'bg-[#15212b] text-[#9cb0be] border border-transparent hover:text-[#f0f5f9]'
                  }`}
                >
                  {label}
                </button>
              ))}
            </div>
          </div>

          {/* Student Attendance Rows */}
          <div className="space-y-2.5">
            {filteredStudents.length === 0 ? (
              <div className="bg-[#1c2a35] border border-[#273846] rounded-2xl p-6 text-center text-sm text-[#9cb0be]">
                لا توجد نتائج مطابقة.
              </div>
            ) : (
              filteredStudents.map((student) => {
                const record = recordMap[student.id];
                const isSaving = savingId === student.id;
                const isEditingNote = editingNoteId === student.id;

                return (
                  <div
                    key={student.id}
                    className="bg-[#1c2a35] border border-[#273846] rounded-2xl p-4 space-y-3"
                  >
                    <div className="flex flex-col lg:flex-row lg:items-center justify-between gap-3">
                      <div className="min-w-0">
                        <div className="flex items-center gap-2">
                          <h3 className="font-display text-base font-bold text-[#f0f5f9] truncate">
                            {student.name}
                          </h3>
                          {isSaving && (
                            <Loader2 className="w-3.5 h-3.5 text-[#84c1e4] animate-spin shrink-0" />
                          )}
                        </div>
                        <p className="mt-0.5 text-xs text-[#9cb0be]">
                          {record
                            ? `${record.liturgyStatus === 'attended' ? 'حضر القداس' : 'لم يحضر القداس'} · ${
                                record.meetingStatus === 'present' ? 'حضر الخدمة' : 'غاب عن الخدمة'
                              }`
                            : 'لم يُسجّل بعد'}
                          {record?.note ? ` · ${record.note}` : ''}
                        </p>
                      </div>

                      <div className="flex flex-wrap items-center gap-2 shrink-0">
                        {/* Liturgy: 7:00 - 9:00 AM */}
                        <div className="inline-flex items-center rounded-xl bg-[#0e171f] p-1 border border-[#273846]">
                          <span className="text-[11px] text-[#738998] px-2">القداس</span>
                          <button
                            type="button"
                            onClick={() => void handleToggleLiturgy(student.id, 'attended')}
                            className={`min-h-[36px] px-3 rounded-lg text-xs font-bold inline-flex items-center gap-1 transition-colors cursor-pointer ${
                              record?.liturgyStatus === 'attended'
                                ? 'bg-[#4c3718] text-[#eab85b]'
                                : 'text-[#9cb0be] hover:text-[#f0f5f9]'
                            }`}
                          >
                            <Church className="w-3.5 h-3.5" />
                            حضر
                          </button>
                          <button
                            type="button"
                            onClick={() => void handleToggleLiturgy(student.id, 'missed')}
                            className={`min-h-[36px] px-3 rounded-lg text-xs font-bold transition-colors cursor-pointer ${
                              record?.liturgyStatus === 'missed'
                                ? 'bg-[#ef4444]/20 text-[#f87171]'
                                : 'text-[#9cb0be] hover:text-[#f0f5f9]'
                            }`}
                          >
                            غاب
                          </button>
                        </div>

                        {/* Service: 9:30 - 11:00 AM */}
                        <div className="inline-flex items-center rounded-xl bg-[#0e171f] p-1 border border-[#273846]">
                          <span className="text-[11px] text-[#738998] px-2">الخدمة</span>
                          <button
                            type="button"
                            onClick={() => void handleToggleService(student.id, 'present')}
                            className={`min-h-[36px] px-3 rounded-lg text-xs font-bold inline-flex items-center gap-1 transition-colors cursor-pointer ${
                              record?.meetingStatus === 'present'
                                ? 'bg-[#10b981]/20 text-[#34d399]'
                                : 'text-[#9cb0be] hover:text-[#f0f5f9]'
                            }`}
                          >
                            <CheckCircle2 className="w-3.5 h-3.5" />
                            حضر
                          </button>
                          <button
                            type="button"
                            onClick={() => void handleToggleService(student.id, 'absent')}
                            className={`min-h-[36px] px-3 rounded-lg text-xs font-bold inline-flex items-center gap-1 transition-colors cursor-pointer ${
                              record?.meetingStatus === 'absent'
                                ? 'bg-[#ef4444]/20 text-[#f87171]'
                                : 'text-[#9cb0be] hover:text-[#f0f5f9]'
                            }`}
                          >
                            <XCircle className="w-3.5 h-3.5" />
                            غاب
                          </button>
                        </div>

                        <button
                          type="button"
                          onClick={() => {
                            if (isEditingNote) {
                              setEditingNoteId(null);
                            } else {
                              setNoteDraft(record?.note ?? '');
                              setEditingNoteId(student.id);
                            }
                          }}
                          aria-label="إضافة ملاحظة"
                          className={`min-h-[42px] min-w-[42px] rounded-xl border flex items-center justify-center cursor-pointer ${
                            record?.note
                              ? 'bg-[#203747] border-[#84c1e4]/40 text-[#84c1e4]'
                              : 'bg-[#15212b] border-[#273846] text-[#9cb0be] hover:text-[#f0f5f9]'
                          }`}
                        >
                          <StickyNote className="w-4 h-4" />
                        </button>
                      </div>
                    </div>

                    {isEditingNote && (
                      <div className="pt-2 border-t border-[#273846] flex flex-col sm:flex-row gap-2">
                        <input
                          type="text"
                          maxLength={LIMITS.ATTENDANCE_NOTE}
                          value={noteDraft}
                          onChange={(e) => setNoteDraft(e.target.value)}
                          placeholder="مثال: مريض، مسافر، حضر مع والده..."
                          className="flex-1 min-h-[40px] px-3 rounded-xl bg-[#0e171f] border border-[#273846] text-sm text-[#f0f5f9] focus:outline-none focus:border-[#84c1e4]"
                        />
                        <div className="flex gap-2">
                          <button
                            type="button"
                            onClick={() => void handleSaveNote(student.id)}
                            className="min-h-[40px] px-4 rounded-xl bg-[#84c1e4] text-[#0e171f] text-sm font-bold cursor-pointer"
                          >
                            حفظ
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
        </>
      )}
    </div>
  );
}
