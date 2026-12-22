import type { Metadata } from "next";
import { requireAdmin, getSessionUser } from "@/lib/auth";
import { AdminShell } from "@/components/admin-shell";

export const metadata: Metadata = {
  title: "Platform console",
  robots: { index: false, follow: false },
};
export const dynamic = "force-dynamic";

export default async function ConsoleLayout({ children }: { children: React.ReactNode }) {
  await requireAdmin();
  const user = await getSessionUser();
  return <AdminShell email={user?.email ?? ""}>{children}</AdminShell>;
}
