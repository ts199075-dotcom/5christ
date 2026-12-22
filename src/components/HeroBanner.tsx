import { useState } from 'react';
import { Church } from 'lucide-react';

interface HeroBannerProps {
  compact?: boolean;
}

/**
 * Displays the serene church illustration from the attached reference
 * (/assets/aistudio/image_7a1d2d4b.png, 723x1600), cropped precisely to the
 * sky, olive branches, golden cross, and church facade (y: 4.65% -> 30.6%),
 * hiding the top phone chrome and fading softly into the #0e171f canvas.
 */
export function HeroBanner({ compact = false }: HeroBannerProps) {
  const [imgFailed, setImgFailed] = useState(false);

  return (
    <div className="relative w-full select-none">
      <div
        className={`relative w-full overflow-hidden flex justify-center bg-gradient-to-b from-[#7cb6d5] via-[#4a748b] to-[#0e171f] ${
          compact ? 'pt-0' : ''
        }`}
      >
        <div
          className={`relative w-full overflow-hidden ${
            compact
              ? 'max-w-[520px] aspect-[723/390]'
              : 'max-w-[600px] aspect-[723/415]'
          } sm:[mask-image:linear-gradient(to_right,transparent,black_10%,black_90%,transparent)]`}
        >
          {!imgFailed ? (
            <img
              src="/assets/aistudio/image_7a1d2d4b.png"
              alt="كنيسة مدارس الأحد لأولاد الأمير"
              referrerPolicy="no-referrer"
              onError={() => setImgFailed(true)}
              className="w-full h-auto block -translate-y-[4.65%]"
            />
          ) : (
            <div className="w-full h-full flex items-center justify-center">
              <Church className="w-20 h-20 text-[#f0f5f9]/70" />
            </div>
          )}
        </div>

        {/* Smooth bottom scrim fading seamlessly into the midnight canvas */}
        <div
          aria-hidden="true"
          className="absolute inset-x-0 bottom-0 h-20 sm:h-24 bg-gradient-to-t from-[#0e171f] via-[#0e171f]/75 to-transparent pointer-events-none"
        />
      </div>

      {/* Overlapping sky-blue circular church emblem matching the reference */}
      <div className="relative z-10 flex justify-center -mt-11 sm:-mt-13">
        <div
          className={`rounded-full bg-[#84c1e4] flex items-center justify-center shadow-lg shadow-black/40 ring-4 ring-[#0e171f] ${
            compact ? 'w-20 h-20 sm:w-22 sm:h-22' : 'w-24 h-24 sm:w-26 sm:h-26'
          }`}
        >
          <svg
            viewBox="0 0 64 64"
            aria-hidden="true"
            className={compact ? 'w-10 h-10 text-[#4c3718]' : 'w-12 h-12 text-[#4c3718]'}
            fill="currentColor"
          >
            <rect x="29.5" y="6" width="5" height="16" rx="2" />
            <rect x="24" y="10.5" width="16" height="5" rx="2" />
            <path d="M18 32c0-7.7 6.3-14 14-14s14 6.3 14 14v2H18v-2z" />
            <path d="M12 36l8-6v24h-6c-1.1 0-2-.9-2-2V36z" />
            <path d="M52 36l-8-6v24h6c1.1 0 2-.9 2-2V36z" />
            <path d="M20 31h24v23H20V31z" />
            <path d="M26 54V43c0-3.3 2.7-6 6-6s6 2.7 6 6v11H26z" fill="#84c1e4" />
          </svg>
        </div>
      </div>
    </div>
  );
}
