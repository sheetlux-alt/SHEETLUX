import { NextResponse, type NextRequest } from "next/server";
import { createAdminClient } from "@/lib/supabase/admin";
import { paymentMethodLabel, verifyWebhookSignature } from "@/lib/payments/cashfree";

type CashfreeWebhook = {
  type?: string;
  event_time?: string;
  data?: {
    order?: { order_id?: string; order_amount?: number; order_status?: string };
    payment?: {
      cf_payment_id?: string | number;
      payment_status?: string;
      payment_amount?: number;
      payment_method?: string | Record<string, unknown>;
      payment_message?: string | null;
    };
    refund?: {
      cf_refund_id?: string | number;
      cf_payment_id?: string | number;
      order_id?: string;
      refund_status?: string;
      refund_amount?: number;
    };
  };
};

export async function POST(request: NextRequest) {
  const raw = await request.text();
  const signature = request.headers.get("x-webhook-signature");
  const timestamp = request.headers.get("x-webhook-timestamp");

  if (!verifyWebhookSignature(raw, timestamp, signature)) {
    return NextResponse.json({ error: "Invalid signature" }, { status: 401 });
  }

  let event: CashfreeWebhook;
  try {
    event = JSON.parse(raw) as CashfreeWebhook;
  } catch {
    return NextResponse.json({ error: "Invalid JSON" }, { status: 400 });
  }

  const eventType = event.type ?? "UNKNOWN";
  const order = event.data?.order;
  const payment = event.data?.payment;
  const refund = event.data?.refund;

  const eventId =
    request.headers.get("x-webhook-id") ??
    `${eventType}:${order?.order_id ?? refund?.order_id ?? "unknown"}:${
      payment?.cf_payment_id ?? refund?.cf_refund_id ?? "none"
    }:${refund?.refund_status ?? payment?.payment_status ?? "none"}`;

  const admin = createAdminClient();

  // Idempotency: the unique (provider, event_id) constraint rejects replays.
  const { error: eventError } = await admin.from("payment_events").insert({
    provider: "cashfree",
    event_id: eventId,
    event_type: eventType,
    payload: event as unknown as Record<string, unknown>,
  });
  if (eventError) {
    if (eventError.code === "23505") return NextResponse.json({ ok: true, duplicate: true });
    return NextResponse.json({ error: eventError.message }, { status: 500 });
  }

  try {
    const isSuccess =
      eventType === "PAYMENT_SUCCESS_WEBHOOK" || payment?.payment_status === "SUCCESS";
    if (isSuccess && order?.order_id) {
      const { data: row } = await admin
        .from("payments")
        .select("id, status, order_id")
        .eq("provider_order_id", order.order_id)
        .maybeSingle();
      if (row && row.status !== "paid" && payment?.cf_payment_id != null) {
        await admin
          .from("payments")
          .update({
            status: "paid",
            provider_payment_id: String(payment.cf_payment_id),
            method: paymentMethodLabel(payment.payment_method),
            raw: payment as unknown as Record<string, unknown>,
          })
          .eq("id", row.id)
          .eq("status", "pending");
        await admin
          .from("orders")
          .update({ payment_status: "paid" })
          .eq("id", row.order_id)
          .eq("payment_status", "pending");
      }
    }

    const isFailed =
      eventType === "PAYMENT_FAILED_WEBHOOK" ||
      eventType === "PAYMENT_USER_DROPPED_WEBHOOK" ||
      payment?.payment_status === "FAILED";
    if (isFailed && order?.order_id) {
      const { data: row } = await admin
        .from("payments")
        .select("id, order_id")
        .eq("provider_order_id", order.order_id)
        .maybeSingle();
      if (row) {
        await admin
          .from("payments")
          .update({
            status: "failed",
            failure_reason: payment?.payment_message ?? "Payment failed",
          })
          .eq("id", row.id)
          .eq("status", "pending");
      }
    }

    if (
      eventType === "REFUND_STATUS_CHANGE_WEBHOOK" &&
      refund?.refund_status === "SUCCESS" &&
      (order?.order_id || refund?.order_id)
    ) {
      const providerOrderId = order?.order_id ?? refund?.order_id;
      const { data: row } = await admin
        .from("payments")
        .select("id, order_id")
        .eq("provider_order_id", providerOrderId)
        .maybeSingle();
      if (row) {
        await admin.from("payments").update({ status: "refunded" }).eq("id", row.id);
        await admin
          .from("orders")
          .update({ payment_status: "refunded", status: "refunded" })
          .eq("id", row.order_id);
        await admin
          .from("commission_ledger")
          .update({ status: "reversed" })
          .eq("order_id", row.order_id);
      }
    }
  } catch {
    // The event is stored. A failed side effect can be replayed by an operator.
    return NextResponse.json({ ok: false }, { status: 500 });
  }

  return NextResponse.json({ ok: true });
}
