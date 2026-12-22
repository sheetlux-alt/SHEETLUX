import Link from "next/link";
import { requireShop } from "@/lib/merchant";
import { createClient } from "@/lib/supabase/server";
import { Card, EmptyState } from "@/components/ui";
import { OrderStatusBadge, PaymentBadge } from "@/components/status-badge";
import { formatDate } from "@/lib/format";
import { inr } from "@/lib/types";

export const dynamic = "force-dynamic";

const FILTERS = [
  { value: "", label: "All" },
  { value: "pending", label: "Pending" },
  { value: "active", label: "In progress" },
  { value: "completed", label: "Completed" },
  { value: "cancelled", label: "Closed" },
];

export default async function PartnerOrders({
  searchParams,
}: {
  searchParams: Promise<{ status?: string }>;
}) {
  const { status = "" } = await searchParams;
  const { shopId } = await requireShop();
  const supabase = await createClient();

  let query = supabase
    .from("orders")
    .select("id, order_number, status, total_paise, merchant_paise, payment_status, payment_method, created_at, profiles (full_name)")
    .eq("shop_id", shopId)
    .order("created_at", { ascending: false })
    .limit(100);

  if (status === "pending") query = query.eq("status", "pending");
  if (status === "active") query = query.in("status", ["accepted", "queued", "processing", "printing"]);
  if (status === "completed") query = query.in("status", ["completed", "ready_for_collection", "collected"]);
  if (status === "cancelled") query = query.in("status", ["cancelled", "rejected", "failed", "refunded"]);

  const { data: rows } = await query;

  return (
    <div>
      <div className="mb-5">
        <p className="mb-1 text-[11px] uppercase tracking-[0.12em] text-muted">Partner desk</p>
        <h1 className="display text-[28px] text-ink">Orders</h1>
      </div>

      <div className="mb-4 flex gap-1 overflow-x-auto">
        {FILTERS.map((filter) => (
          <Link
            key={filter.value}
            href={`/partner-desk/orders${filter.value ? `?status=${filter.value}` : ""}`}
            className={
              (status || "") === filter.value
                ? "whitespace-nowrap rounded-lg bg-[#e8efeb] px-3 py-1.5 text-[12.5px] font-medium text-accent"
                : "whitespace-nowrap rounded-lg px-3 py-1.5 text-[12.5px] text-muted hover:bg-[#edeae2]"
            }
          >
            {filter.label}
          </Link>
        ))}
      </div>

      <Card>
        {!rows?.length ? (
          <EmptyState title="No orders in this view" description="New orders arrive here in real time." />
        ) : (
          <div className="overflow-x-auto">
            <table className="data">
              <thead>
                <tr><th>Order</th><th>Buyer</th><th>Status</th><th>Payment</th><th>Total</th><th>Net</th><th>Placed</th></tr>
              </thead>
              <tbody>
                {rows.map((order) => (
                  <tr key={order.id}>
                    <td>
                      <Link href={`/partner-desk/orders/${order.id}`} className="font-medium text-ink hover:underline">
                        {order.order_number}
                      </Link>
                    </td>
                    <td className="text-muted">{(order.profiles as { full_name?: string } | null)?.full_name ?? "Buyer"}</td>
                    <td><OrderStatusBadge status={order.status} /></td>
                    <td><PaymentBadge status={order.payment_status} /></td>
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
