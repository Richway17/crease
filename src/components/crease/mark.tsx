export function CreaseMark({ className }: { className?: string }) {
  return (
    <svg viewBox="0 0 32 32" className={className} role="img" aria-label="Halfsheet logo">
      <rect width="32" height="32" rx="7" className="fill-bg" />
      <rect x="6" y="5.5" width="20" height="21" rx="1.5" className="fill-fg" />
      <path d="M16 5.5h10v21H16z" className="fill-shade" />
      <rect x="15.65" y="5.5" width="0.7" height="21" className="fill-lamp" />
      <rect x="13.4" y="12.5" width="5.2" height="7" rx="0.6" className="fill-bg" />
      <rect x="20.2" y="8.2" width="2.6" height="2.6" rx="0.4" className="fill-lamp" />
    </svg>
  );
}
