"use server";

import { redirect } from "next/navigation";
import { revalidatePath } from "next/cache";
import { createClient } from "@/lib/supabase/server";
import { createAdminClient } from "@/lib/supabase/admin";
import { requireUser } from "@/lib/auth";
import { assertShopOrder, ORDER_TRANSITIONS, requireShop } from "@/lib/merchant";
import { applicationSchema, firstError } from "@/lib/validators";
import { friendlyError } from "@/lib/format";
import { notifyShopMembers, writeAudit } from "@/lib/notify";

export async function submitApplicationAction(formData: FormData) {
  const user = await requireUser("/partner-desk/apply");
  const supabase = await createClient();

  const days = formData.getAll("working_days").map((d) => Number(d)).filter((n) => Number.isInteger(n));
  const services = formData
    .getAll("services")
    .map((s) => String(s))
    .filter(Boolean);
  const papers = formData.getAll("paper_sizes").map((p) => String(p));

  const opening: Record<string, { open: string; close: string; closed: boolean }> = {};
  for (let day = 0; day < 7; day += 1) {
    opening[String(day)] = {
      open: String(formData.get(`open_${day}`) ?? "09:00"),
      close: String(formData.get(`close_${day}`) ?? "20:00"),
      closed: !days.includes(day),
    };
  }

  const parsed = applicationSchema.safeParse({
    full_name: formData.get("full_name"),
    phone: formData.get("phone"),
    store_name: formData.get("store_name"),
    store_description: formData.get("store_description") ?? "",
    store_category: formData.get("store_category") ?? "Xerox and printing",
    store_phone: formData.get("store_phone") ?? "",
    store_email: formData.get("store_email") ?? "",
    city: formData.get("city"),
    area: formData.get("area") ?? "",
    district: formData.get("district") ?? "",
    state: formData.get("state") ?? "",
    pincode: formData.get("pincode"),
    address_line: formData.get("address_line"),
    latitude: formData.get("latitude") || null,
    longitude: formData.get("longitude") || null,
    opening_hours: opening,
    working_days: days,
    services,
    paper_sizes: papers.length ? papers : ["A4"],
    printer_count: formData.get("printer_count") || 1,
  });

  if (!parsed.success) {
    redirect(`/partner-desk/apply?error=${encodeURIComponent(firstError(parsed.error))}`);
  }

  const data = parsed.data;
  const existing = await supabase
    .from("merchant_applications")
    .select("id, status")
    .eq("user_id", user.id)
    .order("created_at", { ascending: false })
    .limit(1)
    .maybeSingle();

  if (existing.data && !["rejected", "needs_info"].includes(existing.data.status)) {
    redirect("/partner-desk/status");
  }

  const payload = {
    user_id: user.id,
    status: "pending" as const,
    full_name: data.full_name,
    email: user.email ?? data.store_email ?? "",
    phone: data.phone,
    store_name: data.store_name,
    store_description: data.store_description,
    store_category: data.store_category,
    store_phone: data.store_phone,
    store_email: data.store_email,
    city: data.city,
    area: data.area,
    district: data.district,
    state: data.state,
    pincode: data.pincode,
    address_line: data.address_line,
    latitude: data.latitude ?? null,
    longitude: data.longitude ?? null,
    opening_hours: data.opening_hours,
    working_days: data.working_days,
    services: data.services,
    paper_sizes: data.paper_sizes,
    printer_count: data.printer_count,
    rejected_reason: null,
    reviewed_at: null,
  };

  let applicationId: string;
  if (existing.data) {
    const { error } = await supabase.from("merchant_applications").update(payload).eq("id", existing.data.id);
    if (error) redirect(`/partner-desk/apply?error=${encodeURIComponent(friendlyError(error.message))}`);
    applicationId = existing.data.id;
  } else {
    const { data: created, error } = await supabase
      .from("merchant_applications")
      .insert(payload)
      .select("id")
      .single();
    if (error || !created) {
      redirect(`/partner-desk/apply?error=${encodeURIComponent(friendlyError(error?.message))}`);
    }
    applicationId = created.id;
  }

  await supabase.from("profiles").update({ full_name: data.full_name, phone: data.phone }).eq("id", user.id);
  const admin = createAdminClient();
  const { data: admins } = await admin.from("user_roles").select("user_id").eq("role", "admin");
  if (admins?.length) {
    await admin.from("notifications").insert(
      admins.map((a) => ({
        user_id: a.user_id,
        kind: "application_new",
        title: "New shop application",
        body: `${data.store_name} in ${data.city} is waiting for review.`,
        data: { application_id: applicationId },
      })),
    );
  }
  await writeAudit({
    actorId: user.id,
    action: "merchant.application_submitted",
    entity: "merchant_application",
    entityId: applicationId,
  });

  revalidatePath("/platform-console/merchants");
  redirect("/partner-desk/status?submitted=1");
}

export async function updateShopProfileAction(formData: FormData) {
  const { shopId, userId } = await requireShop();
  const admin = createAdminClient();

  const patch: Record<string, unknown> = {
    name: String(formData.get("name") ?? "").trim().slice(0, 120),
    description: String(formData.get("description") ?? "").slice(0, 1200),
    contact_phone: String(formData.get("contact_phone") ?? "").slice(0, 20),
    contact_email: String(formData.get("contact_email") ?? "").slice(0, 120),
    address_line: String(formData.get("address_line") ?? "").slice(0, 300),
    area: String(formData.get("area") ?? "").slice(0, 120),
    city: String(formData.get("city") ?? "").slice(0, 80),
    pincode: String(formData.get("pincode") ?? "").slice(0, 6),
    operational_status: String(formData.get("operational_status") ?? "open"),
  };
  if (!patch.name) redirect("/partner-desk/profile?error=Shop%20name%20is%20required");

  const { error } = await admin.from("shops").update(patch).eq("id", shopId);
  if (error) redirect(`/partner-desk/profile?error=${encodeURIComponent(friendlyError(error.message))}`);
  await writeAudit({ actorId: userId, action: "shop.profile_updated", entity: "shop", entityId: shopId });
  revalidatePath("/partner-desk/profile");
  redirect("/partner-desk/profile?ok=1");
}

export async function savePricesAction(formData: FormData) {
  const { shopId, userId } = await requireShop();
  const admin = createAdminClient();
  const sizes = ["A4", "A3", "A5", "Letter"] as const;
  const colours = ["bw", "colour"] as const;
  const sideOptions = ["single", "double"] as const;

  const rows: Array<Record<string, unknown>> = [];
  const cleared: Array<{ paper: string; colour: string; sides: string }> = [];
  for (const paper of sizes) {
    for (const colour of colours) {
      for (const sides of sideOptions) {
        const key = `price_${paper}_${colour}_${sides}`;
        const raw = String(formData.get(key) ?? "").trim();
        const active = formData.get(`active_${paper}_${colour}_${sides}`) === "on";
        if (!raw) {
          cleared.push({ paper, colour, sides });
          continue;
        }
        const rupees = Number(raw);
        if (!Number.isFinite(rupees) || rupees < 0 || rupees > 1000) {
          redirect(`/partner-desk/prices?error=${encodeURIComponent(`Check the price for ${paper} ${colour} ${sides}.`)}`);
        }
        rows.push({
          shop_id: shopId,
          paper_size: paper,
          colour,
          sides,
          price_paise: Math.round(rupees * 100),
          is_active: active,
        });
      }
    }
  }

  if (rows.length) {
    const { error } = await admin.from("shop_price_rules").upsert(rows, {
      onConflict: "shop_id,paper_size,colour,sides",
    });
    if (error) redirect(`/partner-desk/prices?error=${encodeURIComponent(friendlyError(error.message))}`);
  }

  // An empty price hides the option. Existing orders keep their snapshot.
  for (const entry of cleared) {
    await admin
      .from("shop_price_rules")
      .delete()
      .eq("shop_id", shopId)
      .eq("paper_size", entry.paper)
      .eq("colour", entry.colour)
      .eq("sides", entry.sides);
  }
  await writeAudit({ actorId: userId, action: "shop.prices_updated", entity: "shop", entityId: shopId, meta: { count: rows.length } });
  revalidatePath("/partner-desk/prices");
  revalidatePath(`/stores`);
  redirect("/partner-desk/prices?ok=1");
}

export async function saveServiceAction(formData: FormData) {
  const { shopId, userId } = await requireShop();
  const admin = createAdminClient();
  const label = String(formData.get("label") ?? "").trim().slice(0, 60);
  const unit = String(formData.get("unit") ?? "per_sheet");
  const rupees = Number(formData.get("price") ?? 0);
  if (!label || !Number.isFinite(rupees) || rupees < 0) {
    redirect("/partner-desk/prices?error=Check%20the%20service%20details");
  }
  const key = label.toLowerCase().replace(/[^a-z0-9]+/g, "-").slice(0, 30) || `service-${Date.now()}`;
  const { error } = await admin.from("shop_services").upsert(
    {
      shop_id: shopId,
      key,
      label,
      unit,
      price_paise: Math.round(rupees * 100),
      is_active: true,
    },
    { onConflict: "shop_id,key" },
  );
  if (error) redirect(`/partner-desk/prices?error=${encodeURIComponent(friendlyError(error.message))}`);
  await writeAudit({ actorId: userId, action: "shop.service_saved", entity: "shop", entityId: shopId });
  revalidatePath("/partner-desk/prices");
  redirect("/partner-desk/prices?ok=1");
}

export async function toggleServiceAction(serviceId: string, active: boolean) {
  const { shopId } = await requireShop();
  const admin = createAdminClient();
  await admin.from("shop_services").update({ is_active: active }).eq("id", serviceId).eq("shop_id", shopId);
  revalidatePath("/partner-desk/prices");
}

export async function updateOrderStatusAction(orderId: string, nextStatus: string) {
  const { shopId, userId } = await requireShop();
  const order = await assertShopOrder(orderId, shopId);
  if (!order) return { ok: false as const, error: "Order not found for your shop." };

  const allowed = ORDER_TRANSITIONS[order.status] ?? [];
  if (!allowed.includes(nextStatus)) {
    return { ok: false as const, error: `Cannot move an order from ${order.status} to ${nextStatus}.` };
  }

  const admin = createAdminClient();
  const patch: Record<string, unknown> = { status: nextStatus };
  if (nextStatus === "collected" && order.payment_method === "cash_at_store") {
    patch.payment_status = "paid";
  }
  const { error } = await admin.from("orders").update(patch).eq("id", orderId).eq("shop_id", shopId);
  if (error) return { ok: false as const, error: friendlyError(error.message) };

  await writeAudit({
    actorId: userId,
    action: `order.${nextStatus}`,
    entity: "order",
    entityId: orderId,
    meta: { from: order.status, order_number: order.order_number },
  });
  revalidatePath("/partner-desk");
  revalidatePath("/partner-desk/orders");
  revalidatePath(`/partner-desk/orders/${orderId}`);
  revalidatePath(`/dashboard/orders/${orderId}`);
  revalidatePath("/platform-console/orders");
  return { ok: true as const };
}

/** Merchant action: approve and release an order to the print queue. */
export async function startPrintAction(orderId: string) {
  const { shopId, userId } = await requireShop();
  const order = await assertShopOrder(orderId, shopId);
  if (!order) return { ok: false as const, error: "Order not found for your shop." };
  if (!["accepted", "queued", "processing"].includes(order.status)) {
    return { ok: false as const, error: "Accept the order before you send it to print." };
  }
  if (order.payment_method === "online" && order.payment_status !== "paid") {
    return { ok: false as const, error: "Online payment is not verified yet." };
  }

  const admin = createAdminClient();
  const { data: existing } = await admin
    .from("print_jobs")
    .select("id, status")
    .eq("order_id", orderId)
    .in("status", ["queued", "claimed", "downloading", "rendered", "spooled", "printing"])
    .maybeSingle();
  if (existing) return { ok: false as const, error: "A print job for this order is already active." };

  const { error: jobError } = await admin.from("print_jobs").insert({
    order_id: orderId,
    shop_id: shopId,
    status: "queued",
  });
  if (jobError) return { ok: false as const, error: friendlyError(jobError.message) };

  await admin.from("orders").update({ status: "queued" }).eq("id", orderId).eq("shop_id", shopId);
  await writeAudit({ actorId: userId, action: "order.print_queued", entity: "order", entityId: orderId });
  await notifyShopMembers(shopId, {
    kind: "print_queued",
    title: "Print job queued",
    body: `Order ${order.order_number} is waiting for a paired device.`,
    data: { order_id: orderId },
  });
  revalidatePath("/partner-desk/print-queue");
  revalidatePath(`/partner-desk/orders/${orderId}`);
  return { ok: true as const };
}

export async function retryPrintJobAction(jobId: string) {
  const { shopId } = await requireShop();
  const admin = createAdminClient();
  const { data: job } = await admin
    .from("print_jobs")
    .select("id, order_id, status")
    .eq("id", jobId)
    .eq("shop_id", shopId)
    .maybeSingle();
  if (!job || job.status !== "failed") return { ok: false as const, error: "Only failed jobs can be retried." };
  const { error } = await admin
    .from("print_jobs")
    .update({ status: "queued", error: null, device_id: null, claimed_at: null })
    .eq("id", jobId);
  if (error) return { ok: false as const, error: friendlyError(error.message) };
  revalidatePath("/partner-desk/print-queue");
  return { ok: true as const };
}
