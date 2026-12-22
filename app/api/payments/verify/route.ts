import { NextResponse, type NextRequest } from "next/server";
import { createClient } from "@/lib/supabase/server";
import { createAdminClient } from "@/lib/supabase/admin";
import { getCashfreeOrderPayments, paymentMethodLabel } from "@/lib/payments/cashfree";

/**
 * Called by the buyer's browser after Cashfree Checkout closes.
 * The callback is never trusted: the payment status is fetched from the
 * Cashfree API server-side, and the order is updated only if Cashfree
 * reports a successful payment for the exact amount.
 */
export async function POST(request: NextRequest) {
  const supabase = await createClient();
  const {
    data: { user },
  } = await supabase.auth.getUser();
  if (!user) return NextResponse.json({ error: "Sign in first" }, { status: 401 });

  let body: { orderId?: string };
  try {
    body = await request.json();
  } catch {
    return NextResponse.json({ error: "Invalid body" }, { status: 400 });
  }

  const { orderId } = body;
  if (!orderId) {
    return NextResponse.json({ error: "Missing payment fields" }, { status: 400 });
  }

  const admin = createAdminClient();
  const { data: order } = await admin
    .from("orders")
    .select("id, buyer_id, total_paise, payment_status")
    .eq("id", orderId)
    .maybeSingle();

  if (!order) return NextResponse.json({ error: "Order not found" }, { status: 404 });
  if (order.buyer_id !== user.id) return NextResponse.json({ error: "Order not found" }, { status: 404 });
  if (order.payment_status === "paid") return NextResponse.json({ ok: true, alreadyPaid: true });

  const { data: payment } = await admin
    .from("payments")
    .select("id, amount_paise, status, provider_order_id")
    .eq("order_id", orderId)
    .eq("provider", "cashfree")
    .eq("status", "pending")
    .order("created_at", { ascending: false })
    .limit(1)
    .maybeSingle();

  if (!payment || !payment.provider_order_id) {
    return NextResponse.json({ error: "Payment record not found" }, { status: 404 });
  }
  if (Number(payment.amount_paise) !== Number(order.total_paise)) {
    return NextResponse.json({ error: "Amount mismatch" }, { status: 400 });
  }

  let payments;
  try {
    payments = await getCashfreeOrderPayments(payment.provider_order_id);
  } catch {
    return NextResponse.json({ error: "Payment gateway is not configured" }, { status: 503 });
  }

  const success = payments.find((entry) => entry.payment_status === "SUCCESS");
  if (!success) {
    return NextResponse.json({ ok: false, error: "Payment not completed yet" }, { status: 409 });
  }
  if (Math.round(Number(success.payment_amount) * 100) !== Number(order.total_paise)) {
    return NextResponse.json({ error: "Amount mismatch" }, { status: 400 });
  }

  const { error: paymentError } = await admin
    .from("payments")
    .update({
      status: "paid",
      provider_payment_id: String(success.cf_payment_id),
      method: paymentMethodLabel(success.payment_method),
      raw: success as unknown as Record<string, unknown>,
      updated_at: new Date().toISOString(),
    })
    .eq("id", payment.id)
    .eq("status", "pending");

  if (paymentError) return NextResponse.json({ error: paymentError.message }, { status: 500 });

  // The payments trigger moves the order to accepted and notifies the shop.
  return NextResponse.json({ ok: true });
}
