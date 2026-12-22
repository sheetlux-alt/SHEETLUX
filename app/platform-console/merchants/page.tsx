import Link from "next/link";
import { requireAdmin } from "@/lib/auth";
import { createAdminClient } from "@/lib/supabase/admin";
import { Badge, Card, CardHeader, EmptyState } from "@/components/ui";
import { formatDate } from "@/lib/format";
import { MerchantActions } from "@/components/merchant-actions";
import { inr } from "@/lib/types";

export const dynamic = "force-dynamic";

const TABS = [
  { value: "pending", label: "Pending" },
  { value: "approved", label: "Approved" },
  { value: "rejected", label: "Rejected" },
  { value: "suspended", label: "Suspended" },
  { value: "", label: "All" },
];

const TONE: Record<string, "warning" | "success" | "danger" | "neutral"> = {
  pending: "warning",
  needs_info: "warning",
  approved: "success",
  rejected: "danger",
  suspended: "neutral",
};

export default async function MerchantsPage({
  searchParams,
}: {
  searchParams: Promise<{ status?: string }>;
}) {
  await requireAdmin();
  const { status = "pending" } = await searchParams;
  const admin = createAdminClient();

  let query = admin
    .from("merchant_applications")
    .select("id, user_id, status, full_name, email, phone, store_name, store_description, city, area, pincode, address_line, services, paper_sizes, created_at, rejected_reason, reviewed_at")
    .order("created_at", { ascending: false })
    .limit(100);
  if (status) query = query.eq("status", status);

  const [{ data: applications }, { data: shops }, { data: orderStats }] = await Promise.all([
    query,
    admin.from("shops").select("id, application_id, owner_id, name, slug, city, is_public, commission_override_percent"),
    admin.from("orders").select("shop_id, total_paise, commission_paise, status").limit(1000),
  ]);

  const shopByApp = new Map((shops ?? []).map((s) => [s.application_id, s]));
  const statsByShop = new Map<string, { orders: number; revenue: number; commission: number }>();
  for (const order of orderStats ?? []) {
    if (!order.shop_id) continue;
    const cur = statsByShop.get(order.shop_id) ?? { orders: 0, revenue: 0, commission: 0 };
    cur.orders += 1;
    if (!["cancelled", "rejected", "refunded"].includes(order.status)) {
      cur.revenue += Number(order.total_paise);
      cur.commission += Number(order.commission_paise);
    }
    statsByShop.set(order.shop_id, cur);
  }

  return (
    <div>
      <div className="mb-5">
        <p className="mb-1 text-[11px] uppercase tracking-[0.12em] text-muted">Platform console</p>
        <h1 className="display text-[28px] text-ink">Merchants</h1>
        <p className="text-[13px] text-muted">Approve a shop once. Approval creates the shop and its owner access.</p>
      </div>

      <div className="mb-4 flex gap-1 overflow-x-auto">
        {TABS.map((tab) => (
          <Link
            key={tab.value}
            href={`/platform-console/merchants${tab.value ? `?status=${tab.value}` : ""}`}
            className={
              status === tab.value
                ? "whitespace-nowrap rounded-lg bg-[#e8efeb] px-3 py-1.5 text-[12.5px] font-medium text-accent"
                : "whitespace-nowrap rounded-lg px-3 py-1.5 text-[12.5px] text-muted hover:bg-[#edeae2]"
            }
          >
            {tab.label}
          </Link>
        ))}
      </div>

      {!applications?.length ? (
        <Card><EmptyState title="No applications in this view" /></Card>
      ) : (
        <div className="space-y-4">
          {applications.map((app) => {
            const shop = shopByApp.get(app.id);
            const stats = shop ? statsByShop.get(shop.id) : undefined;
            return (
              <Card key={app.id}>
                <div className="flex flex-wrap items-start justify-between gap-3 border-b border-line px-5 py-4">
                  <div>
                    <div className="flex flex-wrap items-center gap-2">
                      <h2 className="text-[15px] font-semibold text-ink">{app.store_name}</h2>
                      <Badge tone={TONE[app.status] ?? "neutral"}>{app.status.replace(/_/g, " ")}</Badge>
                      {shop?.is_public ? <Badge tone="success">listed</Badge> : null}
                    </div>
                    <p className="mt-0.5 text-[12.5px] text-muted">
                      {app.full_name} · {app.phone} · {app.email}
                    </p>
                    <p className="text-[12.5px] text-muted">
                      {app.address_line}, {app.area ? `${app.area}, ` : ""}{app.city} {app.pincode}
                    </p>
                    <p className="mt-1 text-[11.5px] text-muted">
                      Services: {(app.services as string[] | null)?.join(", ") || "—"} · Paper:{" "}
                      {(app.paper_sizes as string[] | null)?.join(", ") || "—"} · Applied {formatDate(app.created_at)}
                    </p>
                    {stats ? (
                      <p className="mt-1 text-[11.5px] text-muted">
                        {stats.orders} orders · {inr(stats.revenue)} gross · {inr(stats.commission)} commission
                      </p>
                    ) : null}
                    {app.rejected_reason ? (
                      <p className="mt-1 text-[11.5px] text-danger">Reason: {app.rejected_reason}</p>
                    ) : null}
                  </div>
                  <MerchantActions
                    applicationId={app.id}
                    status={app.status}
                    shopId={shop?.id ?? null}
                    shopPublic={Boolean(shop?.is_public)}
                  />
                </div>
                <details className="px-5 py-3">
                  <summary className="cursor-pointer text-[12px] text-muted">Full application</summary>
                  <dl className="mt-3 grid gap-x-8 gap-y-2 text-[12.5px] sm:grid-cols-2">
                    {[
                      ["Description", app.store_description],
                      ["Owner user id", app.user_id],
                      ["Reviewed", app.reviewed_at ? formatDate(app.reviewed_at) : "Not yet"],
                      ["Shop id", shop?.id ?? "Not created"],
                      ["Slug", shop ? `/stores/${(shop as { slug?: string }).slug ?? ""}` : "—"],
                    ].map(([label, value]) => (
                      <div key={String(label)} className="flex justify-between gap-4">
                        <dt className="text-muted">{label}</dt>
                        <dd className="max-w-[280px] truncate text-right text-ink">{String(value ?? "—")}</dd>
                      </div>
                    ))}
                  </dl>
                </details>
              </Card>
            );
          })}
        </div>
      )}
    </div>
  );
}
