import Link from "next/link";
import { requireShop } from "@/lib/merchant";
import { createClient } from "@/lib/supabase/server";
import { getPlatformSettings } from "@/lib/settings";
import { Card, CardHeader, buttonClass } from "@/components/ui";
import { inr } from "@/lib/types";
import { getSessionUser } from "@/lib/auth";

export const dynamic = "force-dynamic";

export default async function PartnerSettings() {
  const { shopId } = await requireShop();
  const user = await getSessionUser();
  const supabase = await createClient();
  const [{ data: shop }, settings] = await Promise.all([
    supabase.from("shops").select("id, name, slug, operational_status, is_public").eq("id", shopId).maybeSingle(),
    getPlatformSettings(),
  ]);

  return (
    <div className="max-w-3xl">
      <div className="mb-5">
        <p className="mb-1 text-[11px] uppercase tracking-[0.12em] text-muted">Partner desk</p>
        <h1 className="display text-[28px] text-ink">Settings</h1>
      </div>

      <Card>
        <CardHeader title="Platform commission" description="Set by SheetLux. You cannot change this." />
        <div className="space-y-2 px-5 py-4 text-[13px]">
          <p className="flex justify-between"><span className="text-muted">Model</span><span className="capitalize">{settings.commission_type}</span></p>
          <p className="flex justify-between"><span className="text-muted">Percentage</span><span>{settings.commission_percent}%</span></p>
          <p className="flex justify-between"><span className="text-muted">Monthly fee</span><span>{inr(settings.monthly_fee_paise)}</span></p>
          <p className="text-[11.5px] text-muted">
            The rule used for each order is stored with that order. Later changes do not change old orders.
          </p>
        </div>
      </Card>

      <Card className="mt-5">
        <CardHeader title="Account" />
        <div className="space-y-2 px-5 py-4 text-[13px]">
          <p className="flex justify-between"><span className="text-muted">Signed in as</span><span>{user?.email}</span></p>
          <p className="flex justify-between"><span className="text-muted">Shop</span><span>{shop?.name}</span></p>
          <p className="flex justify-between"><span className="text-muted">Status</span><span>{shop?.operational_status}</span></p>
        </div>
      </Card>

      <Card className="mt-5">
        <CardHeader title="Printing agent" description="Connect the Windows agent to this shop" />
        <div className="px-5 py-4">
          <p className="text-[13px] text-muted">
            Pairing codes, device status and printer lists are managed on the devices page.
          </p>
          <Link href="/partner-desk/devices" className={`${buttonClass("secondary")} mt-3`}>Manage devices</Link>
        </div>
      </Card>

      <Card className="mt-5">
        <CardHeader title="Payments" description="Controlled by the platform" />
        <div className="space-y-2 px-5 py-4 text-[13px]">
          <p className="flex justify-between">
            <span className="text-muted">Online payment</span>
            <span>{settings.online_payment_enabled ? "Enabled" : "Disabled"}</span>
          </p>
          <p className="flex justify-between">
            <span className="text-muted">Cash at store</span>
            <span>{settings.cash_at_store_enabled ? "Enabled" : "Disabled"}</span>
          </p>
          <p className="text-[11.5px] text-muted">
            Merchant payouts are settled by SheetLux. This panel tracks your earnings; it does not move money.
          </p>
        </div>
      </Card>
    </div>
  );
}
