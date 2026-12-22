import { useState, type FormEvent } from 'react';
import { Clock, LogOut, Send, Loader2 } from 'lucide-react';
import { HeroBanner } from './HeroBanner';
import { LIMITS, type JoinRequest } from '../types';

interface PendingApprovalScreenProps {
  userEmail: string;
  defaultName: string;
  existingRequest: JoinRequest | null;
  onSubmitRequest: (data: { displayName: string; phone: string; note: string }) => Promise<void>;
  onSignOut: () => void;
}

export function PendingApprovalScreen({
  userEmail,
  defaultName,
  existingRequest,
  onSubmitRequest,
  onSignOut,
}: PendingApprovalScreenProps) {
  const [displayName, setDisplayName] = useState(defaultName);
  const [phone, setPhone] = useState('');
  const [note, setNote] = useState('');
  const [submitting, setSubmitting] = useState(false);
  const [error, setError] = useState('');

  const handleSubmit = async (e: FormEvent) => {
    e.preventDefault();
    const cleanName = displayName.trim();
    if (!cleanName) {
      setError('يرجى كتابة اسمك الكامل');
      return;
    }
    setSubmitting(true);
    setError('');
    try {
      await onSubmitRequest({
        displayName: cleanName.slice(0, LIMITS.NAME),
        phone: phone.trim().slice(0, LIMITS.PHONE),
        note: note.trim().slice(0, LIMITS.JOIN_NOTE),
      });
    } catch {
      setError('تعذر إرسال الطلب حالياً. حاول مرة أخرى.');
    } finally {
      setSubmitting(false);
    }
  };

  return (
    <div className="min-h-screen bg-[#0e171f] text-[#f0f5f9] flex flex-col">
      <HeroBanner compact />

      <div className="w-full max-w-lg mx-auto px-5 pt-6 pb-12">
        <div className="text-center mb-6">
          <h1 className="font-display text-2xl font-bold text-[#84c1e4]">
            فصل سنة خامسة
          </h1>
          <p className="mt-1 text-sm text-[#9cb0be]">
            مدارس الأحد لأولاد الأمير · شفيع الفصل: الشهيد استفانوس
          </p>
        </div>

        <div className="bg-[#1c2a35] border border-[#273846] rounded-3xl p-6">
          {existingRequest && existingRequest.status === 'pending' ? (
            <div className="text-center py-4">
              <div className="w-14 h-14 mx-auto mb-4 rounded-2xl bg-[#4c3718] flex items-center justify-center text-[#eab85b]">
                <Clock className="w-7 h-7" />
              </div>
              <h2 className="font-display text-xl font-bold text-[#34d399]">
                تمام — تم إنشاء حسابك بنجاح
              </h2>
              <p className="mt-2.5 text-sm text-[#f0f5f9] leading-relaxed">
                انتظر قبولك من قبل الأدمن (مسؤول الفصل) باسم{' '}
                <strong className="text-[#84c1e4]">{existingRequest.displayName}</strong>.
              </p>
              <p className="mt-1.5 text-xs sm:text-sm text-[#9cb0be] leading-relaxed">
                بمجرد موافقة الأدمن سيفتح لك التطبيق تلقائياً بدون أي خطوات إضافية.
              </p>
              <p className="mt-4 text-xs text-[#738998] tabular-nums" dir="ltr">
                {userEmail}
              </p>
            </div>
          ) : existingRequest && existingRequest.status === 'rejected' ? (
            <div className="text-center py-4">
              <div className="w-14 h-14 mx-auto mb-4 rounded-2xl bg-[#ef4444]/15 flex items-center justify-center text-[#f87171]">
                <Clock className="w-7 h-7" />
              </div>
              <h2 className="font-display text-lg font-bold text-[#f87171]">
                لم يتم قبول طلب الانضمام
              </h2>
              <p className="mt-2 text-sm text-[#9cb0be] leading-relaxed">
                تواصل مع مسؤول الفصل لمراجعة الحساب والموافقة عليه.
              </p>
              <p className="mt-3 text-xs text-[#738998] tabular-nums" dir="ltr">
                {userEmail}
              </p>
            </div>
          ) : (
            <form onSubmit={handleSubmit} className="space-y-4">
              <div>
                <h2 className="font-display text-lg font-bold text-[#f0f5f9]">
                  طلب الانضمام لخدام الفصل
                </h2>
                <p className="mt-1 text-xs sm:text-sm text-[#9cb0be]">
                  لحماية بيانات المخدومين وأولياء الأمور، يرجى تأكيد بياناتك ليوافق مسؤول الفصل على دخولك.
                </p>
              </div>

              <div>
                <label htmlFor="join-name" className="block text-sm font-medium text-[#f0f5f9] mb-1.5">
                  الاسم
                </label>
                <input
                  id="join-name"
                  type="text"
                  required
                  maxLength={LIMITS.NAME}
                  value={displayName}
                  onChange={(e) => setDisplayName(e.target.value)}
                  placeholder="اكتب اسمك الكامل"
                  className="w-full min-h-[46px] px-4 rounded-xl bg-[#0e171f] border border-[#273846] text-[#f0f5f9] placeholder:text-[#738998] focus:outline-none focus:border-[#84c1e4]"
                />
              </div>

              <div>
                <label htmlFor="join-phone" className="block text-sm font-medium text-[#f0f5f9] mb-1.5">
                  رقم الموبايل (اختياري)
                </label>
                <input
                  id="join-phone"
                  type="tel"
                  maxLength={LIMITS.PHONE}
                  value={phone}
                  onChange={(e) => setPhone(e.target.value)}
                  placeholder="012xxxxxxxx"
                  dir="ltr"
                  className="w-full min-h-[46px] px-4 rounded-xl bg-[#0e171f] border border-[#273846] text-[#f0f5f9] text-right placeholder:text-[#738998] focus:outline-none focus:border-[#84c1e4]"
                />
              </div>

              <div>
                <label htmlFor="join-note" className="block text-sm font-medium text-[#f0f5f9] mb-1.5">
                  ملاحظة لمسؤول الفصل (اختياري)
                </label>
                <textarea
                  id="join-note"
                  rows={2}
                  maxLength={LIMITS.JOIN_NOTE}
                  value={note}
                  onChange={(e) => setNote(e.target.value)}
                  placeholder="خادم جديد في فصل سنة خامسة..."
                  className="w-full px-4 py-3 rounded-xl bg-[#0e171f] border border-[#273846] text-[#f0f5f9] placeholder:text-[#738998] focus:outline-none focus:border-[#84c1e4] resize-none"
                />
              </div>

              {error && (
                <p role="alert" className="text-sm text-[#f87171]">
                  {error}
                </p>
              )}

              <button
                type="submit"
                disabled={submitting}
                className="w-full min-h-[48px] px-5 rounded-xl bg-[#84c1e4] hover:bg-[#9ad0ee] text-[#0e171f] font-display font-bold text-sm flex items-center justify-center gap-2 transition-colors cursor-pointer disabled:opacity-60"
              >
                {submitting ? <Loader2 className="w-4 h-4 animate-spin" /> : <Send className="w-4 h-4" />}
                إرسال طلب الانضمام
              </button>
            </form>
          )}

          <div className="mt-5 pt-4 border-t border-[#273846] flex justify-center">
            <button
              type="button"
              onClick={onSignOut}
              className="inline-flex items-center gap-2 min-h-[40px] px-4 text-sm text-[#9cb0be] hover:text-[#f0f5f9] transition-colors cursor-pointer"
            >
              <LogOut className="w-4 h-4" />
              تسجيل الخروج
            </button>
          </div>
        </div>
      </div>
    </div>
  );
}
