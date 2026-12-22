import { useState } from 'react';
import { MailCheck, RefreshCw, LogOut, Loader2 } from 'lucide-react';
import { HeroBanner } from './HeroBanner';

interface VerifyEmailScreenProps {
  email: string;
  onResend: () => Promise<void>;
  onCheckVerified: () => Promise<boolean>;
  onSignOut: () => void;
}

export function VerifyEmailScreen({
  email,
  onResend,
  onCheckVerified,
  onSignOut,
}: VerifyEmailScreenProps) {
  const [sending, setSending] = useState(false);
  const [checking, setChecking] = useState(false);
  const [message, setMessage] = useState('');

  const handleResend = async () => {
    setSending(true);
    setMessage('');
    try {
      await onResend();
      setMessage('تم إرسال رابط التفعيل إلى بريدك الإلكتروني.');
    } catch {
      setMessage('تعذر إرسال الرابط حالياً. انتظر لحظة وحاول مرة أخرى.');
    } finally {
      setSending(false);
    }
  };

  const handleCheck = async () => {
    setChecking(true);
    setMessage('');
    try {
      const ok = await onCheckVerified();
      if (!ok) {
        setMessage('لم يتم تأكيد البريد بعد. افتح الرسالة في بريدك واضغط رابط التأكيد.');
      }
    } finally {
      setChecking(false);
    }
  };

  return (
    <div className="min-h-screen bg-[#0e171f] text-[#f0f5f9] flex flex-col">
      <HeroBanner compact />

      <div className="w-full max-w-md mx-auto px-5 pt-6 pb-12">
        <div className="bg-[#1c2a35] border border-[#273846] rounded-3xl p-6 text-center space-y-4">
          <div className="w-14 h-14 mx-auto rounded-2xl bg-[#4c3718] flex items-center justify-center text-[#eab85b]">
            <MailCheck className="w-7 h-7" />
          </div>

          <h1 className="font-display text-xl font-bold text-[#84c1e4]">
            تأكيد البريد الإلكتروني
          </h1>
          <p className="text-sm text-[#9cb0be] leading-relaxed">
            لحماية بيانات المخدومين، اضغط على رابط التفعيل المرسل إلى:
          </p>
          <p className="text-sm font-semibold text-[#f0f5f9] tabular-nums" dir="ltr">
            {email}
          </p>

          {message && (
            <p className="text-xs sm:text-sm text-[#eab85b]">{message}</p>
          )}

          <div className="space-y-2.5 pt-2">
            <button
              type="button"
              onClick={() => void handleCheck()}
              disabled={checking}
              className="w-full min-h-[46px] px-5 rounded-xl bg-[#84c1e4] hover:bg-[#9ad0ee] text-[#0e171f] font-display font-bold text-sm inline-flex items-center justify-center gap-2 cursor-pointer"
            >
              {checking ? <Loader2 className="w-4 h-4 animate-spin" /> : <RefreshCw className="w-4 h-4" />}
              تم التأكيد — دخول للتطبيق
            </button>

            <button
              type="button"
              onClick={() => void handleResend()}
              disabled={sending}
              className="w-full min-h-[44px] px-5 rounded-xl bg-[#15212b] border border-[#273846] text-[#f0f5f9] text-sm font-semibold inline-flex items-center justify-center gap-2 cursor-pointer"
            >
              {sending && <Loader2 className="w-4 h-4 animate-spin" />}
              إعادة إرسال رابط التفعيل
            </button>
          </div>

          <div className="pt-3 border-t border-[#273846]">
            <button
              type="button"
              onClick={onSignOut}
              className="inline-flex items-center gap-2 text-sm text-[#9cb0be] hover:text-[#f0f5f9] cursor-pointer"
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
