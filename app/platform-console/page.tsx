import Link from "next/link";
import { requireAdmin } from "@/lib/auth";
import { createAdminClient } from "@/lib/supabase/admin";
import { Card, CardHeader, EmptyState, Stat } from "@/components/ui";
import { OrderStatusBadge, PaymentBadge } from "@/components/status-badge";
import { formatDate } from "@/lib/format";
import { inr } from "@/lib/types";
import { getPlatformSettings } from "@/lib/settings";

export const dynamic = "force-dynamic";

export default async function ConsoleOverview() {
  await requireAdmin();
  const admin = createAdminClient();
  const settings = await getPlatformSettings();

  const [
    { count: buyers },
    { data: applications },
    { data: shops },
    { data: orders },
  ] = await Promise.all([
    admin.from("profiles").select("id", { count: "exact", head: true }),
    admin.from("merchant_applications").select("id, status"),
    admin.from("shops").select("id, is_public, name, city"),
    admin
      .from("orders")
      .select("id, order_number, status, total_paise, commission_paise, payment_status, payment_method, created_at, shops (name), profiles (full_name)")
      .order("created_at", { ascending: false })
      .limit(400),
  ]);

  const rows = orders ?? [];
  const today = new Date().toDateString();
  const countByStatus = (list: { status: string }[], statuses: string[]) =>
    list.filter((x) => statuses.includes(x.status)).length;

  const revenue = rows
    .filter((o) => o.payment_status === "paid" && !["cancelled", "refunded"].includes(o.status))
    .reduce((s, o) => s + Number(o.total_paise), 0);
  const commission = rows
    .filter((o) => !["cancelled", "refunded", "rejected"].includes(o.status))
    .reduce((s, o) => s + Number(o.commission_paise), 0);
  const online = rows
    .filter((o) => o.payment_method === "online" && o.payment_status === "paid")
    .reduce((s, o) => s + Number(o.total_paise), 0);
  const cash = rows
    .filter((o) => o.payment_method === "cash_at_store" && o.payment_status === "paid")
    .reduce((s, o) => s + Number(o.total_paise), 0);

  const days = Array.from({ length: 14 }, (_, index) => {
    const date = new Date();
    date.setDate(date.getDate() - (13 - index));
    const key = date.toDateString();
    const dayOrders = rows.filter((o) => new Date(o.created_at).toDateString() === key);
    return {
      label: `${date.getDate()}/${date.getMonth() + 1}`,
      orders: dayOrders.length,
      revenue: dayOrders.reduce((s, o) => s + Number(o.total_paise), 0),
    };
  });
  const maxOrders = Math.max(1, ...days.map((d) => d.orders));
  const maxRevenue = Math.max(1, ...days.map((d) => d.revenue));

  return (
    <div>
      <div className="mb-5 flex flex-wrap items-end justify-between gap-3">
        <div>
          <p className="mb-1 text-[11px] uppercase tracking-[0.12em] text-muted">Platform console</p>
          <h1 className="display text-[28px] text-ink">Overview</h1>
        </div>
        <div className="flex gap-2 text-[11.5px]">
          <span className={`rounded-full px-2.5 py-1 ${settings.maintenance_mode ? "bg-[#f8e8e5] text-[#97281d]" : "bg-[#e7f2ec] text-[#1b5e46]"}`}>
            Maintenance {settings.maintenance_mode ? "ON" : "OFF"}
          </span>
          <span className={`rounded-full px-2.5 py-1 ${settings.online_payment_enabled ? "bg-[#e7f2ec] text-[#1b5e46]" : "bg-[#f1efe9] text-[#565b60]"}`}>
            Online pay {settings.online_payment_enabled ? "ON" : "OFF"}
          </span>
        </div>
      </div>

      <div className="mb-5 grid gap-3 sm:grid-cols-2 xl:grid-cols-4">
        <Stat label="Registered buyers" value={buyers ?? 0} />
        <Stat label="Merchant applications" value={applications?.length ?? 0} />
        <Stat label="Approved shops" value={shops?.filter((s) => s.is_public).length ?? 0} />
        <Stat label="Suspended shops" value={shops?.filter((s) => !s.is_public).length ?? 0} />
        <Stat label="Total orders" value={rows.length} />
        <Stat label="Orders today" value={rows.filter((o) => new Date(o.created_at).toDateString() === today).length} />
        <Stat label="Completed" value={countByStatus(rows, ["completed", "ready_for_collection", "collected"])} />
        <Stat label="Failed or cancelled" value={countByStatus(rows, ["failed", "cancelled", "rejected"])} />
        <Stat label="Paid transaction value" value={inr(revenue)} />
        <Stat label="Platform commission" value={inr(commission)} />
        <Stat label="Online payments" value={inr(online)} />
        <Stat label="Cash at store" value={inr(cash)} />
      </div>

      <div className="grid gap-5 lg:grid-cols-2">
        <Card>
          <CardHeader title="Orders, last 14 days" />
          <div className="px-5 py-5">
            <div className="flex h-[120px] items-end gap-1.5">
              {days.map((day) => (
                <div key={day.label} className="flex flex-1 flex-col items-center gap-1" title={`${day.orders} orders`}>
                  <div className="w-full rounded-t-[3px] bg-[#cddcd5]" style={{ height: `${Math.max(3, (day.orders / maxOrders) * 100)}%` }} />
                  <span className="text-[8.5px] text-muted">{day.label}</span>
                </div>
              ))}
            </div>
          </div>
        </Card>
        <Card>
          <CardHeader title="Paid value, last 14 days" />
          <div className="px-5 py-5">
            <div className="flex h-[120px] items-end gap-1.5">
              {days.map((day) => (
                <div key={day.label} className="flex flex-1 flex-col items-center gap-1" title={inr(day.revenue)}>
                  <div className="w-full rounded-t-[3px] bg-[#d8cfbd]" style={{ height: `${Math.max(3, (day.revenue / maxRevenue) * 100)}%` }} />
                  <span className="text-[8.5px] text-muted">{day.label}</span>
                </div>
              ))}
            </div>
          </div>
        </Card>
      </div>

      <Card className="mt-5">
        <CardHeader
          title="Latest orders"
          description="Every shop, every order"
          action={<Link href="/platform-console/orders" className="text-[12.5px] text-muted hover:text-ink">Open monitor</Link>}
        />
        {!rows.length ? (
          <EmptyState title="No orders yet" description="Orders from all approved shops appear here." />
        ) : (
          <div className="overflow-x-auto">
            <table className="data">
              <thead>
                <tr><th>Order</th><th>Shop</th><th>Buyer</th><th>Status</th><th>Payment</th><th>Total</th><th>Commission</th><th>Placed</th></tr>
              </thead>
              <tbody>
                {rows.slice(0, 10).map((order) => (
                  <tr key={order.id}>
                    <td className="font-medium text-ink">{order.order_number}</td>
                    <td className="text-muted">{(order.shops as { name?: string } | null)?.name ?? "—"}</td>
                    <td className="text-muted">{(order.profiles as { full_name?: string } | null)?.full_name ?? "—"}</td>
                    <td><OrderStatusBadge status={order.status} /></td>
                    <td><PaymentBadge status={order.payment_status} /></td>
                    <td className="whitespace-nowrap">{inr(order.total_paise)}</td>
                    <td className="whitespace-nowrap text-muted">{inr(order.commission_paise)}</td>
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
