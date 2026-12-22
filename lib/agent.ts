import "server-only";
import crypto from "node:crypto";
import { createAdminClient } from "@/lib/supabase/admin";

export type AgentDevice = {
  id: string;
  shop_id: string;
  name: string;
  revoked_at: string | null;
  shop: { name: string; city: string; is_public: boolean } | null;
};

export function newDeviceToken() {
  return `slx_${crypto.randomBytes(32).toString("hex")}`;
}

export function hashToken(token: string) {
  const pepper = process.env.AGENT_TOKEN_PEPPER ?? "";
  return crypto.createHash("sha256").update(`${token}:${pepper}`).digest("hex");
}

/** Resolve a Bearer token to an active device. Returns null when invalid or revoked. */
export async function authenticateAgent(request: Request): Promise<AgentDevice | null> {
  const header = request.headers.get("authorization") ?? "";
  const token = header.startsWith("Bearer ") ? header.slice(7).trim() : "";
  if (!token.startsWith("slx_")) return null;

  const admin = createAdminClient();
  const { data } = await admin
    .from("print_devices")
    .select("id, shop_id, name, revoked_at, shops (name, city, is_public)")
    .eq("token_hash", hashToken(token))
    .maybeSingle();

  if (!data || data.revoked_at) return null;
  return {
    id: data.id,
    shop_id: data.shop_id,
    name: data.name,
    revoked_at: data.revoked_at,
    shop: (data.shops as unknown as AgentDevice["shop"]) ?? null,
  };
}
