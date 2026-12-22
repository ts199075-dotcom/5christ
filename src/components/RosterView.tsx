import { useMemo, useState, type FormEvent } from 'react';
import {
  UserPlus,
  Search,
  Phone,
  Pencil,
  Trash2,
  Check,
  X,
  MailPlus,
  ShieldCheck,
  Loader2,
} from 'lucide-react';
import {
  LIMITS,
  type ApprovedEmail,
  type JoinRequest,
  type Member,
  type Servant,
  type ServantRoleTitle,
  type VisitationAssignment,
} from '../types';
import { sanitizeTelHref } from '../utils/security';

interface RosterViewProps {
  servants: Servant[];
  assignments: VisitationAssignment[];
  members: Member[];
  approvedEmails: ApprovedEmail[];
  joinRequests: JoinRequest[];
  isAdmin: boolean;
  onSaveServant: (
    data: { name: string; phone: string; roleTitle: ServantRoleTitle },
    editId?: string,
  ) => Promise<void>;
  onDeleteServant: (servantId: string) => Promise<void>;
  onApproveEmail: (email: string, displayName: string) => Promise<void>;
  onRemoveApprovedEmail: (emailKey: string) => Promise<void>;
  onHandleJoinRequest: (req: JoinRequest, approve: boolean) => Promise<void>;
}

export function RosterView({
  servants,
  assignments,
  members,
  approvedEmails,
  joinRequests,
  isAdmin,
  onSaveServant,
  onDeleteServant,
  onApproveEmail,
  onRemoveApprovedEmail,
  onHandleJoinRequest,
}: RosterViewProps) {
  const [search, setSearch] = useState('');

  // Servant form state
  const [srvFormOpen, setSrvFormOpen] = useState(false);
  const [editingSrvId, setEditingSrvId] = useState<string | null>(null);
  const [srvName, setSrvName] = useState('');
  const [srvPhone, setSrvPhone] = useState('');
  const [srvRole, setSrvRole] = useState<ServantRoleTitle>('خادم');
  const [srvSaving, setSrvSaving] = useState(false);
  const [confirmDelSrvId, setConfirmDelSrvId] = useState<string | null>(null);

  // Invite servant email state
  const [inviteEmail, setInviteEmail] = useState('');
  const [inviteName, setInviteName] = useState('');
  const [inviting, setInviting] = useState(false);
  const [inviteError, setInviteError] = useState('');

  const filteredServants = useMemo(() => {
    const q = search.trim().toLowerCase();
    return [...servants]
      .filter((s) => s.active)
      .filter((s) => !q || s.name.toLowerCase().includes(q))
      .sort((a, b) => a.name.localeCompare(b.name, 'ar'));
  }, [servants, search]);

  const assignedCountByServant = useMemo(() => {
    const counts: Record<string, number> = {};
    for (const a of assignments) {
      counts[a.servantId] = (counts[a.servantId] ?? 0) + 1;
    }
    return counts;
  }, [assignments]);

  const pendingRequests = useMemo(
    () => joinRequests.filter((r) => r.status === 'pending'),
    [joinRequests],
  );

  const openAddServant = () => {
    setEditingSrvId(null);
    setSrvName('');
    setSrvPhone('');
    setSrvRole('خادم');
    setSrvFormOpen(true);
  };

  const openEditServant = (s: Servant) => {
    setEditingSrvId(s.id);
    setSrvName(s.name);
    setSrvPhone(s.phone);
    setSrvRole(s.roleTitle);
    setSrvFormOpen(true);
  };

  const handleServantSubmit = async (e: FormEvent) => {
    e.preventDefault();
    if (!srvName.trim()) return;
    setSrvSaving(true);
    try {
      await onSaveServant(
        {
          name: srvName.trim().slice(0, LIMITS.NAME),
          phone: srvPhone.trim().slice(0, LIMITS.PHONE),
          roleTitle: srvRole,
        },
        editingSrvId ?? undefined,
      );
      setSrvFormOpen(false);
      setEditingSrvId(null);
    } finally {
      setSrvSaving(false);
    }
  };

  const handleInviteSubmit = async (e: FormEvent) => {
    e.preventDefault();
    const cleanEmail = inviteEmail.trim().toLowerCase();
    const cleanName = inviteName.trim();
    if (!cleanEmail || !cleanName || !/^[^\s@]+@[^\s@]+\.[^\s@]+$/.test(cleanEmail)) {
      setInviteError('يرجى إدخال الاسم وبريد إلكتروني صحيح');
      return;
    }
    setInviting(true);
    setInviteError('');
    try {
      await onApproveEmail(cleanEmail, cleanName);
      setInviteEmail('');
      setInviteName('');
    } catch {
      setInviteError('تعذر إضافة البريد. حاول مرة أخرى.');
    } finally {
      setInviting(false);
    }
  };

  return (
    <div className="max-w-5xl mx-auto px-4 sm:px-6 py-5 space-y-5">
      <div className="flex flex-col sm:flex-row sm:items-center justify-between gap-3">
        <div>
          <h1 className="font-display text-2xl font-bold text-[#84c1e4]">
            خدام الفصل
          </h1>
          <p className="mt-0.5 text-sm text-[#9cb0be] tabular-nums">
            {servants.filter((s) => s.active).length} خدام · جميع الخدام المفعّلين لهم كامل صلاحيات الفصل
          </p>
        </div>

        <button
          type="button"
          onClick={openAddServant}
          className="min-h-[44px] px-5 rounded-xl bg-[#84c1e4] hover:bg-[#9ad0ee] text-[#0e171f] font-display font-bold text-sm inline-flex items-center justify-center gap-2 self-start sm:self-auto cursor-pointer"
        >
          <UserPlus className="w-4 h-4" />
          إضافة خادم
        </button>
      </div>

      {/* Search */}
      <div className="relative">
        <Search className="w-4 h-4 text-[#738998] absolute right-3.5 top-1/2 -translate-y-1/2 pointer-events-none" />
        <input
          type="search"
          value={search}
          onChange={(e) => setSearch(e.target.value)}
          placeholder="ابحث باسم الخادم..."
          className="w-full min-h-[44px] pr-10 pl-4 rounded-xl bg-[#15212b] border border-[#273846] text-sm text-[#f0f5f9] placeholder:text-[#738998] focus:outline-none focus:border-[#84c1e4]"
        />
      </div>

      {srvFormOpen && (
        <form
          onSubmit={(e) => void handleServantSubmit(e)}
          className="bg-[#1c2a35] border border-[#84c1e4]/40 rounded-2xl p-5 space-y-4"
        >
          <h2 className="font-display text-base font-bold text-[#f0f5f9]">
            {editingSrvId ? 'تعديل بيانات الخادم' : 'إضافة خادم جديد'}
          </h2>
          <div className="grid grid-cols-1 sm:grid-cols-3 gap-3">
            <div>
              <label className="block text-xs text-[#9cb0be] mb-1">اسم الخادم *</label>
              <input
                type="text"
                required
                maxLength={LIMITS.NAME}
                value={srvName}
                onChange={(e) => setSrvName(e.target.value)}
                placeholder="اكتب اسم الخادم"
                className="w-full min-h-[42px] px-3 rounded-xl bg-[#0e171f] border border-[#273846] text-sm text-[#f0f5f9] focus:outline-none focus:border-[#84c1e4]"
              />
            </div>
            <div>
              <label className="block text-xs text-[#9cb0be] mb-1">رقم الموبايل</label>
              <input
                type="tel"
                maxLength={LIMITS.PHONE}
                value={srvPhone}
                onChange={(e) => setSrvPhone(e.target.value)}
                placeholder="012xxxxxxxx"
                dir="ltr"
                className="w-full min-h-[42px] px-3 rounded-xl bg-[#0e171f] border border-[#273846] text-sm text-[#f0f5f9] text-right focus:outline-none focus:border-[#84c1e4]"
              />
            </div>
            <div>
              <label className="block text-xs text-[#9cb0be] mb-1">الدور</label>
              <select
                value={srvRole}
                onChange={(e) => setSrvRole(e.target.value as ServantRoleTitle)}
                className="w-full min-h-[42px] px-3 rounded-xl bg-[#0e171f] border border-[#273846] text-sm text-[#f0f5f9] focus:outline-none focus:border-[#84c1e4]"
              >
                <option value="خادم">خادم</option>
                <option value="خادمة">خادمة</option>
                <option value="مسؤول الفصل">مسؤول الفصل</option>
              </select>
            </div>
          </div>
          <div className="flex items-center gap-2">
            <button
              type="submit"
              disabled={srvSaving}
              className="min-h-[42px] px-5 rounded-xl bg-[#84c1e4] text-[#0e171f] text-sm font-bold inline-flex items-center gap-2 cursor-pointer"
            >
              {srvSaving && <Loader2 className="w-4 h-4 animate-spin" />}
              {editingSrvId ? 'حفظ التعديل' : 'إضافة الخادم'}
            </button>
            <button
              type="button"
              onClick={() => setSrvFormOpen(false)}
              className="min-h-[42px] px-4 rounded-xl bg-[#15212b] text-[#9cb0be] text-sm cursor-pointer"
            >
              إلغاء
            </button>
          </div>
        </form>
      )}

      {/* Servants List */}
      <div className="space-y-2.5">
        {filteredServants.length === 0 ? (
          <div className="bg-[#1c2a35] border border-[#273846] rounded-2xl p-8 text-center text-sm text-[#9cb0be]">
            لا يوجد خدام مسجلون بعد.
          </div>
        ) : (
          filteredServants.map((srv) => {
            const count = assignedCountByServant[srv.id] ?? 0;
            return (
              <div
                key={srv.id}
                className="bg-[#1c2a35] border border-[#273846] rounded-2xl p-4 flex flex-col sm:flex-row sm:items-center justify-between gap-3"
              >
                <div>
                  <h3 className="font-display text-base font-bold text-[#f0f5f9]">
                    {srv.name}
                  </h3>
                  <p className="mt-0.5 text-xs text-[#9cb0be] tabular-nums">
                    <span className="text-[#eab85b]">{srv.roleTitle}</span>
                    <span className="mx-1.5" aria-hidden="true">·</span>
                    <span>{count} مخدوم في الافتقاد</span>
                    {srv.linkedUid ? (
                      <>
                        <span className="mx-1.5" aria-hidden="true">·</span>
                        <span className="text-[#34d399]">حسابه مفعّل</span>
                      </>
                    ) : null}
                    {srv.phone && (
                      <>
                        <span className="mx-1.5" aria-hidden="true">·</span>
                        <a
                          href={sanitizeTelHref(srv.phone)}
                          className="inline-flex items-center gap-1 text-[#84c1e4] hover:underline"
                          dir="ltr"
                        >
                          <Phone className="w-3 h-3" />
                          {srv.phone}
                        </a>
                      </>
                    )}
                  </p>
                </div>

                <div className="flex items-center gap-1.5 shrink-0">
                  {confirmDelSrvId === srv.id ? (
                    <>
                      <button
                        type="button"
                        onClick={async () => {
                          await onDeleteServant(srv.id);
                          setConfirmDelSrvId(null);
                        }}
                        className="min-h-[38px] px-3 rounded-xl bg-[#ef4444]/20 text-[#f87171] text-xs font-bold cursor-pointer"
                      >
                        تأكيد الحذف
                      </button>
                      <button
                        type="button"
                        onClick={() => setConfirmDelSrvId(null)}
                        className="min-h-[38px] px-3 rounded-xl bg-[#15212b] text-[#9cb0be] text-xs cursor-pointer"
                      >
                        إلغاء
                      </button>
                    </>
                  ) : (
                    <>
                      <button
                        type="button"
                        onClick={() => openEditServant(srv)}
                        aria-label="تعديل بيانات الخادم"
                        className="min-h-[40px] min-w-[40px] rounded-xl bg-[#15212b] text-[#9cb0be] hover:text-[#84c1e4] flex items-center justify-center cursor-pointer"
                      >
                        <Pencil className="w-4 h-4" />
                      </button>
                      <button
                        type="button"
                        onClick={() => setConfirmDelSrvId(srv.id)}
                        aria-label="حذف الخادم"
                        className="min-h-[40px] min-w-[40px] rounded-xl bg-[#15212b] text-[#9cb0be] hover:text-[#f87171] flex items-center justify-center cursor-pointer"
                      >
                        <Trash2 className="w-4 h-4" />
                      </button>
                    </>
                  )}
                </div>
              </div>
            );
          })
        )}
      </div>

      {/* Authorized Servant Accounts & Invites */}
      <div className="pt-4 border-t border-[#273846] space-y-4">
        <div className="flex items-center gap-2">
          <ShieldCheck className="w-5 h-5 text-[#84c1e4]" />
          <h2 className="font-display text-lg font-bold text-[#f0f5f9]">
            إدارة دخول الخدام للتطبيق
          </h2>
        </div>

        {isAdmin && pendingRequests.length > 0 && (
          <div className="space-y-2">
            <p className="text-xs font-semibold text-[#eab85b]">
              طلبات دخول بانتظار الموافقة ({pendingRequests.length})
            </p>
            {pendingRequests.map((req) => (
              <div
                key={req.uid}
                className="bg-[#15212b] border border-[#eab85b]/40 rounded-2xl p-4 flex flex-col sm:flex-row sm:items-center justify-between gap-3"
              >
                <div>
                  <p className="font-display text-sm font-bold text-[#f0f5f9]">
                    {req.displayName}
                  </p>
                  <p className="text-xs text-[#9cb0be]" dir="ltr">
                    {req.email}
                  </p>
                  {req.note && <p className="mt-1 text-xs text-[#f0f5f9]/80">{req.note}</p>}
                </div>
                <div className="flex items-center gap-2 shrink-0">
                  <button
                    type="button"
                    onClick={() => void onHandleJoinRequest(req, true)}
                    className="min-h-[38px] px-4 rounded-xl bg-[#10b981]/20 text-[#34d399] text-xs font-bold inline-flex items-center gap-1 cursor-pointer"
                  >
                    <Check className="w-3.5 h-3.5" />
                    قبول كخادم
                  </button>
                  <button
                    type="button"
                    onClick={() => void onHandleJoinRequest(req, false)}
                    className="min-h-[38px] px-3 rounded-xl bg-[#ef4444]/15 text-[#f87171] text-xs font-bold inline-flex items-center gap-1 cursor-pointer"
                  >
                    <X className="w-3.5 h-3.5" />
                    رفض
                  </button>
                </div>
              </div>
            ))}
          </div>
        )}

        <form
          onSubmit={(e) => void handleInviteSubmit(e)}
          className="bg-[#1c2a35] border border-[#273846] rounded-2xl p-4 space-y-3"
        >
          <p className="text-sm font-semibold text-[#f0f5f9] flex items-center gap-2">
            <MailPlus className="w-4 h-4 text-[#eab85b]" />
            إضافة بريد خادم للسماح له بالدخول (بصلاحيات كاملة)
          </p>
          <div className="grid grid-cols-1 sm:grid-cols-3 gap-2.5">
            <input
              type="text"
              maxLength={LIMITS.NAME}
              value={inviteName}
              onChange={(e) => setInviteName(e.target.value)}
              placeholder="اسم الخادم"
              className="min-h-[42px] px-3 rounded-xl bg-[#0e171f] border border-[#273846] text-sm text-[#f0f5f9] focus:outline-none focus:border-[#84c1e4]"
            />
            <input
              type="email"
              maxLength={LIMITS.EMAIL}
              value={inviteEmail}
              onChange={(e) => setInviteEmail(e.target.value)}
              placeholder="example@gmail.com"
              dir="ltr"
              className="min-h-[42px] px-3 rounded-xl bg-[#0e171f] border border-[#273846] text-sm text-[#f0f5f9] text-right focus:outline-none focus:border-[#84c1e4]"
            />
            <button
              type="submit"
              disabled={inviting}
              className="min-h-[42px] px-4 rounded-xl bg-[#4c3718] hover:bg-[#5e441e] text-[#eab85b] font-bold text-sm cursor-pointer disabled:opacity-60"
            >
              {inviting ? 'جاري الإضافة...' : 'سماح بالدخول'}
            </button>
          </div>
          {inviteError && <p className="text-xs text-[#f87171]">{inviteError}</p>}

          {(approvedEmails.length > 0 || members.length > 0) && (
            <div className="pt-2 border-t border-[#273846] space-y-2 text-xs">
              {members.map((m) => (
                <div key={m.uid} className="flex items-center justify-between text-[#9cb0be]">
                  <span>
                    <strong className="text-[#f0f5f9]">{m.displayName}</strong> ·{' '}
                    {m.role === 'admin' ? 'مسؤول الفصل' : 'خادم مفعّل'}
                  </span>
                  <span dir="ltr">{m.email}</span>
                </div>
              ))}
              {approvedEmails.map((em) => (
                <div key={em.id} className="flex items-center justify-between gap-2 text-[#9cb0be]">
                  <span>
                    <strong className="text-[#f0f5f9]">{em.displayName}</strong> · بانتظار تسجيل الدخول
                  </span>
                  <div className="flex items-center gap-2">
                    <span dir="ltr">{em.email}</span>
                    <button
                      type="button"
                      onClick={() => void onRemoveApprovedEmail(em.id)}
                      aria-label="إزالة البريد"
                      className="text-[#738998] hover:text-[#f87171] cursor-pointer"
                    >
                      <X className="w-3.5 h-3.5" />
                    </button>
                  </div>
                </div>
              ))}
            </div>
          )}
        </form>
      </div>
    </div>
  );
}
