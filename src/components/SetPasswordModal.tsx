import { useState, type FormEvent } from 'react';
import { Eye, EyeOff, KeyRound, Loader2, X } from 'lucide-react';

interface SetPasswordModalProps {
  open: boolean;
  userEmail: string;
  hasExistingPassword: boolean;
  onClose: () => void;
  onSave: (newPassword: string) => Promise<string | null>;
}

export function SetPasswordModal({
  open,
  userEmail,
  hasExistingPassword,
  onClose,
  onSave,
}: SetPasswordModalProps) {
  const [password, setPassword] = useState('');
  const [confirmPassword, setConfirmPassword] = useState('');
  const [showPass, setShowPass] = useState(false);
  const [saving, setSaving] = useState(false);
  const [error, setError] = useState('');

  if (!open) return null;

  const handleClose = () => {
    if (saving) return;
    setPassword('');
    setConfirmPassword('');
    setError('');
    setShowPass(false);
    onClose();
  };

  const handleSubmit = async (e: FormEvent) => {
    e.preventDefault();
    setError('');

    if (password.length < 6) {
      setError('كلمة المرور يجب أن تكون 6 أحرف أو أرقام على الأقل.');
      return;
    }
    if (password !== confirmPassword) {
      setError('كلمتا المرور غير متطابقتين.');
      return;
    }

    setSaving(true);
    try {
      const errMsg = await onSave(password);
      if (errMsg) {
        setError(errMsg);
      } else {
        setPassword('');
        setConfirmPassword('');
        setShowPass(false);
        onClose();
      }
    } finally {
      setSaving(false);
    }
  };

  return (
    <div
      className="fixed inset-0 z-50 flex items-center justify-center bg-black/70 backdrop-blur-sm p-4"
      role="dialog"
      aria-modal="true"
      aria-labelledby="set-password-title"
    >
      <div className="w-full max-w-md bg-[#1c2a35] border border-[#273846] rounded-3xl p-6 shadow-2xl space-y-5">
        <div className="flex items-start justify-between gap-3">
          <div className="flex items-center gap-3 min-w-0">
            <div className="w-10 h-10 rounded-xl bg-[#4c3718] text-[#eab85b] flex items-center justify-center shrink-0">
              <KeyRound className="w-5 h-5" />
            </div>
            <div className="min-w-0">
              <h2
                id="set-password-title"
                className="font-display text-lg font-bold text-[#f0f5f9]"
              >
                {hasExistingPassword
                  ? 'تغيير كلمة المرور'
                  : 'تفعيل الدخول بالإيميل والباسورد'}
              </h2>
              <p className="text-xs text-[#9cb0be] truncate" dir="ltr">
                {userEmail}
              </p>
            </div>
          </div>
          <button
            type="button"
            onClick={handleClose}
            aria-label="إغلاق"
            className="min-h-[36px] min-w-[36px] rounded-xl bg-[#0e171f] hover:bg-[#233442] text-[#9cb0be] hover:text-[#f0f5f9] flex items-center justify-center cursor-pointer shrink-0"
          >
            <X className="w-4 h-4" />
          </button>
        </div>

        <p className="text-xs sm:text-sm text-[#9cb0be] leading-relaxed">
          {hasExistingPassword
            ? 'أدخل كلمة المرور الجديدة لتحديث بيانات الدخول الخاصة بحسابك.'
            : 'أدخل كلمة مرور من اختيارك لربطها بحسابك الحالي، وبكده تقدر تدخل بعد ذلك بالإيميل وكلمة المرور أو بحساب Google.'}
        </p>

        <form onSubmit={(e) => void handleSubmit(e)} className="space-y-4">
          <div>
            <label
              htmlFor="new-account-password"
              className="block text-xs font-semibold text-[#9cb0be] mb-1.5"
            >
              كلمة المرور الجديدة
            </label>
            <div className="relative">
              <input
                id="new-account-password"
                type={showPass ? 'text' : 'password'}
                required
                minLength={6}
                autoComplete="new-password"
                value={password}
                onChange={(e) => setPassword(e.target.value)}
                placeholder="6 أحرف أو أرقام على الأقل"
                dir="ltr"
                className="w-full min-h-[46px] pl-11 pr-4 rounded-xl bg-[#0e171f] border border-[#273846] text-sm text-[#f0f5f9] text-right placeholder:text-[#738998] focus:outline-none focus:border-[#84c1e4]"
              />
              <button
                type="button"
                onClick={() => setShowPass((v) => !v)}
                aria-label={showPass ? 'إخفاء كلمة المرور' : 'إظهار كلمة المرور'}
                className="absolute left-2 top-1/2 -translate-y-1/2 min-h-[36px] min-w-[36px] flex items-center justify-center text-[#738998] hover:text-[#f0f5f9] cursor-pointer"
              >
                {showPass ? <EyeOff className="w-4 h-4" /> : <Eye className="w-4 h-4" />}
              </button>
            </div>
          </div>

          <div>
            <label
              htmlFor="confirm-account-password"
              className="block text-xs font-semibold text-[#9cb0be] mb-1.5"
            >
              تأكيد كلمة المرور
            </label>
            <input
              id="confirm-account-password"
              type={showPass ? 'text' : 'password'}
              required
              minLength={6}
              autoComplete="new-password"
              value={confirmPassword}
              onChange={(e) => setConfirmPassword(e.target.value)}
              placeholder="أعد كتابة كلمة المرور"
              dir="ltr"
              className="w-full min-h-[46px] px-4 rounded-xl bg-[#0e171f] border border-[#273846] text-sm text-[#f0f5f9] text-right placeholder:text-[#738998] focus:outline-none focus:border-[#84c1e4]"
            />
          </div>

          {error && (
            <p role="alert" className="text-xs sm:text-sm text-[#f87171] leading-relaxed">
              {error}
            </p>
          )}

          <div className="flex items-center gap-2 pt-1">
            <button
              type="submit"
              disabled={saving}
              className="flex-1 min-h-[46px] px-5 rounded-xl bg-[#84c1e4] hover:bg-[#9ad0ee] text-[#0e171f] font-display font-bold text-sm flex items-center justify-center gap-2 transition-colors cursor-pointer disabled:opacity-60"
            >
              {saving ? <Loader2 className="w-4 h-4 animate-spin" /> : null}
              حفظ كلمة المرور
            </button>
            <button
              type="button"
              onClick={handleClose}
              disabled={saving}
              className="min-h-[46px] px-4 rounded-xl bg-[#15212b] hover:bg-[#233442] border border-[#273846] text-sm font-semibold text-[#9cb0be] hover:text-[#f0f5f9] transition-colors cursor-pointer disabled:opacity-60"
            >
              إلغاء
            </button>
          </div>
        </form>
      </div>
    </div>
  );
}
