/** Offizielles Playli-Logo (weiß, für dunklen Hintergrund) + Produktzusatz „Submit“. */
export function Logo({ className = "" }: { className?: string }) {
  return (
    <span className={`inline-flex items-center gap-2 ${className}`}>
      {/* eslint-disable-next-line @next/next/no-img-element */}
      <img src="/brand/playli-logo-white.svg" alt="Playli" width={93} height={30} className="h-[30px] w-auto" />
      <span className="text-[11px] font-semibold uppercase tracking-[.25em] text-muted">Submit</span>
    </span>
  );
}
