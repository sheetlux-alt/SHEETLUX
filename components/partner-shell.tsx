import Link from "next/link";
import { Logo } from "@/components/brand";
import { SignOutButton } from "@/components/sign-out";
import { PartnerNav } from "@/components/partner-nav";

export function PartnerShell({
  shopName,
  city,
  children,
  approved = true,
}: {
  shopName?: string;
  city?: string;
  children: React.ReactNode;
  approved?: boolean;
}) {
  return (
    <div className="min-h-screen">
      <header className="sticky top-0 z-40 border-b border-line bg-paper/95 backdrop-blur">
        <div className="shell flex h-[58px] items-center justify-between gap-4">
          <div className="flex items-center gap-3">
            <Logo href="/partner-desk" />
            <span className="hidden rounded-full border border-line bg-surface px-2 py-0.5 text-[10px] font-medium uppercase tracking-[0.1em] text-muted sm:inline">
              Partner desk
            </span>
          </div>
          <div className="flex items-center gap-3">
            <Link href="/" className="hidden text-[12.5px] text-muted hover:text-ink sm:block">Buyer site</Link>
            {approved ? <SignOutButton /> : null}
          </div>
        </div>
        {approved && shopName ? (
          <div className="shell flex items-center gap-2 pb-2 text-[11.5px] text-muted">
            <span className="h-1.5 w-1.5 rounded-full bg-accent" />
            {shopName}
            {city ? <span>· {city}</span> : null}
          </div>
        ) : null}
      </header>
      <div className="shell py-7">
        {approved ? (
          <div className="grid gap-7 lg:grid-cols-[188px_1fr]">
            <aside><PartnerNav /></aside>
            <div className="min-w-0">{children}</div>
          </div>
        ) : (
          <div className="mx-auto max-w-2xl">{children}</div>
        )}
      </div>
    </div>
  );
}
