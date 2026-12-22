"use client";

import { useEffect, useMemo, useState } from "react";
import Link from "next/link";
import { getBrowserClient } from "@/lib/supabase/client";
import { Card } from "@/components/ui";
import { OrderStatusBadge, PaymentBadge } from "@/components/status-badge";
import { formatDate } from "@/lib/format";
import { inr, type OrderStatus } from "@/lib/types";

type LiveOrder = {
  id: string;
  order_number: string;
  status: string;
  total_paise: number;
  commission_paise: number;
  merchant_paise: number;
  payment_method: string;
  payment_status: string;
  created_at: string;
  shop_id: string;
  buyer_id: string;
  shops: { name: string; city: string } | null;
  profiles: { full_name: string | null } | null;
};

const STATUSES = [
  "", "pending", "accepted", "queued", "processing", "printing", "completed",
  "ready_for_collection", "collected", "rejected", "cancelled", "failed", "refund_pending", "refunded",
];

export function AdminOrdersLive({
  initialOrders,
  shops,
}: {
  initialOrders: LiveOrder[];
  shops: Array<{ id: string; name: string }>;
}) {
  const [orders, setOrders] = useState<LiveOrder[]>(initialOrders);
  const [fresh, setFresh] = useState<string[]>([]);
  const [search, setSearch] = useState("");
  const [status, setStatus] = useState("");
  const [payment, setPayment] = useState("");
  const [shopId, setShopId] = useState("");
  const [connected, setConnected] = useState(false);

  useEffect(() => {
    const supabase = getBrowserClient();
    const channel = supabase
      .channel("admin-orders")
      .on(
        "postgres_changes",
        { event: "*", schema: "public", table: "orders" },
        async (payload: { eventType: string; new: Record<string, unknown> }) => {
          const row = payload.new as { id?: string } | null;
          if (!row?.id) return;
          const { data } = await supabase
            .from("orders")
            .select("id, order_number, status, total_paise, commission_paise, merchant_paise, payment_method, payment_status, created_at, shop_id, buyer_id, shops (name, city), profiles (full_name)")
            .eq("id", row.id)
            .maybeSingle();
          if (!data) return;
          setOrders((prev) => {
            const rest = prev.filter((o) => o.id !== data.id);
            return [data as unknown as LiveOrder, ...rest].slice(0, 120);
          });
          if (payload.eventType === "INSERT") {
            setFresh((prev) => [data.id, ...prev].slice(0, 5));
          }
        },
      )
      .subscribe((state: string) => setConnected(state === "SUBSCRIBED"));

    return () => {
      void supabase.removeChannel(channel);
    };
  }, []);

  const filtered = useMemo(() => {
    const term = search.trim().toLowerCase();
    return orders.filter((order) => {
      if (status && order.status !== status) return false;
      if (payment && order.payment_status !== payment) return false;
      if (shopId && order.shop_id !== shopId) return false;
      if (!term) return true;
      return (
        order.order_number.toLowerCase().includes(term) ||
        (order.shops?.name ?? "").toLowerCase().includes(term) ||
        (order.profiles?.full_name ?? "").toLowerCase().includes(term)
      );
    });
  }, [orders, search, status, payment, shopId]);

  return (
    <div>
      <div className="mb-3 flex flex-wrap items-center gap-2">
        <input
          value={search}
          onChange={(e) => setSearch(e.target.value)}
          placeholder="Order, shop or buyer"
          className="field max-w-[240px]"
          aria-label="Search orders"
        />
        <select value={status} onChange={(e) => setStatus(e.target.value)} className="field max-w-[160px]" aria-label="Order status">
          {STATUSES.map((s) => <option key={s} value={s}>{s ? s.replace(/_/g, " ") : "Any status"}</option>)}
        </select>
        <select value={payment} onChange={(e) => setPayment(e.target.value)} className="field max-w-[150px]" aria-label="Payment status">
          <option value="">Any payment</option>
          <option value="pending">pending</option>
          <option value="paid">paid</option>
          <option value="failed">failed</option>
          <option value="refunded">refunded</option>
        </select>
        <select value={shopId} onChange={(e) => setShopId(e.target.value)} className="field max-w-[200px]" aria-label="Shop">
          <option value="">All shops</option>
          {shops.map((shop) => <option key={shop.id} value={shop.id}>{shop.name}</option>)}
        </select>
        <span className="ml-auto flex items-center gap-1.5 text-[11.5px] text-muted">
          <span className={`h-1.5 w-1.5 rounded-full ${connected ? "bg-[#1b5e46]" : "bg-[#c9c4b7]"}`} />
          {connected ? "Live" : "Connecting"}
        </span>
      </div>

      {fresh.length ? (
        <div className="mb-3 rounded-lg border border-[#c8e2d4] bg-[#f3faf6] px-3.5 py-2 text-[12.5px] text-[#1b5e46]">
          {fresh.length} new {fresh.length === 1 ? "order" : "orders"} received just now.
        </div>
      ) : null}

      <Card>
        <div className="overflow-x-auto">
          <table className="data">
            <thead>
              <tr>
                <th>Order</th><th>Shop</th><th>Buyer</th><th>Status</th><th>Payment</th>
                <th>Total</th><th>Commission</th><th>Merchant</th><th>Time</th>
              </tr>
            </thead>
            <tbody>
              {filtered.map((order) => (
                <tr key={order.id} className={fresh.includes(order.id) ? "bg-[#f7fbf8]" : undefined}>
                  <td>
                    <Link href={`/platform-console/orders/${order.id}`} className="font-medium text-ink hover:underline">
                      {order.order_number}
                    </Link>
                  </td>
                  <td className="text-muted">{order.shops?.name ?? "—"}<br /><span className="text-[10.5px]">{order.shops?.city ?? ""}</span></td>
                  <td className="text-muted">{order.profiles?.full_name ?? "—"}</td>
                  <td><OrderStatusBadge status={order.status as OrderStatus} /></td>
                  <td>
                    <PaymentBadge status={order.payment_status} />
                    <span className="ml-1 text-[10.5px] text-muted">{order.payment_method === "online" ? "online" : "cash"}</span>
                  </td>
                  <td className="whitespace-nowrap">{inr(order.total_paise)}</td>
                  <td className="whitespace-nowrap text-muted">{inr(order.commission_paise)}</td>
                  <td className="whitespace-nowrap text-muted">{inr(order.merchant_paise)}</td>
                  <td className="whitespace-nowrap text-muted">{formatDate(order.created_at)}</td>
                </tr>
              ))}
              {!filtered.length ? (
                <tr><td colSpan={9} className="py-10 text-center text-[13px] text-muted">No orders match these filters.</td></tr>
              ) : null}
            </tbody>
          </table>
        </div>
      </Card>
    </div>
  );
}
