import "server-only";
import { createClient } from "@/lib/supabase/server";
import { createAdminClient } from "@/lib/supabase/admin";
import type { PlatformFlags } from "@/lib/types";

const FALLBACK: PlatformFlags = {
  maintenance_mode: false,
  online_payment_enabled: false,
  cash_at_store_enabled: false,
  support_email: "support@sheetlux.in",
};

/** Safe public flags used by the storefront and checkout. */
export async function getPublicFlags(): Promise<PlatformFlags> {
  try {
    const supabase = await createClient();
    const { data } = await supabase
      .from("public_platform_flags")
      .select("maintenance_mode, online_payment_enabled, cash_at_store_enabled, support_email")
      .maybeSingle();
    return (data as PlatformFlags | null) ?? FALLBACK;
  } catch {
    return FALLBACK;
  }
}

export type PlatformSettings = PlatformFlags & {
  commission_type: "percentage" | "fixed" | "hybrid";
  commission_percent: number;
  monthly_fee_paise: number;
  updated_at: string | null;
};

/** Full settings. Service role only, call after verifying admin rights. */
export async function getPlatformSettings(): Promise<PlatformSettings> {
  const admin = createAdminClient();
  const { data } = await admin.from("platform_settings").select("*").eq("id", true).maybeSingle();
  return {
    ...FALLBACK,
    maintenance_mode: data?.maintenance_mode ?? false,
    online_payment_enabled: data?.online_payment_enabled ?? false,
    cash_at_store_enabled: data?.cash_at_store_enabled ?? true,
    support_email: data?.support_email ?? FALLBACK.support_email,
    commission_type: data?.commission_type ?? "percentage",
    commission_percent: Number(data?.commission_percent ?? 5),
    monthly_fee_paise: Number(data?.monthly_fee_paise ?? 0),
    updated_at: data?.updated_at ?? null,
  };
}
