"use server";

import { createClient } from "@/lib/supabase/server";
import { createAdminClient } from "@/lib/supabase/admin";
import { getPublicFlags } from "@/lib/settings";
import { createCashfreeOrder, isCashfreeConfigured, cashfreeMode } from "@/lib/payments/cashfree";
import { friendlyError } from "@/lib/format";

/** Creates a fresh Cashfree order for an unpaid online order. */
export async function startPaymentAction(orderId: string) {
  const supabase = await createClient();
  const {
    data: { user },
  } = await supabase.auth.getUser();
  if (!user) return { ok: false as const, error: "Sign in first." };

  const flags = await getPublicFlags();
  if (!flags.online_payment_enabled) return { ok: false as const, error: "Online payment is currently turned off." };
  if (!isCashfreeConfigured()) return { ok: false as const, error: "Online payment is not configured yet." };

  const admin = createAdminClient();
  const { data: order } = await admin
    .from("orders")
    .select("id, buyer_id, order_number, total_paise, payment_method, payment_status")
    .eq("id", orderId)
    .maybeSingle();

  if (!order || order.buyer_id !== user.id) return { ok: false as const, error: "Order not found." };
  if (order.payment_method !== "online") return { ok: false as const, error: "This order is paid at the shop." };
  if (order.payment_status === "paid") return { ok: false as const, error: "This order is already paid." };

  try {
    const { data: profile } = await admin
      .from("profiles")
      .select("full_name, phone")
      .eq("id", user.id)
      .maybeSingle();
    const phoneDigits = String(profile?.phone ?? "").replace(/\D/g, "").slice(-10);
    const siteUrl = (process.env.NEXT_PUBLIC_SITE_URL ?? "http://localhost:3000").replace(/\/$/, "");
    const providerOrderId = `sl_${order.id.replace(/-/g, "").slice(0, 20)}_${Date.now().toString(36)}`;

    const cfOrder = await createCashfreeOrder({
      providerOrderId,
      amountPaise: order.total_paise,
      receipt: order.order_number,
      returnUrl: `${siteUrl}/dashboard/orders/${order.id}`,
      customer: {
        id: user.id.replace(/-/g, ""),
        name: profile?.full_name ?? (user.user_metadata?.full_name as string | undefined) ?? null,
        email: user.email ?? null,
        phone: phoneDigits.length >= 10 ? phoneDigits : null,
      },
    });
    const { error } = await admin.from("payments").insert({
      order_id: order.id,
      provider: "cashfree",
      provider_order_id: cfOrder.order_id,
      amount_paise: order.total_paise,
      status: "pending",
      receipt: order.order_number,
      raw: { cf_order_id: cfOrder.cf_order_id },
    });
    if (error) throw new Error(error.message);
    return {
      ok: true as const,
      checkout: {
        paymentSessionId: cfOrder.payment_session_id,
        providerOrderId: cfOrder.order_id,
        amount: order.total_paise,
        orderNumber: order.order_number,
        mode: cashfreeMode(),
      },
    };
  } catch (error) {
    return { ok: false as const, error: friendlyError((error as Error).message) };
  }
}
