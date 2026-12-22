"use server";

import { revalidatePath } from "next/cache";
import { PDFDocument } from "pdf-lib";
import { createClient } from "@/lib/supabase/server";
import { createAdminClient } from "@/lib/supabase/admin";
import { getPublicFlags } from "@/lib/settings";
import { friendlyError } from "@/lib/format";
import { quoteSchema } from "@/lib/validators";
import { isCashfreeConfigured, createCashfreeOrder, cashfreeMode } from "@/lib/payments/cashfree";
import type { PaymentMethod, Quote } from "@/lib/types";

export type QuoteResult = { ok: true; quote: Quote } | { ok: false; error: string };

export async function quoteOrderAction(input: unknown): Promise<QuoteResult> {
  const parsed = quoteSchema.safeParse(input);
  if (!parsed.success) return { ok: false, error: "Check the print settings and try again." };

  const supabase = await createClient();
  const { data, error } = await supabase.rpc("quote_print_order", {
    p_shop_id: parsed.data.shopId,
    p_items: parsed.data.items,
    p_services: parsed.data.services,
  });
  if (error) return { ok: false, error: friendlyError(error.message) };
  return { ok: true, quote: data as Quote };
}

export type PlaceOrderResult =
  | {
      ok: true;
      orderId: string;
      orderNumber: string;
      totalPaise: number;
      checkout: {
        paymentSessionId: string;
        providerOrderId: string;
        amount: number;
        orderNumber: string;
        mode: "sandbox" | "production";
      } | null;
    }
  | { ok: false; error: string };

const MAX_BYTES = 20 * 1024 * 1024;
const ALLOWED: Record<string, string> = {
  "application/pdf": "pdf",
  "image/jpeg": "jpg",
  "image/png": "png",
};

function matchesSignature(bytes: Uint8Array, mime: string) {
  if (mime === "application/pdf") {
    return bytes[0] === 0x25 && bytes[1] === 0x50 && bytes[2] === 0x44 && bytes[3] === 0x46; // %PDF
  }
  if (mime === "image/jpeg") return bytes[0] === 0xff && bytes[1] === 0xd8 && bytes[2] === 0xff;
  if (mime === "image/png") {
    return bytes[0] === 0x89 && bytes[1] === 0x50 && bytes[2] === 0x4e && bytes[3] === 0x47;
  }
  return false;
}

async function pageCountOf(bytes: Uint8Array, mime: string) {
  if (mime !== "application/pdf") return 1;
  try {
    const doc = await PDFDocument.load(bytes, { ignoreEncryption: true, updateMetadata: false });
    return doc.getPageCount();
  } catch {
    return null;
  }
}

export async function placeOrderAction(formData: FormData): Promise<PlaceOrderResult> {
  const supabase = await createClient();
  const {
    data: { user },
  } = await supabase.auth.getUser();
  if (!user) return { ok: false, error: "Sign in to place an order." };

  const flags = await getPublicFlags();
  if (flags.maintenance_mode) return { ok: false, error: "Ordering is paused for maintenance. Please try later." };

  const shopId = String(formData.get("shopId") ?? "");
  const paymentMethod = String(formData.get("paymentMethod") ?? "") as PaymentMethod;
  const notes = String(formData.get("notes") ?? "").slice(0, 1000);
  const configs = JSON.parse(String(formData.get("configs") ?? "[]")) as Array<Record<string, unknown>>;
  const services = JSON.parse(String(formData.get("services") ?? "[]")) as Array<{ id: string; qty: number }>;
  const files = formData.getAll("files").filter((f): f is File => f instanceof File);

  if (!shopId || !files.length) return { ok: false, error: "Add at least one document." };
  if (files.length !== configs.length) return { ok: false, error: "A document is missing its print settings." };
  if (paymentMethod === "online" && !flags.online_payment_enabled) {
    return { ok: false, error: "Online payment is currently turned off." };
  }
  if (paymentMethod === "cash_at_store" && !flags.cash_at_store_enabled) {
    return { ok: false, error: "Cash at store is currently turned off." };
  }

  const admin = createAdminClient();
  const uploaded: string[] = [];

  try {
    const items: Array<Record<string, unknown>> = [];
    const fileRows: Array<Record<string, unknown>> = [];

    for (let index = 0; index < files.length; index += 1) {
      const file = files[index];
      const config = configs[index];
      const mime = file.type;
      if (!ALLOWED[mime]) return { ok: false, error: `${file.name}: only PDF, JPG and PNG are supported.` };
      if (file.size > MAX_BYTES) return { ok: false, error: `${file.name} is larger than 20 MB.` };
      if (file.size === 0) return { ok: false, error: `${file.name} is empty.` };

      const bytes = new Uint8Array(await file.arrayBuffer());
      if (!matchesSignature(bytes, mime)) return { ok: false, error: `${file.name} is not a valid ${mime} file.` };
      const pageCount = await pageCountOf(bytes, mime);
      if (!pageCount) return { ok: false, error: `${file.name} could not be read. Export the PDF again and retry.` };

      const path = `${user.id}/${crypto.randomUUID()}.${ALLOWED[mime]}`;
      const { error: uploadError } = await admin.storage
        .from("documents")
        .upload(path, new Blob([bytes], { type: mime }), {
          contentType: mime,
          upsert: false,
          cacheControl: "3600",
        });
      if (uploadError) throw new Error(uploadError.message);
      uploaded.push(path);

      const selected = Math.min(Number(config.selected_pages) || pageCount, pageCount);
      const copies = Math.max(1, Math.min(Number(config.copies) || 1, 1000));

      items.push({
        file_name: file.name.slice(0, 200),
        page_count: pageCount,
        selected_pages: selected,
        copies,
        paper_size: String(config.paper_size ?? "A4"),
        colour: String(config.colour ?? "bw"),
        sides: String(config.sides ?? "single"),
        page_layout: Number(config.page_layout ?? 1),
        orientation: String(config.orientation ?? "portrait"),
      });
      fileRows.push({
        storage_path: path,
        file_name: file.name.slice(0, 200),
        size_bytes: file.size,
        mime_type: mime,
        page_count: pageCount,
      });
    }

    const { data, error } = await supabase.rpc("create_print_order", {
      p_shop_id: shopId,
      p_items: items,
      p_services: services,
      p_files: fileRows,
      p_payment_method: paymentMethod,
      p_notes: notes || null,
    });
    if (error) throw new Error(error.message);

    const result = data as { order_id: string; order_number: string; total_paise: number };

    let checkout: {
      paymentSessionId: string;
      providerOrderId: string;
      amount: number;
      orderNumber: string;
      mode: "sandbox" | "production";
    } | null = null;
    if (paymentMethod === "online") {
      if (!isCashfreeConfigured()) {
        throw new Error("CASHFREE_NOT_CONFIGURED");
      }
      const { data: profile } = await admin
        .from("profiles")
        .select("full_name, phone")
        .eq("id", user.id)
        .maybeSingle();
      const phoneDigits = String(profile?.phone ?? "").replace(/\D/g, "").slice(-10);
      const siteUrl = (process.env.NEXT_PUBLIC_SITE_URL ?? "http://localhost:3000").replace(/\/$/, "");
      const providerOrderId = `sl_${result.order_id.replace(/-/g, "").slice(0, 20)}_${Date.now().toString(36)}`;
      const cfOrder = await createCashfreeOrder({
        providerOrderId,
        amountPaise: result.total_paise,
        receipt: result.order_number,
        returnUrl: `${siteUrl}/dashboard/orders/${result.order_id}`,
        customer: {
          id: user.id.replace(/-/g, ""),
          name: profile?.full_name ?? (user.user_metadata?.full_name as string | undefined) ?? null,
          email: user.email ?? null,
          phone: phoneDigits.length >= 10 ? phoneDigits : null,
        },
      });
      const { error: paymentError } = await admin.from("payments").insert({
        order_id: result.order_id,
        provider: "cashfree",
        provider_order_id: cfOrder.order_id,
        amount_paise: result.total_paise,
        status: "pending",
        receipt: result.order_number,
        raw: { cf_order_id: cfOrder.cf_order_id },
      });
      if (paymentError) throw new Error(paymentError.message);
      checkout = {
        paymentSessionId: cfOrder.payment_session_id,
        providerOrderId: cfOrder.order_id,
        amount: result.total_paise,
        orderNumber: result.order_number,
        mode: cashfreeMode(),
      };
    }

    revalidatePath("/dashboard");
    revalidatePath("/dashboard/orders");
    revalidatePath("/partner-desk/orders");
    revalidatePath("/platform-console/orders");

    return {
      ok: true,
      orderId: result.order_id,
      orderNumber: result.order_number,
      totalPaise: result.total_paise,
      checkout,
    };
  } catch (error) {
    if (uploaded.length) {
      await admin.storage.from("documents").remove(uploaded);
    }
    return { ok: false, error: friendlyError((error as Error).message) };
  }
}

export async function cancelOrderAction(orderId: string) {
  const supabase = await createClient();
  const {
    data: { user },
  } = await supabase.auth.getUser();
  if (!user) return { ok: false as const, error: "Sign in first." };

  const { data: order } = await supabase
    .from("orders")
    .select("id, buyer_id, status, payment_status")
    .eq("id", orderId)
    .maybeSingle();

  if (!order || order.buyer_id !== user.id) return { ok: false as const, error: "Order not found." };
  if (order.status !== "pending") {
    return { ok: false as const, error: "The shop has already accepted this order. Contact the shop to cancel." };
  }

  // Orders are read-only to browser roles. The ownership check above is the
  // authorisation for this write, which runs with the service role.
  const admin = createAdminClient();
  const { error } = await admin
    .from("orders")
    .update({ status: "cancelled" })
    .eq("id", orderId)
    .eq("buyer_id", user.id);
  if (error) return { ok: false as const, error: friendlyError(error.message) };
  revalidatePath("/dashboard/orders");
  revalidatePath(`/dashboard/orders/${orderId}`);
  return { ok: true as const };
}
