import Link from "next/link";
import { notFound } from "next/navigation";
import { requireUser } from "@/lib/auth";
import { createClient } from "@/lib/supabase/server";
import { createAdminClient } from "@/lib/supabase/admin";
import { Card, CardHeader } from "@/components/ui";
import { OrderStatusBadge, PaymentBadge } from "@/components/status-badge";
import { formatDate } from "@/lib/format";
import { inr, ORDER_STATUS_LABEL, type OrderItemRow, type OrderStatus } from "@/lib/types";
import { CancelOrderButton } from "@/components/cancel-order";
import { PayNow } from "@/components/pay-now";

export const dynamic = "force-dynamic";

export default async function BuyerOrderDetail({ params }: { params: Promise<{ id: string }> }) {
  const { id } = await params;
  const user = await requireUser(`/dashboard/orders/${id}`);
  const supabase = await createClient();

  const { data: order } = await supabase
    .from("orders")
    .select("*, shops (name, slug, city, area, contact_phone, contact_email)")
    .eq("id", id)
    .eq("buyer_id", user.id)
    .maybeSingle();

  if (!order) notFound();

  const [{ data: items }, { data: files }, { data: history }] = await Promise.all([
    supabase.from("order_items").select("*").eq("order_id", id),
    supabase.from("order_files").select("*").eq("order_id", id),
    supabase.from("order_status_history").select("*").eq("order_id", id).order("created_at", { ascending: true }),
  ]);

  // Signed links are created with the service role after ownership is proven above.
  const admin = createAdminClient();
  const downloads = await Promise.all(
    (files ?? []).map(async (file) => {
      const { data } = await admin.storage.from("documents").createSignedUrl(file.storage_path, 600);
      return { ...file, url: data?.signedUrl ?? null };
    }),
  );

  const cancelable = ["pending", "accepted"].includes(order.status);
  const unpaidOnline = order.payment_method === "online" && order.payment_status !== "paid" && order.status !== "cancelled";

  return (
    <div>
      <div className="mb-5 flex flex-wrap items-start justify-between gap-3">
        <div>
          <Link href="/dashboard/orders" className="text-[12.5px] text-muted hover:text-ink">← My orders</Link>
          <h1 className="display mt-1 text-[26px] text-ink">{order.order_number}</h1>
          <p className="text-[13px] text-muted">
            {order.shops?.name} · {order.shops?.area ? `${order.shops.area}, ` : ""}{order.shops?.city}
          </p>
        </div>
        <div className="flex flex-col items-end gap-2">
          <OrderStatusBadge status={order.status as OrderStatus} />
          <div className="flex gap-2">
            {unpaidOnline ? <PayNow orderId={order.id} amount={Number(order.total_paise)} /> : null}
            {cancelable ? <CancelOrderButton orderId={order.id} /> : null}
          </div>
        </div>
      </div>

      <div className="grid gap-5 lg:grid-cols-[1.5fr_1fr]">
        <div className="space-y-5">
          <Card>
            <CardHeader title="Print details" description={`${items?.length ?? 0} document(s)`} />
            <div className="divide-y divide-line">
              {(items as OrderItemRow[] | null)?.map((item) => (
                <div key={item.id} className="px-5 py-4">
                  <div className="flex items-start justify-between gap-3">
                    <p className="text-[13.5px] font-medium text-ink">{item.file_name}</p>
                    <p className="text-[13px] text-ink">{inr(item.amount_paise)}</p>
                  </div>
                  <p className="mt-1 text-[12px] text-muted">
                    {item.selected_pages ?? item.page_count} of {item.page_count} pages · {item.copies} copies ·{" "}
                    {item.paper_size} · {item.colour === "bw" ? "black & white" : "colour"} ·{" "}
                    {item.sides === "double" ? "double-sided" : "single-sided"} · {item.page_layout} per sheet ·{" "}
                    {item.orientation}
                  </p>
                  <p className="mt-1 text-[11.5px] text-muted">{item.sheets} sheets × {inr(item.unit_price_paise)}</p>
                </div>
              ))}
            </div>
          </Card>

          <Card>
            <CardHeader title="Documents" description="Private. Links expire in 10 minutes." />
            <ul className="divide-y divide-line">
              {downloads.map((file) => (
                <li key={file.id} className="flex items-center justify-between gap-3 px-5 py-3">
                  <div className="min-w-0">
                    <p className="truncate text-[13px] text-ink">{file.file_name}</p>
                    <p className="text-[11.5px] text-muted">{(Number(file.size_bytes) / 1024 / 1024).toFixed(2)} MB</p>
                  </div>
                  {file.url ? (
                    <a href={file.url} className="text-[12.5px] text-accent hover:underline" target="_blank" rel="noreferrer">
                      Download
                    </a>
                  ) : (
                    <span className="text-[12px] text-muted">Unavailable</span>
                  )}
                </li>
              ))}
            </ul>
          </Card>

          <Card>
            <CardHeader title="Order timeline" />
            <ol className="px-5 py-4">
              {(history ?? []).map((event, index, list) => (
                <li key={event.id} className="relative flex gap-3 pb-4 last:pb-0">
                  {index < list.length - 1 ? (
                    <span className="absolute left-[5px] top-3 h-full w-px bg-line" aria-hidden="true" />
                  ) : null}
                  <span className="relative mt-1.5 h-[11px] w-[11px] shrink-0 rounded-full border-2 border-accent bg-surface" />
                  <div>
                    <p className="text-[13px] font-medium text-ink">
                      {ORDER_STATUS_LABEL[event.to_status as OrderStatus] ?? event.to_status}
                    </p>
                    <p className="text-[11.5px] text-muted">{formatDate(event.created_at)}</p>
                  </div>
                </li>
              ))}
            </ol>
          </Card>
        </div>

        <div className="space-y-5">
          <Card>
            <CardHeader title="Payment" />
            <div className="space-y-2 px-5 py-4 text-[13px]">
              <div className="flex justify-between"><span className="text-muted">Method</span><span>{order.payment_method === "online" ? "Online" : "At the shop"}</span></div>
              <div className="flex justify-between"><span className="text-muted">Status</span><PaymentBadge status={order.payment_status} /></div>
              <div className="flex justify-between"><span className="text-muted">Printing</span><span>{inr(order.subtotal_paise)}</span></div>
              <div className="flex justify-between"><span className="text-muted">Services</span><span>{inr(order.services_paise)}</span></div>
              <div className="flex justify-between border-t border-line pt-2 font-medium"><span>Total</span><span>{inr(order.total_paise)}</span></div>
            </div>
          </Card>

          <Card>
            <CardHeader title="Shop" />
            <div className="space-y-2 px-5 py-4 text-[13px]">
              <p className="font-medium text-ink">{order.shops?.name}</p>
              <p className="text-muted">{order.shops?.area ? `${order.shops.area}, ` : ""}{order.shops?.city}</p>
              {order.shops?.contact_phone ? <p className="text-muted">Phone: {order.shops.contact_phone}</p> : null}
              {order.shops?.contact_email ? <p className="text-muted">Email: {order.shops.contact_email}</p> : null}
              <Link href={`/stores/${order.shops?.slug}`} className="inline-block text-[12.5px] text-accent hover:underline">
                View shop
              </Link>
            </div>
          </Card>

          {order.notes ? (
            <Card>
              <CardHeader title="Your note" />
              <p className="px-5 py-4 text-[13px] text-muted">{order.notes}</p>
            </Card>
          ) : null}
        </div>
      </div>
    </div>
  );
}
