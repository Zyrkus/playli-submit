export function Logo({ className = "" }: { className?: string }) {
  return (
    <span className={`font-black tracking-tight ${className}`}>
      playli<span className="gradient-text">.</span>
      <span className="ml-1 text-xs font-semibold uppercase tracking-widest text-muted">submit</span>
    </span>
  );
}
