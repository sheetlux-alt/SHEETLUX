import Link from "next/link";
import { redirect } from "next/navigation";
import { getMerchantState } from "@/lib/auth";
import { ApplicationForm } from "@/components/application-form";

export const dynamic = "force-dynamic";

export default async function ApplyPage({
  searchParams,
}: {
  searchParams: Promise<{ error?: string }>;
}) {
  const { error } = await searchParams;
  const state = await getMerchantState();

  if (state.shop && state.application?.status === "approved") redirect("/partner-desk");
  if (state.application && ["pending", "needs_info"].includes(state.application.status)) {
    redirect("/partner-desk/status");
  }

  return (
    <div>
      <div className="mb-6">
        <p className="mb-2 text-[11px] font-semibold uppercase tracking-[0.14em] text-accent">Apply to sell on SheetLux</p>
        <h1 className="display text-[30px] leading-tight text-ink">List your print shop</h1>
        <p className="mt-2 max-w-xl text-[14px] leading-relaxed text-muted">
          Send your shop details for review. SheetLux approves every shop before it appears to buyers.
          You keep your own prices and printing devices.
        </p>
      </div>

      {error ? (
        <div className="mb-4 rounded-lg border border-[#eccdc7] bg-[#fdf5f3] px-3.5 py-2.5 text-[13px] text-[#97281d]">
          {error}
        </div>
      ) : null}

      {state.application?.status === "rejected" ? (
        <div className="mb-4 rounded-lg border border-[#ead9b5] bg-[#fdf9f0] px-3.5 py-2.5 text-[13px] text-[#7c4c0f]">
          <p className="font-medium">Your last application needs changes.</p>
          <p className="mt-0.5">{state.application.rejected_reason ?? "See the note from SheetLux."}</p>
          <p className="mt-1">Fix the details below and submit again.</p>
        </div>
      ) : null}

      <ApplicationForm defaults={state.application as Record<string, unknown> | null} />
      <p className="mt-6 text-[12px] text-muted">
        Already applied? <Link href="/partner-desk/status" className="text-accent underline underline-offset-4">Check your status</Link>
      </p>
    </div>
  );
}
