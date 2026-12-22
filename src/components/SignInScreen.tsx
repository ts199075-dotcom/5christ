import { useState, type FormEvent } from 'react';
import { Eye, EyeOff, Loader2, LogIn, UserPlus } from 'lucide-react';
import { HeroBanner } from './HeroBanner';
import { PWAInstallButton } from './PWAInstallButton';

interface SignInScreenProps {
  onEmailSignIn: (email: string, password: string) => Promise<void>;
  onEmailSignUp: (name: string, email: string, password: string) => Promise<void>;
  onGoogleSignIn: () => Promise<void>;
  onResetPassword: (email: string) => Promise<string | null>;
  loading: boolean;
  error: string;
}

export function SignInScreen({
  onEmailSignIn,
  onEmailSignUp,
  onGoogleSignIn,
  onResetPassword,
  loading,
  error,
}: SignInScreenProps) {
  const [mode, setMode] = useState<'login' | 'signup'>('login');
  const [name, setName] = useState('');
  const [email, setEmail] = useState('');
  const [password, setPassword] = useState('');
  const [showPass, setShowPass] = useState(false);
  const [resetMessage, setResetMessage] = useState('');
  const [resetting, setResetting] = useState(false);

  const handleResetClick = async () => {
    setResetMessage('');
    const trimmed = email.trim();
    if (!trimmed) {
      setResetMessage('اكتب بريدك الإلكتروني أولاً ثم اضغط «نسيت كلمة المرور؟».');
      return;
    }
    setResetting(true);
    try {
      const err = await onResetPassword(trimmed);
      if (err) {
        setResetMessage(err);
      } else {
        setResetMessage(
          'لو الحساب مرتبط بكلمة مرور، ستصلك رسالة إعادة تعيين على بريدك الإلكتروني. لو كنت بتدخل بحساب Google، ادخل بزر Google بالأسفل واضغط «تعيين كلمة مرور».',
        );
      }
    } finally {
      setResetting(false);
    }
  };

  const handleSubmit = async (e: FormEvent) => {
    e.preventDefault();
    if (!email.trim() || !password) return;
    if (mode === 'login') {
      await onEmailSignIn(email.trim(), password);
    } else {
      await onEmailSignUp(name.trim(), email.trim(), password);
    }
  };

  return (
    <div className="min-h-screen bg-[#0e171f] text-[#f0f5f9] flex flex-col">
      <div className="sticky top-0 z-30 flex items-center justify-between gap-3 px-4 py-2.5 bg-[#0e171f]/95 backdrop-blur-md border-b border-[#273846]">
        <span className="font-display text-sm sm:text-base font-bold text-[#84c1e4] truncate">
          فصل سنة خامسة
        </span>
        <PWAInstallButton compact />
      </div>
      <div className="w-full max-w-4xl mx-auto flex-1 flex flex-col pb-12">
        <HeroBanner compact />

        <div className="px-5 sm:px-8 pt-5 flex-1 flex flex-col items-center">
          <div className="text-center max-w-lg">
            <h1 className="font-display text-2xl sm:text-3xl font-bold text-[#84c1e4] tracking-tight text-balance">
              مدارس الأحد لأولاد الأمير
            </h1>
            <p className="mt-1.5 text-sm sm:text-base font-medium text-[#f0f5f9]">
              فصل سنة خامسة
              <span className="mx-2 text-[#738998]" aria-hidden="true">·</span>
              <span className="text-[#eab85b]">شفيع الفصل: الشهيد استفانوس</span>
            </p>
            <p className="mt-2 text-xs sm:text-sm text-[#9cb0be]">
              دخول خاص بخدام فصل سنة خامسة فقط
            </p>
          </div>

          {/* Login / Signup Card */}
          <div className="mt-6 w-full max-w-md bg-[#1c2a35] border border-[#273846] rounded-3xl p-6 space-y-5">
            <div className="grid grid-cols-2 p-1 rounded-xl bg-[#0e171f] border border-[#273846]">
              <button
                type="button"
                onClick={() => setMode('login')}
                className={`min-h-[40px] rounded-lg text-sm font-bold transition-colors cursor-pointer ${
                  mode === 'login'
                    ? 'bg-[#84c1e4] text-[#0e171f]'
                    : 'text-[#9cb0be] hover:text-[#f0f5f9]'
                }`}
              >
                تسجيل الدخول
              </button>
              <button
                type="button"
                onClick={() => setMode('signup')}
                className={`min-h-[40px] rounded-lg text-sm font-bold transition-colors cursor-pointer ${
                  mode === 'signup'
                    ? 'bg-[#84c1e4] text-[#0e171f]'
                    : 'text-[#9cb0be] hover:text-[#f0f5f9]'
                }`}
              >
                حساب خادم جديد
              </button>
            </div>

            <form onSubmit={(e) => void handleSubmit(e)} className="space-y-4">
              {mode === 'signup' && (
                <div>
                  <label htmlFor="auth-name" className="block text-xs font-semibold text-[#9cb0be] mb-1.5">
                    الاسم
                  </label>
                  <input
                    id="auth-name"
                    type="text"
                    required
                    value={name}
                    onChange={(e) => setName(e.target.value)}
                    placeholder="اكتب اسمك الكامل"
                    className="w-full min-h-[46px] px-4 rounded-xl bg-[#0e171f] border border-[#273846] text-sm text-[#f0f5f9] placeholder:text-[#738998] focus:outline-none focus:border-[#84c1e4]"
                  />
                </div>
              )}

              <div>
                <label htmlFor="auth-email" className="block text-xs font-semibold text-[#9cb0be] mb-1.5">
                  البريد الإلكتروني
                </label>
                <input
                  id="auth-email"
                  type="email"
                  required
                  autoComplete="email"
                  value={email}
                  onChange={(e) => setEmail(e.target.value)}
                  placeholder="name@gmail.com"
                  dir="ltr"
                  className="w-full min-h-[46px] px-4 rounded-xl bg-[#0e171f] border border-[#273846] text-sm text-[#f0f5f9] text-right placeholder:text-[#738998] focus:outline-none focus:border-[#84c1e4]"
                />
              </div>

              <div>
                <label htmlFor="auth-password" className="block text-xs font-semibold text-[#9cb0be] mb-1.5">
                  كلمة المرور
                </label>
                <div className="relative">
                  <input
                    id="auth-password"
                    type={showPass ? 'text' : 'password'}
                    required
                    minLength={6}
                    autoComplete={mode === 'login' ? 'current-password' : 'new-password'}
                    value={password}
                    onChange={(e) => setPassword(e.target.value)}
                    placeholder="••••••"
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

              {mode === 'login' && (
                <div className="flex justify-start -mt-1">
                  <button
                    type="button"
                    disabled={loading || resetting}
                    onClick={() => void handleResetClick()}
                    className="text-xs font-semibold text-[#84c1e4] hover:text-[#9ad0ee] transition-colors cursor-pointer disabled:opacity-60"
                  >
                    {resetting ? 'جاري الإرسال...' : 'نسيت كلمة المرور؟'}
                  </button>
                </div>
              )}

              {resetMessage && (
                <p role="status" className="text-xs text-[#84c1e4] leading-relaxed">
                  {resetMessage}
                </p>
              )}

              {error && (
                <p role="alert" className="text-xs sm:text-sm text-[#f87171] leading-relaxed">
                  {error}
                </p>
              )}

              <button
                type="submit"
                disabled={loading}
                className="w-full min-h-[48px] px-5 rounded-xl bg-[#84c1e4] hover:bg-[#9ad0ee] text-[#0e171f] font-display font-bold text-sm sm:text-base flex items-center justify-center gap-2 transition-colors cursor-pointer disabled:opacity-60"
              >
                {loading ? (
                  <Loader2 className="w-5 h-5 animate-spin" />
                ) : mode === 'login' ? (
                  <>
                    <LogIn className="w-4 h-4" />
                    دخول
                  </>
                ) : (
                  <>
                    <UserPlus className="w-4 h-4" />
                    إنشاء الحساب
                  </>
                )}
              </button>
            </form>

            <div className="flex items-center gap-3 text-xs text-[#738998]">
              <span className="h-px flex-1 bg-[#273846]" />
              <span>أو</span>
              <span className="h-px flex-1 bg-[#273846]" />
            </div>

            <button
              type="button"
              onClick={() => void onGoogleSignIn()}
              disabled={loading}
              className="w-full min-h-[46px] px-4 rounded-xl bg-[#15212b] hover:bg-[#233442] border border-[#273846] text-[#f0f5f9] font-semibold text-sm flex items-center justify-center gap-2.5 transition-colors cursor-pointer disabled:opacity-60"
            >
              <svg className="w-4 h-4 shrink-0" viewBox="0 0 24 24" aria-hidden="true">
                <path
                  fill="#84c1e4"
                  d="M21.35 11.1h-9.18v2.73h6.51c-.33 3.81-3.5 5.44-6.5 5.44C8.36 19.27 5 16.25 5 12c0-4.1 3.2-7.27 7.2-7.27 3.09 0 4.9 1.97 4.9 1.97L19 4.72S16.56 2 12.1 2C6.42 2 2.03 6.8 2.03 12c0 5.05 4.13 10 10.22 10 5.35 0 9.25-3.67 9.25-9.09 0-1.15-.15-1.81-.15-1.81z"
                />
              </svg>
              الدخول السريع بحساب Google
            </button>
          </div>
        </div>
      </div>
    </div>
  );
}
