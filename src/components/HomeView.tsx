import {
  CalendarCheck2,
  Users,
  MessageSquareText,
  UserCog,
  GraduationCap,
  ChevronLeft,
  LogOut,
  Clock,
  BarChart3,
} from 'lucide-react';
import { HeroBanner } from './HeroBanner';
import { formatArabicFullFriday } from '../utils/dates';
import {
  FRIDAY_SCHEDULE,
  type AppTab,
  type AttendanceRecord,
  type Servant,
  type Student,
  type VisitationAssignment,
  getEffectiveVisitationStatus,
} from '../types';

interface HomeViewProps {
  students: Student[];
  servants: Servant[];
  latestFridayKey: string;
  latestAttendance: AttendanceRecord[];
  assignments: VisitationAssignment[];
  totalMessagesCount: number;
  pendingJoinCount: number;
  onNavigate: (tab: AppTab) => void;
  onSignOut: () => void;
}

export function HomeView({
  students,
  servants,
  latestFridayKey,
  latestAttendance,
  assignments,
  totalMessagesCount,
  pendingJoinCount,
  onNavigate,
  onSignOut,
}: HomeViewProps) {
  const activeStudents = students.filter((s) => s.active);
  const activeServants = servants.filter((s) => s.active);
  const liturgyCount = latestAttendance.filter((r) => r.liturgyStatus === 'attended').length;
  const serviceCount = latestAttendance.filter((r) => r.meetingStatus === 'present').length;
  const doneVisitation = assignments.filter(
    (a) =>
      (a.weekKey || latestFridayKey) === latestFridayKey &&
      getEffectiveVisitationStatus(a) === 'done',
  ).length;

  return (
    <div className="pb-6">
      <HeroBanner compact />

      <div className="max-w-5xl mx-auto px-4 sm:px-6 pt-4">
        {/* Title Block matching the attached screenshot */}
        <div className="text-center max-w-2xl mx-auto">
          <h1 className="font-display text-3xl sm:text-4xl font-bold text-[#84c1e4] tracking-tight text-balance">
            فصل سنة خامسة
          </h1>
          <p className="mt-1.5 text-sm sm:text-base font-medium text-[#f0f5f9]">
            مدارس الأحد لأولاد الأمير
            <span className="mx-2 text-[#738998]" aria-hidden="true">·</span>
            <span className="text-[#eab85b]">شفيع الفصل: الشهيد استفانوس</span>
          </p>
          <p className="mt-2.5 text-xs sm:text-sm text-[#9cb0be] inline-flex flex-wrap items-center justify-center gap-x-2 gap-y-1">
            <Clock className="w-3.5 h-3.5 text-[#84c1e4]" />
            <span>القداس: {FRIDAY_SCHEDULE.liturgy}</span>
            <span aria-hidden="true">·</span>
            <span>الخدمة: {FRIDAY_SCHEDULE.service}</span>
          </p>
        </div>

        {/* Clean 4-stat summary row */}
        <div className="mt-6 grid grid-cols-2 lg:grid-cols-4 gap-3">
          <div className="bg-[#1c2a35] border border-[#273846] rounded-2xl p-4">
            <p className="text-xs text-[#9cb0be]">المخدومون</p>
            <p className="mt-1 font-display text-2xl font-bold text-[#f0f5f9] tabular-nums">
              {activeStudents.length}
            </p>
            <p className="mt-0.5 text-xs text-[#738998]">
              {activeServants.length} خدام
            </p>
          </div>

          <div className="bg-[#1c2a35] border border-[#273846] rounded-2xl p-4">
            <p className="text-xs text-[#9cb0be]">القداس (7 - 9 ص)</p>
            <p className="mt-1 font-display text-2xl font-bold text-[#eab85b] tabular-nums">
              {liturgyCount}
              <span className="text-sm font-normal text-[#738998] mr-1">
                / {activeStudents.length}
              </span>
            </p>
            <p className="mt-0.5 text-xs text-[#738998] truncate">
              {formatArabicFullFriday(latestFridayKey)}
            </p>
          </div>

          <div className="bg-[#1c2a35] border border-[#273846] rounded-2xl p-4">
            <p className="text-xs text-[#9cb0be]">الخدمة (9:30 - 11)</p>
            <p className="mt-1 font-display text-2xl font-bold text-[#34d399] tabular-nums">
              {serviceCount}
              <span className="text-sm font-normal text-[#738998] mr-1">
                / {activeStudents.length}
              </span>
            </p>
            <p className="mt-0.5 text-xs text-[#738998]">آخر جمعة</p>
          </div>

          <div className="bg-[#1c2a35] border border-[#273846] rounded-2xl p-4">
            <p className="text-xs text-[#9cb0be]">تم افتقادهم</p>
            <p className="mt-1 font-display text-2xl font-bold text-[#84c1e4] tabular-nums">
              {doneVisitation}
              <span className="text-sm font-normal text-[#738998] mr-1">
                / {activeStudents.length}
              </span>
            </p>
            <p className="mt-0.5 text-xs text-[#738998]">هذا الأسبوع</p>
          </div>
        </div>

        {/* Clean Action Cards matching the screenshot style */}
        <div className="mt-6 grid grid-cols-1 md:grid-cols-2 gap-3.5">
          <button
            type="button"
            onClick={() => onNavigate('attendance')}
            className="group w-full text-right bg-[#1c2a35] hover:bg-[#233442] border border-[#273846] rounded-2xl p-5 flex items-center gap-4 transition-colors cursor-pointer"
          >
            <div className="w-13 h-13 shrink-0 rounded-xl bg-[#4c3718] flex items-center justify-center text-[#eab85b]">
              <CalendarCheck2 className="w-6 h-6" />
            </div>
            <div className="flex-1 min-w-0">
              <h2 className="font-display text-base sm:text-lg font-bold text-[#f0f5f9]">
                جمعات السنة والحضور
              </h2>
              <p className="mt-0.5 text-xs sm:text-sm text-[#9cb0be]">
                كل جمعات السنة · حضور القداس والخدمة
              </p>
            </div>
            <ChevronLeft className="w-5 h-5 shrink-0 text-[#738998] group-hover:text-[#84c1e4]" />
          </button>

          <button
            type="button"
            onClick={() => onNavigate('students')}
            className="group w-full text-right bg-[#1c2a35] hover:bg-[#233442] border border-[#273846] rounded-2xl p-5 flex items-center gap-4 transition-colors cursor-pointer"
          >
            <div className="w-13 h-13 shrink-0 rounded-xl bg-[#4c3718] flex items-center justify-center text-[#eab85b]">
              <GraduationCap className="w-6 h-6" />
            </div>
            <div className="flex-1 min-w-0">
              <h2 className="font-display text-base sm:text-lg font-bold text-[#f0f5f9]">
                المخدومون
              </h2>
              <p className="mt-0.5 text-xs sm:text-sm text-[#9cb0be]">
                قائمة كل المخدومين مع الإضافة والتعديل والحذف
              </p>
            </div>
            <ChevronLeft className="w-5 h-5 shrink-0 text-[#738998] group-hover:text-[#84c1e4]" />
          </button>

          <button
            type="button"
            onClick={() => onNavigate('visitation')}
            className="group w-full text-right bg-[#1c2a35] hover:bg-[#233442] border border-[#273846] rounded-2xl p-5 flex items-center gap-4 transition-colors cursor-pointer"
          >
            <div className="w-13 h-13 shrink-0 rounded-xl bg-[#4c3718] flex items-center justify-center text-[#eab85b]">
              <Users className="w-6 h-6" />
            </div>
            <div className="flex-1 min-w-0">
              <h2 className="font-display text-base sm:text-lg font-bold text-[#f0f5f9]">
                الافتقاد
              </h2>
              <p className="mt-0.5 text-xs sm:text-sm text-[#9cb0be]">
                تقويم أسابيع السنة · تسجيل تم / لم يرد / مشغول مع اليوم والساعة
              </p>
            </div>
            <ChevronLeft className="w-5 h-5 shrink-0 text-[#738998] group-hover:text-[#84c1e4]" />
          </button>

          <button
            type="button"
            onClick={() => onNavigate('chat')}
            className="group w-full text-right bg-[#1c2a35] hover:bg-[#233442] border border-[#273846] rounded-2xl p-5 flex items-center gap-4 transition-colors cursor-pointer"
          >
            <div className="w-13 h-13 shrink-0 rounded-xl bg-[#4c3718] flex items-center justify-center text-[#eab85b]">
              <MessageSquareText className="w-6 h-6" />
            </div>
            <div className="flex-1 min-w-0">
              <h2 className="font-display text-base sm:text-lg font-bold text-[#f0f5f9]">
                رسائل الخدام
                {totalMessagesCount > 0 && (
                  <span className="mr-2 text-xs font-normal text-[#84c1e4] tabular-nums">
                    ({totalMessagesCount})
                  </span>
                )}
              </h2>
              <p className="mt-0.5 text-xs sm:text-sm text-[#9cb0be]">
                رسالة للكل أو محادثة خاصة مع خادم واحد
              </p>
            </div>
            <ChevronLeft className="w-5 h-5 shrink-0 text-[#738998] group-hover:text-[#84c1e4]" />
          </button>

          <button
            type="button"
            onClick={() => onNavigate('stats')}
            className="group w-full text-right bg-[#1c2a35] hover:bg-[#233442] border border-[#273846] rounded-2xl p-5 flex items-center gap-4 transition-colors cursor-pointer"
          >
            <div className="w-13 h-13 shrink-0 rounded-xl bg-[#4c3718] flex items-center justify-center text-[#eab85b]">
              <BarChart3 className="w-6 h-6" />
            </div>
            <div className="flex-1 min-w-0">
              <h2 className="font-display text-base sm:text-lg font-bold text-[#f0f5f9]">
                حصاد السنين والإحصائيات
              </h2>
              <p className="mt-0.5 text-xs sm:text-sm text-[#9cb0be]">
                حصاد كل سنة لوحدها · قداس وخدمة وافتقاد كل شهر وجمعة
              </p>
            </div>
            <ChevronLeft className="w-5 h-5 shrink-0 text-[#738998] group-hover:text-[#84c1e4]" />
          </button>

          <button
            type="button"
            onClick={() => onNavigate('servants')}
            className="group w-full text-right bg-[#1c2a35] hover:bg-[#233442] border border-[#273846] rounded-2xl p-5 flex items-center gap-4 transition-colors cursor-pointer"
          >
            <div className="w-13 h-13 shrink-0 rounded-xl bg-[#4c3718] flex items-center justify-center text-[#eab85b]">
              <UserCog className="w-6 h-6" />
            </div>
            <div className="flex-1 min-w-0">
              <h2 className="font-display text-base sm:text-lg font-bold text-[#f0f5f9]">
                الخدام وإدارة الدخول
                {pendingJoinCount > 0 && (
                  <span className="mr-2 text-xs font-semibold text-[#eab85b] tabular-nums">
                    ({pendingJoinCount} طلب جديد)
                  </span>
                )}
              </h2>
              <p className="mt-0.5 text-xs sm:text-sm text-[#9cb0be]">
                إضافة وتعديل الخدام والسماح بدخولهم بالتطبيق
              </p>
            </div>
            <ChevronLeft className="w-5 h-5 shrink-0 text-[#738998] group-hover:text-[#84c1e4]" />
          </button>
        </div>

        <div className="mt-8 flex justify-center md:hidden">
          <button
            type="button"
            onClick={onSignOut}
            className="inline-flex items-center gap-2 min-h-[42px] px-5 rounded-xl bg-[#15212b] border border-[#273846] text-sm text-[#9cb0be] hover:text-[#f0f5f9] cursor-pointer"
          >
            <LogOut className="w-4 h-4" />
            تسجيل الخروج
          </button>
        </div>
      </div>
    </div>
  );
}
