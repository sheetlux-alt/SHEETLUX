import Link from "next/link";
import { redirect } from "next/navigation";
import { getMerchantState } from "@/lib/auth";
import { Alert, Card, buttonClass } from "@/components/ui";
import { formatDate } from "@/lib/format";

export const dynamic = "force-dynamic";

export default async function StatusPage({
  searchParams,
}: {
  searchParams: Promise<{ submitted?: string }>;
}) {
  const { submitted } = await searchParams;
  const state = await getMerchantState();

  if (!state.application) redirect("/partner-desk/apply");
  if (state.application.status === "approved" && state.shop) redirect("/partner-desk");

  const app = state.application;
  const labels: Record<string, string> = {
    pending: "Under review",
    needs_info: "More information needed",
    rejected: "Changes requested",
    suspended: "Suspended",
  };

  return (
    <div>
      <div className="mb-6">
        <p className="mb-2 text-[11px] font-semibold uppercase tracking-[0.14em] text-accent">Application</p>
        <h1 className="display text-[30px] leading-tight text-ink">{labels[app.status] ?? "Application status"}</h1>
        <p className="mt-2 text-[14px] text-muted">
          {app.status === "pending"
            ? "SheetLux is reviewing your shop. You will get a notification when a decision is made."
            : app.status === "rejected"
              ? "SheetLux needs changes before your shop can go live."
              : "Your shop is not active right now."}
        </p>
      </div>

      {submitted ? (
        <div className="mb-4"><Alert tone="success">Application submitted. SheetLux has been notified.</Alert></div>
      ) : null}

      {app.status === "rejected" && app.rejected_reason ? (
        <div className="mb-4"><Alert tone="danger"><span className="font-medium">Reason: </span>{app.rejected_reason}</Alert></div>
      ) : null}

      <Card className="overflow-hidden">
        <div className="border-b border-line px-5 py-4">
          <p className="text-[15px] font-semibold text-ink">{app.store_name}</p>
          <p className="text-[12.5px] text-muted">Applied {formatDate(String(app.created_at))}</p>
        </div>
        <dl className="grid gap-x-6 gap-y-3 px-5 py-4 text-[13px] sm:grid-cols-2">
          {[
            { label: "Owner", value: String(app.full_name ?? "—") },
            { label: "Phone", value: String(app.phone ?? "—") },
            { label: "City", value: String(app.city ?? "—") },
            { label: "PIN code", value: String(app.pincode ?? "—") },
            { label: "Address", value: String(app.address_line ?? "—") },
            {
              label: "Paper sizes",
              value: (app.paper_sizes as string[] | undefined)?.join(", ") || "—",
            },
          ].map((row) => (
            <div key={row.label} className="flex justify-between gap-4">
              <dt className="text-muted">{row.label}</dt>
              <dd className="text-right text-ink">{row.value}</dd>
            </div>
          ))}
        </dl>
      </Card>

      <div className="mt-5 flex flex-wrap gap-2">
        {app.status === "rejected" ? (
          <Link href="/partner-desk/apply" className={buttonClass("primary")}>Update and resubmit</Link>
        ) : null}
        <Link href="/dashboard" className={buttonClass("secondary")}>Go to my account</Link>
      </div>

      <p className="mt-4 text-[12px] text-muted">
        A pending shop cannot receive orders and does not appear in the marketplace.
      </p>
    </div>
  );
}
