import Link from "next/link";
import { notFound } from "next/navigation";
import { requireAdmin } from "@/lib/auth";
import { createAdminClient } from "@/lib/supabase/admin";
import { Card, CardHeader } from "@/components/ui";
import { OrderStatusBadge, PaymentBadge } from "@/components/status-badge";
import { AdminOrderActions } from "@/components/admin-order-actions";
import { formatDate } from "@/lib/format";
import { inr, ORDER_STATUS_LABEL, type OrderStatus } from "@/lib/types";

export const dynamic = "force-dynamic";

export default async function AdminOrderDetail({ params }: { params: Promise<{ id: string }> }) {
  const { id } = await params;
  await requireAdmin();
  const admin = createAdminClient();

  const { data: order } = await admin
    .from("orders")
    .select("*, shops (name, city, contact_phone, contact_email), profiles (full_name, phone)")
    .eq("id", id)
    .maybeSingle();
  if (!order) notFound();

  const [{ data: items }, { data: history }, { data: payments }, { data: ledger }] = await Promise.all([
    admin.from("order_items").select("*").eq("order_id", id),
    admin.from("order_status_history").select("*").eq("order_id", id).order("created_at"),
    admin.from("payments").select("*").eq("order_id", id).order("created_at", { ascending: false }),
    admin.from("commission_ledger").select("*").eq("order_id", id).maybeSingle(),
  ]);

  return (
    <div>
      <Link href="/platform-console/orders" className="text-[12.5px] text-muted hover:text-ink">← Order monitor</Link>
      <div className="mb-5 mt-1 flex flex-wrap items-center gap-3">
        <h1 className="display text-[26px] text-ink">{order.order_number}</h1>
        <OrderStatusBadge status={order.status as OrderStatus} />
        <PaymentBadge status={order.payment_status} />
      </div>

      <div className="grid gap-5 lg:grid-cols-[1.5fr_1fr]">
        <div className="space-y-5">
          <Card>
            <CardHeader title="Documents and settings" />
            <div className="divide-y divide-line">
              {(items ?? []).map((item) => (
                <div key={item.id} className="px-5 py-3">
                  <div className="flex justify-between"><p className="text-[13px] font-medium text-ink">{item.file_name}</p><p className="text-[13px]">{inr(item.amount_paise)}</p></div>
                  <p className="text-[11.5px] text-muted">
                    {item.selected_pages ?? item.page_count}/{item.page_count} pages · {item.copies} copies · {item.paper_size} ·{" "}
                    {item.colour === "bw" ? "B&W" : "colour"} · {item.sides} · {item.page_layout}/sheet · {item.sheets} sheets
                  </p>
                </div>
              ))}
            </div>
          </Card>

          <Card>
            <CardHeader title="Financials" />
            <div className="space-y-1.5 px-5 py-4 text-[13px]">
              <div className="flex justify-between"><span className="text-muted">Printing</span><span>{inr(order.subtotal_paise)}</span></div>
              <div className="flex justify-between"><span className="text-muted">Services</span><span>{inr(order.services_paise)}</span></div>
              <div className="flex justify-between"><span className="text-muted">Total</span><span>{inr(order.total_paise)}</span></div>
              <div className="flex justify-between"><span className="text-muted">Commission</span><span>{inr(order.commission_paise)}</span></div>
              <div className="flex justify-between"><span className="text-muted">Merchant</span><span>{inr(order.merchant_paise)}</span></div>
              <div className="flex justify-between"><span className="text-muted">Ledger</span><span>{ledger?.status ?? "—"}</span></div>
              <details className="pt-2">
                <summary className="cursor-pointer text-[11.5px] text-muted">Commission snapshot</summary>
                <pre className="mt-2 overflow-x-auto rounded-lg bg-[#f4f2ec] p-3 text-[10.5px] text-muted">{JSON.stringify(order.commission_rule, null, 2)}</pre>
              </details>
            </div>
          </Card>

          <Card>
            <CardHeader title="Payments" />
            {!payments?.length ? (
              <p className="px-5 py-4 text-[13px] text-muted">No payment records. Cash at store is confirmed by the shop.</p>
            ) : (
              <ul className="divide-y divide-line">
                {payments.map((payment) => (
                  <li key={payment.id} className="px-5 py-3 text-[12.5px]">
                    <div className="flex justify-between"><span className="font-mono text-[11px]">{payment.provider_order_id}</span><PaymentBadge status={payment.status} /></div>
                    <p className="text-[11px] text-muted">{inr(payment.amount_paise)} · {payment.method ?? "—"} · {formatDate(payment.created_at)}</p>
                    {payment.failure_reason ? <p className="text-[11px] text-danger">{payment.failure_reason}</p> : null}
                  </li>
                ))}
              </ul>
            )}
          </Card>

          <Card>
            <CardHeader title="History" />
            <ol className="px-5 py-4">
              {(history ?? []).map((event, index, list) => (
                <li key={event.id} className="relative flex gap-3 pb-3 last:pb-0">
                  {index < list.length - 1 ? <span className="absolute left-[5px] top-3 h-full w-px bg-line" /> : null}
                  <span className="relative mt-1.5 h-[11px] w-[11px] rounded-full border-2 border-accent bg-surface" />
                  <div>
                    <p className="text-[13px] font-medium text-ink">{ORDER_STATUS_LABEL[event.to_status as OrderStatus] ?? event.to_status}</p>
                    <p className="text-[11.5px] text-muted">{formatDate(event.created_at)}</p>
                  </div>
                </li>
              ))}
            </ol>
          </Card>
        </div>

        <div className="space-y-5">
          <Card>
            <CardHeader title="Admin actions" description="Every action is logged" />
            <div className="px-5 py-4">
              <AdminOrderActions orderId={order.id} status={order.status} paymentStatus={order.payment_status} />
            </div>
          </Card>
          <Card>
            <CardHeader title="Parties" />
            <div className="space-y-2 px-5 py-4 text-[13px]">
              <p className="font-medium text-ink">{order.shops?.name}</p>
              <p className="text-muted">{order.shops?.city} · {order.shops?.contact_phone ?? "no phone"}</p>
              <p className="mt-3 font-medium text-ink">{order.profiles?.full_name ?? "Buyer"}</p>
              <p className="text-muted">{order.profiles?.phone ?? "no phone"}</p>
              <p className="text-[11px] text-muted">Buyer id {order.buyer_id}</p>
            </div>
          </Card>
          {order.notes ? (
            <Card>
              <CardHeader title="Notes" />
              <p className="px-5 py-4 text-[13px] text-muted">{order.notes}</p>
            </Card>
          ) : null}
        </div>
      </div>
    </div>
  );
}
