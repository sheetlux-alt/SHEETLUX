import Link from "next/link";
import { redirect } from "next/navigation";
import { getMerchantState } from "@/lib/auth";
import { createClient } from "@/lib/supabase/server";
import { Card, CardHeader, EmptyState, Stat, buttonClass } from "@/components/ui";
import { OrderStatusBadge } from "@/components/status-badge";
import { formatDate } from "@/lib/format";
import { inr } from "@/lib/types";

export const dynamic = "force-dynamic";

export default async function PartnerOverview() {
  const state = await getMerchantState();
  if (!state.shop) redirect("/partner-desk/apply");
  if (state.application?.status !== "approved") redirect("/partner-desk/status");

  const shopId = state.shop.id;
  const supabase = await createClient();

  const [{ data: orders }, { data: devices }] = await Promise.all([
    supabase
      .from("orders")
      .select("id, order_number, status, total_paise, commission_paise, merchant_paise, payment_status, created_at, profiles (full_name)")
      .eq("shop_id", shopId)
      .order("created_at", { ascending: false })
      .limit(200),
    supabase
      .from("print_devices")
      .select("id, name, status, last_seen_at")
      .eq("shop_id", shopId)
      .order("paired_at", { ascending: false }),
  ]);

  const rows = orders ?? [];
  const today = new Date().toDateString();
  const todayOrders = rows.filter((o) => new Date(o.created_at).toDateString() === today);
  const pending = rows.filter((o) => o.status === "pending");
  const printing = rows.filter((o) => ["queued", "processing", "printing"].includes(o.status));
  const completed = rows.filter((o) => ["completed", "collected", "ready_for_collection"].includes(o.status));
  const revenue = rows
    .filter((o) => o.payment_status !== "failed" && !["cancelled", "rejected", "refunded"].includes(o.status))
    .reduce((sum, o) => sum + Number(o.total_paise), 0);
  const commission = rows
    .filter((o) => !["cancelled", "rejected", "refunded"].includes(o.status))
    .reduce((sum, o) => sum + Number(o.commission_paise), 0);

  // Last 14 days, real data only.
  const days = Array.from({ length: 14 }, (_, index) => {
    const date = new Date();
    date.setDate(date.getDate() - (13 - index));
    const key = date.toDateString();
    return {
      label: `${date.getDate()}/${date.getMonth() + 1}`,
      value: rows.filter((o) => new Date(o.created_at).toDateString() === key).length,
    };
  });
  const max = Math.max(1, ...days.map((d) => d.value));

  const onlineDevices = (devices ?? []).filter((d) => d.status === "online").length;

  return (
    <div>
      <div className="mb-6 flex flex-wrap items-end justify-between gap-3">
        <div>
          <p className="mb-1 text-[11px] uppercase tracking-[0.12em] text-muted">Partner desk</p>
          <h1 className="display text-[28px] text-ink">Overview</h1>
        </div>
        <Link href="/partner-desk/orders" className={buttonClass("secondary")}>Open order desk</Link>
      </div>

      <div className="mb-5 grid gap-3 sm:grid-cols-2 xl:grid-cols-4">
        <Stat label="Total orders" value={rows.length} />
        <Stat label="Today" value={todayOrders.length} />
        <Stat label="Pending review" value={pending.length} />
        <Stat label="In print" value={printing.length} />
        <Stat label="Completed" value={completed.length} />
        <Stat label="Gross revenue" value={inr(revenue)} />
        <Stat label="Platform commission" value={inr(commission)} hint="Accrued on your orders" />
        <Stat label="Net earnings" value={inr(revenue - commission)} />
      </div>

      <div className="grid gap-5 lg:grid-cols-[1.5fr_1fr]">
        <Card>
          <CardHeader title="Orders, last 14 days" description="Placed at your shop" />
          <div className="px-5 py-5">
            <div className="flex h-[130px] items-end gap-1.5">
              {days.map((day) => (
                <div key={day.label} className="group flex flex-1 flex-col items-center gap-1">
                  <div
                    className="w-full rounded-t-[3px] bg-[#cddcd5] transition group-hover:bg-accent"
                    style={{ height: `${Math.max(3, (day.value / max) * 100)}%` }}
                    title={`${day.value} orders on ${day.label}`}
                  />
                  <span className="text-[8.5px] text-muted">{day.label}</span>
                </div>
              ))}
            </div>
          </div>
        </Card>

        <Card>
          <CardHeader
            title="Printer devices"
            description={`${onlineDevices} online of ${devices?.length ?? 0}`}
            action={<Link href="/partner-desk/devices" className="text-[12.5px] text-muted hover:text-ink">Manage</Link>}
          />
          {!devices?.length ? (
            <div className="px-5 py-5">
              <p className="text-[13px] text-muted">No device is paired yet.</p>
              <Link href="/partner-desk/devices" className={`${buttonClass("secondary")} mt-3`}>Pair the printing agent</Link>
            </div>
          ) : (
            <ul className="divide-y divide-line">
              {devices.slice(0, 4).map((device) => (
                <li key={device.id} className="flex items-center justify-between px-5 py-3">
                  <div>
                    <p className="text-[13px] font-medium text-ink">{device.name}</p>
                    <p className="text-[11px] text-muted">
                      {device.last_seen_at ? `Seen ${formatDate(device.last_seen_at)}` : "Never connected"}
                    </p>
                  </div>
                  <span className={`h-2 w-2 rounded-full ${device.status === "online" ? "bg-[#1b5e46]" : "bg-[#c3bfb4]"}`} />
                </li>
              ))}
            </ul>
          )}
        </Card>
      </div>

      <Card className="mt-5">
        <CardHeader
          title="Recent orders"
          action={<Link href="/partner-desk/orders" className="text-[12.5px] text-muted hover:text-ink">View all</Link>}
        />
        {!rows.length ? (
          <EmptyState
            title="No orders yet"
            description="When a buyer places an order at your shop, it appears here in real time."
          />
        ) : (
          <div className="overflow-x-auto">
            <table className="data">
              <thead>
                <tr><th>Order</th><th>Buyer</th><th>Status</th><th>Total</th><th>Net</th><th>Placed</th></tr>
              </thead>
              <tbody>
                {rows.slice(0, 8).map((order) => (
                  <tr key={order.id}>
                    <td>
                      <Link href={`/partner-desk/orders/${order.id}`} className="font-medium text-ink hover:underline">
                        {order.order_number}
                      </Link>
                    </td>
                    <td className="text-muted">{(order.profiles as { full_name?: string } | null)?.full_name ?? "Buyer"}</td>
                    <td><OrderStatusBadge status={order.status} /></td>
                    <td className="whitespace-nowrap">{inr(order.total_paise)}</td>
                    <td className="whitespace-nowrap text-muted">{inr(order.merchant_paise)}</td>
                    <td className="whitespace-nowrap text-muted">{formatDate(order.created_at)}</td>
                  </tr>
                ))}
              </tbody>
            </table>
          </div>
        )}
      </Card>
    </div>
  );
}
