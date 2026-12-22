import "server-only";
import { cache } from "react";
import { notFound, redirect } from "next/navigation";
import { createClient } from "@/lib/supabase/server";
import type { AppRole } from "@/lib/types";

export const getSessionUser = cache(async () => {
  const supabase = await createClient();
  const {
    data: { user },
  } = await supabase.auth.getUser();
  return user;
});

export const getRoles = cache(async (): Promise<AppRole[]> => {
  const user = await getSessionUser();
  if (!user) return [];
  const supabase = await createClient();
  const { data } = await supabase.from("user_roles").select("role").eq("user_id", user.id);
  return (data ?? []).map((r) => r.role as AppRole);
});

export async function requireUser(next = "/dashboard") {
  const user = await getSessionUser();
  if (!user) redirect(`/login?next=${encodeURIComponent(next)}`);
  return user;
}

export async function requireAdmin() {
  const user = await requireUser("/platform-console");
  const roles = await getRoles();
  // A non-admin gets a 404 so the console does not advertise its existence.
  if (!roles.includes("admin")) notFound();
  return user;
}

export type MerchantState = {
  userId: string | null;
  application:
    | (Record<string, unknown> & {
        id: string;
        status: "pending" | "needs_info" | "approved" | "rejected" | "suspended";
        rejected_reason: string | null;
        store_name: string;
      })
    | null;
  shop:
    | (Record<string, unknown> & {
        id: string;
        name: string;
        slug: string;
        city: string;
        is_public: boolean;
        operational_status: string;
      })
    | null;
};

export const getMerchantState = cache(async (): Promise<MerchantState> => {
  const user = await getSessionUser();
  if (!user) return { userId: null, application: null, shop: null };
  const supabase = await createClient();

  const [{ data: application }, { data: membership }] = await Promise.all([
    supabase
      .from("merchant_applications")
      .select("*")
      .eq("user_id", user.id)
      .order("created_at", { ascending: false })
      .limit(1)
      .maybeSingle(),
    supabase
      .from("shop_members")
      .select("shop_id, shops (id, name, slug, city, is_public, operational_status)")
      .eq("user_id", user.id)
      .limit(1)
      .maybeSingle(),
  ]);

  const shop = (membership as { shops?: MerchantState["shop"] } | null)?.shops ?? null;
  return { userId: user.id, application: application ?? null, shop };
});

export function isApprovedMerchant(state: MerchantState) {
  return Boolean(state.shop && state.application?.status === "approved");
}
