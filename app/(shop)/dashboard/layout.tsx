import Link from "next/link";
import { requireUser } from "@/lib/auth";
import { DashboardNav } from "@/components/dashboard-nav";

export default async function DashboardLayout({ children }: { children: React.ReactNode }) {
  const user = await requireUser("/dashboard");
  return (
    <div className="shell grid gap-8 py-8 lg:grid-cols-[210px_1fr]">
      <aside>
        <div className="mb-6">
          <p className="text-[13px] font-medium text-ink">{user.user_metadata?.full_name ?? "My account"}</p>
          <p className="truncate text-[12px] text-muted">{user.email}</p>
        </div>
        <DashboardNav />
        <Link href="/stores" className="mt-6 block text-[12.5px] text-muted hover:text-ink">
          ← Browse shops
        </Link>
      </aside>
      <div className="min-w-0">{children}</div>
    </div>
  );
}
