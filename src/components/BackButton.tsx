import { ArrowRight } from 'lucide-react';

interface BackButtonProps {
  onClick: () => void;
  label?: string;
}

export function BackButton({ onClick, label = 'رجوع' }: BackButtonProps) {
  return (
    <button
      type="button"
      onClick={onClick}
      className="inline-flex items-center gap-1.5 min-h-[38px] px-3 rounded-xl bg-[#15212b] hover:bg-[#1c2a35] border border-[#273846] text-xs sm:text-sm font-semibold text-[#84c1e4] transition-colors cursor-pointer whitespace-nowrap shrink-0"
    >
      <ArrowRight className="w-4 h-4 shrink-0" />
      <span>{label}</span>
    </button>
  );
}
