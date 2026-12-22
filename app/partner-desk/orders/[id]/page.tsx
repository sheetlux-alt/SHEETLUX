import Link from "next/link";
import { notFound } from "next/navigation";
import { requireShop } from "@/lib/merchant";
import { createClient } from "@/lib/supabase/server";
import { createAdminClient } from "@/lib/supabase/admin";
import { Card, CardHeader } from "@/components/ui";
import { OrderStatusBadge, PaymentBadge } from "@/components/status-badge";
import { MerchantOrderActions } from "@/components/merchant-order-actions";
import { formatDate } from "@/lib/format";
import { inr, ORDER_STATUS_LABEL, type OrderStatus } from "@/lib/types";

export const dynamic = "force-dynamic";

export default async function PartnerOrderDetail({ params }: { params: Promise<{ id: string }> }) {
  const { id } = await params;
  const { shopId } = await requireShop();
  const supabase = await createClient();

  const { data: order } = await supabase
    .from("orders")
    .select("*, profiles (full_name, phone), shops (name)")
    .eq("id", id)
    .eq("shop_id", shopId)
    .maybeSingle();
  if (!order) notFound();

  const [{ data: items }, { data: files }, { data: history }, { data: jobs }] = await Promise.all([
    supabase.from("order_items").select("*").eq("order_id", id),
    supabase.from("order_files").select("*").eq("order_id", id),
    supabase.from("order_status_history").select("*").eq("order_id", id).order("created_at"),
    supabase.from("print_jobs").select("id, status, attempts, error, created_at").eq("order_id", id).order("created_at", { ascending: false }),
  ]);

  const admin = createAdminClient();
  const downloads = await Promise.all(
    (files ?? []).map(async (file) => {
      const { data } = await admin.storage.from("documents").createSignedUrl(file.storage_path, 600);
      return { ...file, url: data?.signedUrl ?? null };
    }),
  );

  return (
    <div>
      <div className="mb-5">
        <Link href="/partner-desk/orders" className="text-[12.5px] text-muted hover:text-ink">← Orders</Link>
        <div className="mt-1 flex flex-wrap items-center gap-3">
          <h1 className="display text-[26px] text-ink">{order.order_number}</h1>
          <OrderStatusBadge status={order.status as OrderStatus} />
        </div>
        <p className="text-[13px] text-muted">
          {order.profiles?.full_name ?? "Buyer"} · placed {formatDate(order.created_at)}
        </p>
        {order.profiles?.phone ? <p className="text-[12.5px] text-muted">Phone: {order.profiles.phone}</p> : null}
      </div>

      <div className="grid gap-5 lg:grid-cols-[1.5fr_1fr]">
        <div className="space-y-5">
          <Card>
            <CardHeader title="Print configuration" description="Apply these settings exactly" />
            <div className="divide-y divide-line">
              {(items ?? []).map((item) => (
                <div key={item.id} className="px-5 py-4">
                  <div className="flex justify-between gap-3">
                    <p className="text-[13.5px] font-medium text-ink">{item.file_name}</p>
                    <p className="text-[13px]">{inr(item.amount_paise)}</p>
                  </div>
                  <div className="mt-2 grid grid-cols-2 gap-x-6 gap-y-1 text-[12px] text-muted sm:grid-cols-3">
                    <span>Pages: {item.selected_pages ?? item.page_count}/{item.page_count}</span>
                    <span>Copies: {item.copies}</span>
                    <span>Paper: {item.paper_size}</span>
                    <span>Colour: {item.colour === "bw" ? "B&W" : "Colour"}</span>
                    <span>Sides: {item.sides === "double" ? "Double" : "Single"}</span>
                    <span>Layout: {item.page_layout}/sheet</span>
                    <span>Orientation: {item.orientation}</span>
                    <span>Sheets: {item.sheets}</span>
                  </div>
                </div>
              ))}
            </div>
          </Card>

          <Card>
            <CardHeader title="Customer documents" description="Private links expire in 10 minutes" />
            <ul className="divide-y divide-line">
              {downloads.map((file) => (
                <li key={file.id} className="flex items-center justify-between px-5 py-3">
                  <div>
                    <p className="text-[13px] text-ink">{file.file_name}</p>
                    <p className="text-[11.5px] text-muted">{(Number(file.size_bytes) / 1024 / 1024).toFixed(2)} MB</p>
                  </div>
                  {file.url ? (
                    <a href={file.url} target="_blank" rel="noreferrer" className="text-[12.5px] text-accent hover:underline">
                      Open
                    </a>
                  ) : (
                    <span className="text-[12px] text-muted">Unavailable</span>
                  )}
                </li>
              ))}
            </ul>
          </Card>

          {order.notes ? (
            <Card>
              <CardHeader title="Note from the buyer" />
              <p className="px-5 py-4 text-[13px] text-muted">{order.notes}</p>
            </Card>
          ) : null}

          <Card>
            <CardHeader title="History" />
            <ol className="px-5 py-4">
              {(history ?? []).map((event, index, list) => (
                <li key={event.id} className="relative flex gap-3 pb-3 last:pb-0">
                  {index < list.length - 1 ? <span className="absolute left-[5px] top-3 h-full w-px bg-line" /> : null}
                  <span className="relative mt-1.5 h-[11px] w-[11px] rounded-full border-2 border-accent bg-surface" />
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
            <CardHeader title="Actions" />
            <div className="px-5 py-4">
              <MerchantOrderActions
                orderId={order.id}
                status={order.status}
                paymentMethod={order.payment_method}
                paymentStatus={order.payment_status}
              />
            </div>
          </Card>

          <Card>
            <CardHeader title="Money" />
            <div className="space-y-2 px-5 py-4 text-[13px]">
              <div className="flex justify-between"><span className="text-muted">Printing</span><span>{inr(order.subtotal_paise)}</span></div>
              <div className="flex justify-between"><span className="text-muted">Services</span><span>{inr(order.services_paise)}</span></div>
              <div className="flex justify-between"><span className="text-muted">Order total</span><span>{inr(order.total_paise)}</span></div>
              <div className="flex justify-between"><span className="text-muted">Platform commission</span><span>−{inr(order.commission_paise)}</span></div>
              <div className="flex justify-between border-t border-line pt-2 font-medium"><span>Your earning</span><span>{inr(order.merchant_paise)}</span></div>
              <div className="flex justify-between pt-1"><span className="text-muted">Payment</span><PaymentBadge status={order.payment_status} /></div>
              <p className="text-[11.5px] text-muted">{order.payment_method === "online" ? "Paid online through Cashfree" : "Cash at the shop"}</p>
            </div>
          </Card>

          <Card>
            <CardHeader title="Print jobs" />
            {!jobs?.length ? (
              <p className="px-5 py-4 text-[13px] text-muted">No print job yet. Use Print now after accepting.</p>
            ) : (
              <ul className="divide-y divide-line">
                {jobs.map((job) => (
                  <li key={job.id} className="px-5 py-3">
                    <div className="flex justify-between">
                      <p className="text-[12.5px] font-medium text-ink">{job.status}</p>
                      <p className="text-[11px] text-muted">attempt {job.attempts}</p>
                    </div>
                    <p className="text-[11px] text-muted">{formatDate(job.created_at)}</p>
                    {job.error ? <p className="mt-1 text-[11px] text-danger">{job.error}</p> : null}
                  </li>
                ))}
              </ul>
            )}
          </Card>
        </div>
      </div>
    </div>
  );
}
