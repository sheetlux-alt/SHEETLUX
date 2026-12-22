import Link from "next/link";
import { requireUser } from "@/lib/auth";
import { createClient } from "@/lib/supabase/server";
import { Card, CardHeader, EmptyState, Stat } from "@/components/ui";
import { PaymentBadge } from "@/components/status-badge";
import { formatDate } from "@/lib/format";
import { inr } from "@/lib/types";

export const dynamic = "force-dynamic";

export default async function BuyerPaymentsPage() {
  const user = await requireUser("/dashboard/payments");
  const supabase = await createClient();

  const { data: payments } = await supabase
    .from("payments")
    .select("id, amount_paise, status, provider, method, provider_payment_id, created_at, orders (order_number, id)")
    .order("created_at", { ascending: false })
    .limit(100);

  const { data: orders } = await supabase
    .from("orders")
    .select("total_paise, payment_status, payment_method")
    .eq("buyer_id", user.id);

  const paid = (orders ?? []).filter((o) => o.payment_status === "paid");
  const spent = paid.reduce((sum, o) => sum + Number(o.total_paise), 0);
  const online = paid.filter((o) => o.payment_method === "online").reduce((s, o) => s + Number(o.total_paise), 0);
  const cash = paid.filter((o) => o.payment_method === "cash_at_store").reduce((s, o) => s + Number(o.total_paise), 0);

  return (
    <div>
      <div className="mb-5">
        <p className="mb-1 text-[11px] uppercase tracking-[0.12em] text-muted">Buyer panel</p>
        <h1 className="display text-[28px] text-ink">Payment history</h1>
      </div>

      <div className="mb-5 grid gap-3 sm:grid-cols-3">
        <Stat label="Total paid" value={inr(spent)} />
        <Stat label="Online" value={inr(online)} />
        <Stat label="At shop" value={inr(cash)} />
      </div>

      <Card>
        <CardHeader title="Online transactions" description="Cash payments are recorded on the order" />
        {!payments?.length ? (
          <EmptyState title="No online payments yet" description="Cashfree receipts appear here after a payment is verified." />
        ) : (
          <div className="overflow-x-auto">
            <table className="data">
              <thead>
                <tr><th>Order</th><th>Amount</th><th>Status</th><th>Method</th><th>Reference</th><th>Date</th></tr>
              </thead>
              <tbody>
                {payments.map((payment) => {
                  const order = payment.orders as { order_number?: string; id?: string } | null;
                  return (
                    <tr key={payment.id}>
                      <td>
                        {order?.id ? (
                          <Link href={`/dashboard/orders/${order.id}`} className="font-medium text-ink hover:underline">
                            {order.order_number}
                          </Link>
                        ) : "—"}
                      </td>
                      <td>{inr(payment.amount_paise)}</td>
                      <td><PaymentBadge status={payment.status} /></td>
                      <td className="text-muted">{payment.method ?? payment.provider}</td>
                      <td className="font-mono text-[10.5px] text-muted">{payment.provider_payment_id ?? "—"}</td>
                      <td className="whitespace-nowrap text-muted">{formatDate(payment.created_at)}</td>
                    </tr>
                  );
                })}
              </tbody>
            </table>
          </div>
        )}
      </Card>
    </div>
  );
}
