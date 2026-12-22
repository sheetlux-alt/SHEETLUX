import "server-only";
import { cache } from "react";
import { redirect } from "next/navigation";
import { createClient } from "@/lib/supabase/server";
import { getMerchantState, requireUser } from "@/lib/auth";

export const requireShop = cache(async () => {
  await requireUser("/partner-desk");
  const state = await getMerchantState();
  if (!state.shop) redirect("/partner-desk/apply");
  if (state.application?.status !== "approved") redirect("/partner-desk/status");
  return { userId: state.userId!, shopId: state.shop.id, shop: state.shop };
});

export async function assertShopOrder(orderId: string, shopId: string) {
  const supabase = await createClient();
  const { data } = await supabase
    .from("orders")
    .select("id, shop_id, status, payment_method, payment_status, order_number, buyer_id")
    .eq("id", orderId)
    .eq("shop_id", shopId)
    .maybeSingle();
  return data;
}

export const ORDER_TRANSITIONS: Record<string, string[]> = {
  pending: ["accepted", "rejected", "cancelled"],
  accepted: ["queued", "cancelled"],
  queued: ["processing", "cancelled"],
  processing: ["printing"],
  printing: ["completed"],
  completed: ["ready_for_collection"],
  ready_for_collection: ["collected"],
};
