import Link from "next/link";
import clsx from "clsx";

export function Logo({ href = "/", compact = false }: { href?: string; compact?: boolean }) {
  return (
    <Link href={href} className="group flex items-center gap-2.5" aria-label="SheetLux home">
      <span className="relative flex h-7 w-7 items-center justify-center rounded-[7px] bg-accent">
        <span className="absolute left-[7px] top-[6px] h-[14px] w-[9px] rounded-[2px] border border-white/70" />
        <span className="absolute left-[11px] top-[9px] h-[14px] w-[9px] rounded-[2px] border border-white" />
      </span>
      {!compact ? (
        <span className="flex flex-col leading-none">
          <span className="text-[15px] font-semibold tracking-[0.12em] text-ink">SHEETLUX</span>
          <span className="mt-[3px] text-[9.5px] uppercase tracking-[0.16em] text-muted">Print marketplace</span>
        </span>
      ) : null}
    </Link>
  );
}

export function Wordmark({ className }: { className?: string }) {
  return (
    <span className={clsx("font-semibold tracking-[0.14em]", className)}>SHEETLUX</span>
  );
}
