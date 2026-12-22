import Link from "next/link";
import { buttonClass } from "@/components/ui";
import { Logo } from "@/components/brand";

export default function NotFound() {
  return (
    <div className="flex min-h-screen flex-col items-center justify-center px-6 text-center">
      <Logo />
      <p className="mt-8 font-mono text-[11px] uppercase tracking-[0.16em] text-muted">404</p>
      <h1 className="display mt-2 text-[30px] text-ink">This page is not available</h1>
      <p className="mt-2 max-w-sm text-[14px] text-muted">
        The link may be old, or the page may belong to another account.
      </p>
      <div className="mt-6 flex gap-2">
        <Link href="/" className={buttonClass("primary")}>Go to SheetLux</Link>
        <Link href="/stores" className={buttonClass("secondary")}>Find a print shop</Link>
      </div>
    </div>
  );
}
