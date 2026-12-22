import Link from "next/link";
import { requireUser } from "@/lib/auth";
import { createClient } from "@/lib/supabase/server";
import { Card, CardHeader, EmptyState, Stat, buttonClass } from "@/components/ui";
import { OrderStatusBadge } from "@/components/status-badge";
import { formatDate } from "@/lib/format";
import { inr, type OrderRow } from "@/lib/types";

export const dynamic = "force-dynamic";

export default async function DashboardPage() {
  const user = await requireUser("/dashboard");
  const supabase = await createClient();

  const { data: orders } = await supabase
    .from("orders")
    .select("id, order_number, status, total_paise, payment_status, created_at, shops (name, city)")
    .eq("buyer_id", user.id)
    .order("created_at", { ascending: false })
    .limit(100);

  const rows = (orders ?? []) as unknown as Array<Pick<OrderRow, "id" | "order_number" | "status" | "total_paise" | "payment_status" | "created_at"> & { shops: { name: string; city: string } | null }>;

  const active = rows.filter((o) => !["collected", "cancelled", "rejected", "refunded", "failed"].includes(o.status));
  const completed = rows.filter((o) => ["collected", "completed"].includes(o.status));
  const spent = rows
    .filter((o) => o.payment_status === "paid" && !["cancelled", "refunded"].includes(o.status))
    .reduce((sum, o) => sum + Number(o.total_paise), 0);

  return (
    <div>
      <div className="mb-6 flex flex-wrap items-end justify-between gap-3">
        <div>
          <p className="mb-1 text-[11px] uppercase tracking-[0.12em] text-muted">Buyer panel</p>
          <h1 className="display text-[28px] text-ink">Overview</h1>
        </div>
        <Link href="/stores" className={buttonClass("primary")}>Start a new order</Link>
      </div>

      <div className="mb-5 grid gap-3 sm:grid-cols-2 lg:grid-cols-4">
        <Stat label="Total orders" value={rows.length} />
        <Stat label="Active" value={active.length} hint="Not finished or cancelled" />
        <Stat label="Completed" value={completed.length} />
        <Stat label="Total paid" value={inr(spent)} hint="Successful payments only" />
      </div>

      <Card>
        <CardHeader
          title="Recent orders"
          description="Live status from the shop"
          action={<Link href="/dashboard/orders" className="text-[12.5px] text-muted hover:text-ink">View all</Link>}
        />
        {rows.length === 0 ? (
          <EmptyState
            title="No orders yet"
            description="Find a shop near you, upload a document and your orders will appear here."
            action={<Link href="/stores" className={buttonClass("secondary")}>Explore print shops</Link>}
          />
        ) : (
          <div className="overflow-x-auto">
            <table className="data">
              <thead>
                <tr>
                  <th>Order</th><th>Shop</th><th>Status</th><th>Total</th><th>Placed</th>
                </tr>
              </thead>
              <tbody>
                {rows.slice(0, 8).map((order) => (
                  <tr key={order.id}>
                    <td>
                      <Link href={`/dashboard/orders/${order.id}`} className="font-medium text-ink hover:underline">
                        {order.order_number}
                      </Link>
                    </td>
                    <td className="text-muted">{order.shops?.name ?? "—"}</td>
                    <td><OrderStatusBadge status={order.status} /></td>
                    <td>{inr(order.total_paise)}</td>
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
