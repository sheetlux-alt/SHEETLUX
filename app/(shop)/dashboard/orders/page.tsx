import Link from "next/link";
import { requireUser } from "@/lib/auth";
import { createClient } from "@/lib/supabase/server";
import { Card, EmptyState, buttonClass } from "@/components/ui";
import { OrderStatusBadge, PaymentBadge } from "@/components/status-badge";
import { formatDate } from "@/lib/format";
import { inr } from "@/lib/types";

export const dynamic = "force-dynamic";

const TABS = [
  { value: "", label: "All" },
  { value: "active", label: "Active" },
  { value: "completed", label: "Completed" },
  { value: "cancelled", label: "Cancelled" },
];

export default async function BuyerOrdersPage({
  searchParams,
}: {
  searchParams: Promise<{ status?: string }>;
}) {
  const { status = "" } = await searchParams;
  const user = await requireUser("/dashboard/orders");
  const supabase = await createClient();

  let query = supabase
    .from("orders")
    .select("id, order_number, status, total_paise, payment_status, payment_method, created_at, shops (name, city)")
    .eq("buyer_id", user.id)
    .order("created_at", { ascending: false })
    .limit(100);

  if (status === "active") {
    query = query.in("status", ["pending", "accepted", "queued", "processing", "printing", "completed", "ready_for_collection"]);
  } else if (status === "completed") {
    query = query.in("status", ["collected", "completed"]);
  } else if (status === "cancelled") {
    query = query.in("status", ["cancelled", "rejected", "refunded", "failed"]);
  }

  const { data: rows } = await query;

  return (
    <div>
      <div className="mb-6 flex flex-wrap items-end justify-between gap-3">
        <div>
          <p className="mb-1 text-[11px] uppercase tracking-[0.12em] text-muted">Buyer panel</p>
          <h1 className="display text-[28px] text-ink">My orders</h1>
        </div>
        <Link href="/stores" className={buttonClass("primary")}>New order</Link>
      </div>

      <div className="mb-4 flex gap-1">
        {TABS.map((tab) => (
          <Link
            key={tab.value}
            href={`/dashboard/orders${tab.value ? `?status=${tab.value}` : ""}`}
            className={
              (status || "") === tab.value
                ? "rounded-lg bg-[#e8efeb] px-3 py-1.5 text-[12.5px] font-medium text-accent"
                : "rounded-lg px-3 py-1.5 text-[12.5px] text-muted hover:bg-[#edeae2]"
            }
          >
            {tab.label}
          </Link>
        ))}
      </div>

      <Card>
        {!rows?.length ? (
          <EmptyState
            title="No orders in this view"
            description="When you place an order it appears here with live status."
            action={<Link href="/stores" className={buttonClass("secondary")}>Find a shop</Link>}
          />
        ) : (
          <div className="overflow-x-auto">
            <table className="data">
              <thead>
                <tr>
                  <th>Order</th><th>Shop</th><th>Status</th><th>Payment</th><th>Total</th><th>Placed</th>
                </tr>
              </thead>
              <tbody>
                {rows.map((order) => (
                  <tr key={order.id}>
                    <td>
                      <Link href={`/dashboard/orders/${order.id}`} className="font-medium text-ink hover:underline">
                        {order.order_number}
                      </Link>
                    </td>
                    <td className="text-muted">{(order.shops as { name?: string } | null)?.name ?? "—"}</td>
                    <td><OrderStatusBadge status={order.status} /></td>
                    <td>
                      <div className="flex items-center gap-1.5">
                        <PaymentBadge status={order.payment_status} />
                        <span className="text-[11px] text-muted">
                          {order.payment_method === "online" ? "online" : "at shop"}
                        </span>
                      </div>
                    </td>
                    <td className="whitespace-nowrap">{inr(order.total_paise)}</td>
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
