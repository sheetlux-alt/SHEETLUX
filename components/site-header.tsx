import Link from "next/link";
import { getSessionUser, getMerchantState, getRoles } from "@/lib/auth";
import { Logo } from "@/components/brand";
import { buttonClass } from "@/components/ui";
import { SignOutButton } from "@/components/sign-out";

export async function SiteHeader() {
  const [user, roles, merchant] = await Promise.all([getSessionUser(), getRoles(), getMerchantState()]);
  const isAdmin = roles.includes("admin");
  const isMerchant = Boolean(merchant.shop) || roles.includes("merchant");

  return (
    <header className="sticky top-0 z-40 border-b border-line bg-paper/90 backdrop-blur">
      <div className="shell flex h-[62px] items-center justify-between gap-6">
        <div className="flex items-center gap-8">
          <Logo />
          <nav className="hidden items-center gap-6 text-[13.5px] text-muted md:flex">
            <Link href="/stores" className="muted-link">
              Find shops
            </Link>
            <Link href="/#how" className="muted-link">
              How it works
            </Link>
            <Link href="/partner-desk" className="muted-link">
              For shop owners
            </Link>
          </nav>
        </div>

        <div className="flex items-center gap-2">
          {user ? (
            <>
              {isAdmin ? (
                <Link href="/platform-console" className="hidden text-[13px] text-muted hover:text-ink sm:block">
                  Console
                </Link>
              ) : null}
              {isMerchant ? (
                <Link href="/partner-desk" className="hidden text-[13px] text-muted hover:text-ink sm:block">
                  Partner desk
                </Link>
              ) : null}
              <Link href="/dashboard" className={buttonClass("secondary")}>
                My orders
              </Link>
              <SignOutButton />
            </>
          ) : (
            <>
              <Link href="/login" className="btn btn-ghost hidden sm:inline-flex">
                Sign in
              </Link>
              <Link href="/register" className={buttonClass("primary")}>
                Get started
              </Link>
            </>
          )}
        </div>
      </div>
    </header>
  );
}
