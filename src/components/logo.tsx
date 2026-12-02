export function Logo({ className }: { className?: string }) {
  return (
    <svg viewBox="0 0 512 512" className={className} aria-hidden>
      <rect width="512" height="512" rx="112" fill="#5f6638" />
      <g fill="#f3ede0">
        <rect x="96" y="196" width="44" height="120" rx="14" />
        <rect x="372" y="196" width="44" height="120" rx="14" />
        <rect x="148" y="166" width="48" height="180" rx="16" />
        <rect x="316" y="166" width="48" height="180" rx="16" />
      </g>
      <rect x="196" y="240" width="120" height="32" rx="10" fill="#c0603c" />
    </svg>
  );
}
