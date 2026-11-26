/** Provisional wordmark: a sheet of paper with a crop-mark corner and a dimension tick. */
export function LogoMark({ className = 'size-7' }: { className?: string }) {
  return (
    <svg viewBox="0 0 32 32" className={className} aria-hidden>
      <rect x="7" y="5" width="18" height="22" rx="2" fill="#176B57" />
      <path d="M11 11h10M11 15h10M11 19h6" stroke="#EAF5F1" strokeWidth="1.6" strokeLinecap="round" />
      <path d="M3 9V3h6M29 23v6h-6" stroke="#176B57" strokeWidth="1.8" fill="none" strokeLinecap="square" />
    </svg>
  );
}

export function Logo() {
  return (
    <span className="inline-flex items-center gap-2">
      <LogoMark />
      <span className="text-[17px] font-semibold tracking-tight text-ink">
        Print<span className="text-brand">Ready</span>
      </span>
    </span>
  );
}
