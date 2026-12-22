import type { Metadata } from "next";
import { requireUser } from "@/lib/auth";
import { getMerchantState } from "@/lib/auth";
import { PartnerShell } from "@/components/partner-shell";

export const metadata: Metadata = {
  title: "Partner desk",
  robots: { index: false, follow: false },
};
export const dynamic = "force-dynamic";

export default async function PartnerLayout({ children }: { children: React.ReactNode }) {
  await requireUser("/partner-desk");
  const state = await getMerchantState();
  const approved = Boolean(state.shop && state.application?.status === "approved");

  return (
    <PartnerShell
      approved={approved}
      shopName={state.shop?.name}
      city={state.shop?.city}
    >
      {children}
    </PartnerShell>
  );
}
