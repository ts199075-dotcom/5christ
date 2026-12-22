import { useState } from 'react';
import { Download, Share, PlusSquare, MoreVertical, X, Smartphone } from 'lucide-react';
import { usePWAInstall } from '../hooks/usePWAInstall';

interface PWAInstallButtonProps {
  compact?: boolean;
}

export function PWAInstallButton({ compact = false }: PWAInstallButtonProps) {
  const { isInstallable, isInstalled, isIOS, install } = usePWAInstall();
  const [showGuide, setShowGuide] = useState(false);

  if (isInstalled) {
    return null;
  }

  const handleClick = async () => {
    if (isInstallable) {
      await install();
      return;
    }
    setShowGuide(true);
  };

  return (
    <>
      <button
        type="button"
        onClick={() => void handleClick()}
        className={`inline-flex items-center justify-center gap-1.5 rounded-xl bg-[#4c3718] hover:bg-[#5e441e] border border-[#eab85b]/40 text-[#eab85b] font-display font-bold transition-colors cursor-pointer whitespace-nowrap shrink-0 ${
          compact ? 'min-h-[36px] px-3 text-xs' : 'min-h-[38px] px-3.5 text-xs sm:text-sm'
        }`}
      >
        <Download className="w-3.5 h-3.5 shrink-0" />
        <span>تثبيت التطبيق</span>
      </button>

      {showGuide && (
        <div
          className="fixed inset-0 z-50 flex items-center justify-center bg-black/70 backdrop-blur-sm p-4"
          role="dialog"
          aria-modal="true"
          aria-labelledby="install-guide-title"
          onClick={() => setShowGuide(false)}
        >
          <div
            className="w-full max-w-sm bg-[#1c2a35] border border-[#273846] rounded-3xl p-6 space-y-4 shadow-2xl"
            onClick={(e) => e.stopPropagation()}
          >
            <div className="flex items-start justify-between gap-3">
              <div className="flex items-center gap-2.5">
                <span className="w-10 h-10 rounded-xl bg-[#4c3718] text-[#eab85b] flex items-center justify-center shrink-0">
                  <Smartphone className="w-5 h-5" />
                </span>
                <div>
                  <h2 id="install-guide-title" className="font-display text-base font-bold text-[#f0f5f9]">
                    تثبيت التطبيق على تليفونك
                  </h2>
                  <p className="text-xs text-[#9cb0be]">
                    {isIOS ? 'خطوات الآيفون (Safari)' : 'خطوات التثبيت السريع'}
                  </p>
                </div>
              </div>
              <button
                type="button"
                onClick={() => setShowGuide(false)}
                aria-label="إغلاق"
                className="min-h-[36px] min-w-[36px] rounded-xl bg-[#15212b] text-[#9cb0be] hover:text-[#f0f5f9] flex items-center justify-center cursor-pointer"
              >
                <X className="w-4 h-4" />
              </button>
            </div>

            {isIOS ? (
              <ol className="space-y-3 text-sm text-[#f0f5f9] leading-relaxed">
                <li className="flex items-start gap-2.5 bg-[#15212b] border border-[#273846] rounded-2xl p-3">
                  <span className="w-6 h-6 rounded-full bg-[#203747] text-[#84c1e4] text-xs font-bold flex items-center justify-center shrink-0">
                    1
                  </span>
                  <span>
                    افتح الموقع من متصفح <strong>Safari</strong> واضغط على زر المشاركة{' '}
                    <Share className="inline w-4 h-4 text-[#84c1e4] mx-0.5" /> في أسفل الشاشة.
                  </span>
                </li>
                <li className="flex items-start gap-2.5 bg-[#15212b] border border-[#273846] rounded-2xl p-3">
                  <span className="w-6 h-6 rounded-full bg-[#203747] text-[#84c1e4] text-xs font-bold flex items-center justify-center shrink-0">
                    2
                  </span>
                  <span>
                    اختر <strong>إضافة إلى الشاشة الرئيسية</strong>{' '}
                    <PlusSquare className="inline w-4 h-4 text-[#eab85b] mx-0.5" /> ثم اضغط <strong>إضافة</strong>.
                  </span>
                </li>
              </ol>
            ) : (
              <ol className="space-y-3 text-sm text-[#f0f5f9] leading-relaxed">
                <li className="flex items-start gap-2.5 bg-[#15212b] border border-[#273846] rounded-2xl p-3">
                  <span className="w-6 h-6 rounded-full bg-[#203747] text-[#84c1e4] text-xs font-bold flex items-center justify-center shrink-0">
                    1
                  </span>
                  <span>
                    اضغط على زر القائمة <MoreVertical className="inline w-4 h-4 text-[#84c1e4]" /> في أعلى متصفح Chrome أو Edge.
                  </span>
                </li>
                <li className="flex items-start gap-2.5 bg-[#15212b] border border-[#273846] rounded-2xl p-3">
                  <span className="w-6 h-6 rounded-full bg-[#203747] text-[#84c1e4] text-xs font-bold flex items-center justify-center shrink-0">
                    2
                  </span>
                  <span>
                    اختر <strong>تثبيت التطبيق</strong> أو <strong>الإضافة إلى الشاشة الرئيسية</strong> ليظهر كأيقونة على تليفونك.
                  </span>
                </li>
              </ol>
            )}

            <button
              type="button"
              onClick={() => setShowGuide(false)}
              className="w-full min-h-[44px] rounded-xl bg-[#84c1e4] hover:bg-[#9ad0ee] text-[#0e171f] font-display font-bold text-sm cursor-pointer"
            >
              حسناً
            </button>
          </div>
        </div>
      )}
    </>
  );
}
