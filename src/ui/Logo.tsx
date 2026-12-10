export function LogoMark({ size = 28 }: { size?: number }) {
  return (
    <svg width={size} height={size} viewBox="0 0 64 64" aria-hidden>
      <defs><linearGradient id="lg" x1="0" y1="0" x2="1" y2="1"><stop offset="0" stopColor="#3df0b9" /><stop offset="1" stopColor="#12a97d" /></linearGradient></defs>
      <rect width="64" height="64" rx="17" fill="url(#lg)" />
      <path d="M17 47 L32 15 L47 47" fill="none" stroke="#04211a" strokeWidth="6.5" strokeLinecap="round" strokeLinejoin="round" />
      <path d="M22.5 37.5 H41.5" stroke="#04211a" strokeWidth="6.5" strokeLinecap="round" />
      <circle cx="12.5" cy="37.5" r="0" />
    </svg>
  );
}
