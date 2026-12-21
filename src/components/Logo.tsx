export function LogoMark({ className = "h-9 w-9" }: { className?: string }) {
  return (
    <svg viewBox="0 0 40 40" className={className} aria-hidden="true">
      <rect width="40" height="40" rx="11" fill="#c4532d" />
      <circle cx="29" cy="11" r="5" fill="#f2b33d" />
      <path d="M8.5 20.5 20 10.5l11.5 10" fill="none" stroke="#fbf6ee" strokeWidth="3.4" strokeLinecap="round" strokeLinejoin="round" />
      <path d="M12.5 18.5V30h15V18.5" fill="none" stroke="#fbf6ee" strokeWidth="3.4" strokeLinejoin="round" />
      <path d="M17.5 30v-5.5a2.5 2.5 0 0 1 5 0V30z" fill="#fbf6ee" />
    </svg>
  );
}

export function Logo({ compact = false }: { compact?: boolean }) {
  return (
    <span className="inline-flex items-center gap-2.5">
      <LogoMark />
      <span className={`whitespace-nowrap text-lg font-extrabold tracking-[0.12em] text-forest sm:text-xl sm:tracking-[0.18em] ${compact ? "hidden min-[420px]:inline" : ""}`}>RADAR LATINO</span>
    </span>
  );
}
