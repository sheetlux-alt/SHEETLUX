import Link from "next/link";
import { Logo } from "@/components/brand";
import { SignOutButton } from "@/components/sign-out";
import { AdminNav } from "@/components/admin-nav";

export function AdminShell({ children, email }: { children: React.ReactNode; email: string }) {
  return (
    <div className="min-h-screen bg-paper">
      <header className="sticky top-0 z-40 border-b border-line bg-paper/95 backdrop-blur">
        <div className="shell flex h-[56px] items-center justify-between gap-4">
          <div className="flex items-center gap-3">
            <Logo href="/platform-console" />
            <span className="rounded-full border border-line bg-surface px-2 py-0.5 text-[10px] font-medium uppercase tracking-[0.1em] text-muted">
              Platform console
            </span>
          </div>
          <div className="flex items-center gap-3">
            <span className="hidden text-[12px] text-muted sm:block">{email}</span>
            <Link href="/" className="text-[12.5px] text-muted hover:text-ink">Marketplace</Link>
            <SignOutButton />
          </div>
        </div>
      </header>
      <div className="shell py-6">
        <div className="grid gap-6 lg:grid-cols-[184px_1fr]">
          <aside><AdminNav /></aside>
          <div className="min-w-0">{children}</div>
        </div>
      </div>
    </div>
  );
}
