"use server";

import { redirect } from "next/navigation";
import { revalidatePath } from "next/cache";
import { createClient } from "@/lib/supabase/server";
import { createAdminClient } from "@/lib/supabase/admin";
import { getRoles } from "@/lib/auth";
import { friendlyError } from "@/lib/format";
import { writeAudit } from "@/lib/notify";

async function requireAdminAction() {
  const supabase = await createClient();
  const {
    data: { user },
  } = await supabase.auth.getUser();
  if (!user) redirect("/login?next=/platform-console");
  const roles = await getRoles();
  if (!roles.includes("admin")) throw new Error("FORBIDDEN");
  return { supabase, user };
}

export async function approveApplicationAction(applicationId: string, note?: string) {
  const { supabase } = await requireAdminAction();
  const { data, error } = await supabase.rpc("approve_merchant_application", {
    p_application_id: applicationId,
    p_note: note ?? null,
  });
  if (error) return { ok: false as const, error: friendlyError(error.message) };
  revalidatePath("/platform-console/merchants");
  revalidatePath("/platform-console");
  revalidatePath("/stores");
  revalidatePath("/partner-desk");
  return { ok: true as const, shopId: (data as { shop_id: string }).shop_id };
}

export async function rejectApplicationAction(applicationId: string, reason: string) {
  if (!reason.trim()) return { ok: false as const, error: "Enter a reason for the merchant." };
  const { supabase } = await requireAdminAction();
  const { error } = await supabase.rpc("reject_merchant_application", {
    p_application_id: applicationId,
    p_reason: reason.trim(),
  });
  if (error) return { ok: false as const, error: friendlyError(error.message) };
  revalidatePath("/platform-console/merchants");
  revalidatePath("/stores");
  return { ok: true as const };
}

export async function setSuspensionAction(shopId: string, suspend: boolean, reason?: string) {
  const { supabase } = await requireAdminAction();
  const { error } = await supabase.rpc("set_shop_suspension", {
    p_shop_id: shopId,
    p_suspended: suspend,
    p_reason: reason ?? null,
  });
  if (error) return { ok: false as const, error: friendlyError(error.message) };
  revalidatePath("/platform-console/merchants");
  revalidatePath("/stores");
  return { ok: true as const };
}

export async function updatePlatformSettingsAction(formData: FormData) {
  const { user } = await requireAdminAction();
  const admin = createAdminClient();

  const type = String(formData.get("commission_type") ?? "percentage");
  const percent = Math.max(0, Math.min(100, Number(formData.get("commission_percent") ?? 0)));
  const monthly = Math.max(0, Math.round(Number(formData.get("monthly_fee") ?? 0) * 100));

  const patch = {
    maintenance_mode: formData.get("maintenance_mode") === "on",
    online_payment_enabled: formData.get("online_payment_enabled") === "on",
    cash_at_store_enabled: formData.get("cash_at_store_enabled") === "on",
    commission_type: ["percentage", "fixed", "hybrid"].includes(type) ? type : "percentage",
    commission_percent: percent,
    monthly_fee_paise: monthly,
    support_email: String(formData.get("support_email") ?? "support@sheetlux.in").slice(0, 120),
    updated_by: user.id,
    updated_at: new Date().toISOString(),
  };

  const { error } = await admin.from("platform_settings").update(patch).eq("id", true);
  if (error) redirect(`/platform-console/settings?error=${encodeURIComponent(friendlyError(error.message))}`);

  await writeAudit({
    actorId: user.id,
    action: "platform.settings_updated",
    entity: "platform_settings",
    meta: patch,
  });
  revalidatePath("/platform-console/settings");
  revalidatePath("/", "layout");
  redirect("/platform-console/settings?ok=1");
}

export async function generateStatementsAction(formData: FormData) {
  const { supabase } = await requireAdminAction();
  const period = String(formData.get("period") ?? "");
  if (!/^\d{4}-\d{2}$/.test(period)) {
    redirect("/platform-console/settlements?error=Choose%20a%20month");
  }
  const { data, error } = await supabase.rpc("generate_monthly_statements", {
    p_period: `${period}-01`,
  });
  if (error) redirect(`/platform-console/settlements?error=${encodeURIComponent(friendlyError(error.message))}`);
  revalidatePath("/platform-console/settlements");
  redirect(`/platform-console/settlements?generated=${data ?? 0}`);
}

export async function adminCancelOrderAction(orderId: string, reason: string) {
  const { user } = await requireAdminAction();
  if (!reason.trim()) return { ok: false as const, error: "Enter a reason." };
  const admin = createAdminClient();
  const { data: order } = await admin
    .from("orders")
    .select("id, status, payment_status, payment_method")
    .eq("id", orderId)
    .maybeSingle();
  if (!order) return { ok: false as const, error: "Order not found." };
  if (["collected", "refunded"].includes(order.status)) {
    return { ok: false as const, error: "This order cannot be cancelled." };
  }

  const { error } = await admin
    .from("orders")
    .update({
      status: order.payment_status === "paid" ? "refund_pending" : "cancelled",
      notes: `Cancelled by SheetLux: ${reason.trim()}`,
    })
    .eq("id", orderId);
  if (error) return { ok: false as const, error: friendlyError(error.message) };
  await writeAudit({
    actorId: user.id,
    action: "order.cancelled_by_admin",
    entity: "order",
    entityId: orderId,
    meta: { reason: reason.trim() },
  });
  revalidatePath("/platform-console/orders");
  return { ok: true as const };
}

export async function markRefundedAction(orderId: string, reference: string) {
  const { user } = await requireAdminAction();
  const admin = createAdminClient();
  const { error } = await admin
    .from("orders")
    .update({ status: "refunded", payment_status: "refunded" })
    .eq("id", orderId);
  if (error) return { ok: false as const, error: friendlyError(error.message) };
  await admin.from("payments").update({ status: "refunded" }).eq("order_id", orderId).eq("status", "paid");
  await admin.from("commission_ledger").update({ status: "reversed" }).eq("order_id", orderId);
  await writeAudit({
    actorId: user.id,
    action: "order.refund_marked",
    entity: "order",
    entityId: orderId,
    meta: { reference },
  });
  revalidatePath("/platform-console/orders");
  return { ok: true as const };
}
