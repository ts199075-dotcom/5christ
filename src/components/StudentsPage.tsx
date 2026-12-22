import { useMemo, useState, type FormEvent } from 'react';
import {
  UserPlus,
  Search,
  Phone,
  MapPin,
  Pencil,
  Trash2,
  Loader2,
  Users,
} from 'lucide-react';
import {
  LIMITS,
  type AttendanceRecord,
  type Student,
  type VisitationAssignment,
} from '../types';
import { sanitizeTelHref } from '../utils/security';

interface StudentsPageProps {
  students: Student[];
  attendanceRecords: AttendanceRecord[];
  assignments: VisitationAssignment[];
  onSaveStudent: (
    data: { name: string; parentPhone: string; address: string; notes: string },
    editId?: string,
  ) => Promise<void>;
  onDeleteStudent: (studentId: string) => Promise<void>;
}

export function StudentsPage({
  students,
  attendanceRecords,
  assignments,
  onSaveStudent,
  onDeleteStudent,
}: StudentsPageProps) {
  const [search, setSearch] = useState('');
  const [formOpen, setFormOpen] = useState(false);
  const [editingId, setEditingId] = useState<string | null>(null);
  const [name, setName] = useState('');
  const [parentPhone, setParentPhone] = useState('');
  const [address, setAddress] = useState('');
  const [notes, setNotes] = useState('');
  const [saving, setSaving] = useState(false);
  const [confirmDelId, setConfirmDelId] = useState<string | null>(null);

  const activeStudents = useMemo(() => {
    const q = search.trim().toLowerCase();
    return students
      .filter((s) => s.active)
      .filter(
        (s) =>
          !q ||
          s.name.toLowerCase().includes(q) ||
          s.address.toLowerCase().includes(q) ||
          s.parentPhone.includes(q),
      )
      .sort((a, b) => a.name.localeCompare(b.name, 'ar'));
  }, [students, search]);

  const assignmentMap = useMemo(() => {
    const m: Record<string, VisitationAssignment> = {};
    for (const a of assignments) m[a.studentId] = a;
    return m;
  }, [assignments]);

  const attendanceSummaryMap = useMemo(() => {
    const m: Record<string, { liturgy: number; service: number; total: number }> = {};
    for (const r of attendanceRecords) {
      const cur = m[r.studentId] ?? { liturgy: 0, service: 0, total: 0 };
      cur.total++;
      if (r.liturgyStatus === 'attended') cur.liturgy++;
      if (r.meetingStatus === 'present') cur.service++;
      m[r.studentId] = cur;
    }
    return m;
  }, [attendanceRecords]);

  const openAdd = () => {
    setEditingId(null);
    setName('');
    setParentPhone('');
    setAddress('');
    setNotes('');
    setFormOpen(true);
  };

  const openEdit = (s: Student) => {
    setEditingId(s.id);
    setName(s.name);
    setParentPhone(s.parentPhone);
    setAddress(s.address);
    setNotes(s.notes);
    setFormOpen(true);
  };

  const handleSubmit = async (e: FormEvent) => {
    e.preventDefault();
    if (!name.trim()) return;
    setSaving(true);
    try {
      await onSaveStudent(
        {
          name: name.trim().slice(0, LIMITS.NAME),
          parentPhone: parentPhone.trim().slice(0, LIMITS.PHONE),
          address: address.trim().slice(0, LIMITS.ADDRESS),
          notes: notes.trim().slice(0, LIMITS.NOTES),
        },
        editingId ?? undefined,
      );
      setFormOpen(false);
      setEditingId(null);
    } finally {
      setSaving(false);
    }
  };

  const totalActive = students.filter((s) => s.active).length;

  return (
    <div className="max-w-5xl mx-auto px-4 sm:px-6 py-5 space-y-5">
      <div className="flex flex-col sm:flex-row sm:items-center justify-between gap-3">
        <div>
          <h1 className="font-display text-2xl font-bold text-[#84c1e4]">
            قائمة المخدومين
          </h1>
          <p className="mt-0.5 text-sm text-[#9cb0be] tabular-nums">
            فصل سنة خامسة · {totalActive} مخدوم
          </p>
        </div>

        <button
          type="button"
          onClick={openAdd}
          className="min-h-[44px] px-5 rounded-xl bg-[#84c1e4] hover:bg-[#9ad0ee] text-[#0e171f] font-display font-bold text-sm inline-flex items-center justify-center gap-2 self-start sm:self-auto cursor-pointer"
        >
          <UserPlus className="w-4 h-4" />
          إضافة مخدوم جديد
        </button>
      </div>

      {/* Add / Edit Form */}
      {formOpen && (
        <form
          onSubmit={(e) => void handleSubmit(e)}
          className="bg-[#1c2a35] border border-[#84c1e4]/40 rounded-2xl p-5 space-y-4"
        >
          <h2 className="font-display text-base font-bold text-[#f0f5f9]">
            {editingId ? 'تعديل بيانات المخدوم' : 'إضافة مخدوم جديد'}
          </h2>
          <div className="grid grid-cols-1 sm:grid-cols-2 gap-3">
            <div>
              <label className="block text-xs text-[#9cb0be] mb-1">اسم المخدوم *</label>
              <input
                type="text"
                required
                maxLength={LIMITS.NAME}
                value={name}
                onChange={(e) => setName(e.target.value)}
                placeholder="اكتب اسم المخدوم"
                className="w-full min-h-[42px] px-3 rounded-xl bg-[#0e171f] border border-[#273846] text-sm text-[#f0f5f9] focus:outline-none focus:border-[#84c1e4]"
              />
            </div>
            <div>
              <label className="block text-xs text-[#9cb0be] mb-1">تليفون ولي الأمر</label>
              <input
                type="tel"
                maxLength={LIMITS.PHONE}
                value={parentPhone}
                onChange={(e) => setParentPhone(e.target.value)}
                placeholder="012xxxxxxxx"
                dir="ltr"
                className="w-full min-h-[42px] px-3 rounded-xl bg-[#0e171f] border border-[#273846] text-sm text-[#f0f5f9] text-right focus:outline-none focus:border-[#84c1e4]"
              />
            </div>
            <div>
              <label className="block text-xs text-[#9cb0be] mb-1">العنوان / المنطقة</label>
              <input
                type="text"
                maxLength={LIMITS.ADDRESS}
                value={address}
                onChange={(e) => setAddress(e.target.value)}
                placeholder="اكتب العنوان أو المنطقة"
                className="w-full min-h-[42px] px-3 rounded-xl bg-[#0e171f] border border-[#273846] text-sm text-[#f0f5f9] focus:outline-none focus:border-[#84c1e4]"
              />
            </div>
            <div>
              <label className="block text-xs text-[#9cb0be] mb-1">ملاحظات</label>
              <input
                type="text"
                maxLength={LIMITS.NOTES}
                value={notes}
                onChange={(e) => setNotes(e.target.value)}
                placeholder="اختياري..."
                className="w-full min-h-[42px] px-3 rounded-xl bg-[#0e171f] border border-[#273846] text-sm text-[#f0f5f9] focus:outline-none focus:border-[#84c1e4]"
              />
            </div>
          </div>
          <div className="flex items-center gap-2">
            <button
              type="submit"
              disabled={saving}
              className="min-h-[42px] px-5 rounded-xl bg-[#84c1e4] text-[#0e171f] text-sm font-bold inline-flex items-center gap-2 cursor-pointer"
            >
              {saving && <Loader2 className="w-4 h-4 animate-spin" />}
              {editingId ? 'حفظ التعديل' : 'حفظ المخدوم'}
            </button>
            <button
              type="button"
              onClick={() => setFormOpen(false)}
              className="min-h-[42px] px-4 rounded-xl bg-[#15212b] text-[#9cb0be] text-sm cursor-pointer"
            >
              إلغاء
            </button>
          </div>
        </form>
      )}

      {/* Search */}
      <div className="relative">
        <Search className="w-4 h-4 text-[#738998] absolute right-3.5 top-1/2 -translate-y-1/2 pointer-events-none" />
        <input
          type="search"
          value={search}
          onChange={(e) => setSearch(e.target.value)}
          placeholder="ابحث بالاسم أو المنطقة أو رقم التليفون..."
          className="w-full min-h-[44px] pr-10 pl-4 rounded-xl bg-[#15212b] border border-[#273846] text-sm text-[#f0f5f9] placeholder:text-[#738998] focus:outline-none focus:border-[#84c1e4]"
        />
      </div>

      {/* Students List */}
      {activeStudents.length === 0 ? (
        <div className="bg-[#1c2a35] border border-[#273846] rounded-2xl p-8 text-center">
          <div className="w-12 h-12 mx-auto mb-3 rounded-xl bg-[#4c3718] flex items-center justify-center text-[#eab85b]">
            <Users className="w-6 h-6" />
          </div>
          <p className="font-display text-base font-bold text-[#f0f5f9]">
            {totalActive === 0 ? 'لا يوجد مخدومون بعد' : 'لا توجد نتائج مطابقة للبحث'}
          </p>
          {totalActive === 0 && (
            <button
              type="button"
              onClick={openAdd}
              className="mt-4 min-h-[42px] px-5 rounded-xl bg-[#84c1e4] text-[#0e171f] font-bold text-sm cursor-pointer"
            >
              إضافة أول مخدوم
            </button>
          )}
        </div>
      ) : (
        <div className="grid grid-cols-1 md:grid-cols-2 gap-3">
          {activeStudents.map((s) => {
            const assign = assignmentMap[s.id];
            const sum = attendanceSummaryMap[s.id];
            return (
              <div
                key={s.id}
                className="bg-[#1c2a35] border border-[#273846] rounded-2xl p-4 flex flex-col justify-between gap-3"
              >
                <div className="flex items-start justify-between gap-3">
                  <div className="min-w-0">
                    <h3 className="font-display text-base font-bold text-[#f0f5f9] truncate">
                      {s.name}
                    </h3>
                    <div className="mt-1 flex flex-wrap items-center gap-x-3 gap-y-1 text-xs text-[#9cb0be]">
                      {s.parentPhone && (
                        <a
                          href={sanitizeTelHref(s.parentPhone)}
                          className="inline-flex items-center gap-1 text-[#84c1e4] hover:underline tabular-nums"
                          dir="ltr"
                        >
                          <Phone className="w-3.5 h-3.5" />
                          {s.parentPhone}
                        </a>
                      )}
                      {s.address && (
                        <span className="inline-flex items-center gap-1">
                          <MapPin className="w-3.5 h-3.5 text-[#738998]" />
                          {s.address}
                        </span>
                      )}
                    </div>
                    {s.notes && (
                      <p className="mt-1 text-xs text-[#f0f5f9]/80">{s.notes}</p>
                    )}
                  </div>

                  <div className="flex items-center gap-1.5 shrink-0">
                    {confirmDelId === s.id ? (
                      <>
                        <button
                          type="button"
                          onClick={async () => {
                            await onDeleteStudent(s.id);
                            setConfirmDelId(null);
                          }}
                          className="min-h-[36px] px-3 rounded-lg bg-[#ef4444]/20 text-[#f87171] text-xs font-bold cursor-pointer"
                        >
                          حذف
                        </button>
                        <button
                          type="button"
                          onClick={() => setConfirmDelId(null)}
                          className="min-h-[36px] px-2.5 rounded-lg bg-[#15212b] text-[#9cb0be] text-xs cursor-pointer"
                        >
                          إلغاء
                        </button>
                      </>
                    ) : (
                      <>
                        <button
                          type="button"
                          onClick={() => openEdit(s)}
                          aria-label="تعديل بيانات المخدوم"
                          className="min-h-[38px] min-w-[38px] rounded-xl bg-[#15212b] text-[#9cb0be] hover:text-[#84c1e4] flex items-center justify-center cursor-pointer"
                        >
                          <Pencil className="w-4 h-4" />
                        </button>
                        <button
                          type="button"
                          onClick={() => setConfirmDelId(s.id)}
                          aria-label="حذف المخدوم"
                          className="min-h-[38px] min-w-[38px] rounded-xl bg-[#15212b] text-[#9cb0be] hover:text-[#f87171] flex items-center justify-center cursor-pointer"
                        >
                          <Trash2 className="w-4 h-4" />
                        </button>
                      </>
                    )}
                  </div>
                </div>

                <div className="pt-2.5 border-t border-[#273846] flex flex-wrap items-center justify-between gap-2 text-xs text-[#9cb0be] tabular-nums">
                  <span>
                    القداس: <strong className="text-[#eab85b]">{sum?.liturgy ?? 0}</strong>
                    <span className="mx-1.5" aria-hidden="true">·</span>
                    الخدمة: <strong className="text-[#34d399]">{sum?.service ?? 0}</strong>
                  </span>
                  <span>
                    {assign ? `الافتقاد: ${assign.servantName}` : 'لم يُوزع للافتقاد بعد'}
                  </span>
                </div>
              </div>
            );
          })}
        </div>
      )}
    </div>
  );
}
