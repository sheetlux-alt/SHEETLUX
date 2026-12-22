import { requireShop } from "@/lib/merchant";
import { createClient } from "@/lib/supabase/server";
import { Alert, Card, CardHeader, buttonClass } from "@/components/ui";
import { updateShopProfileAction } from "@/app/actions/merchant";

export const dynamic = "force-dynamic";

export default async function ShopProfilePage({
  searchParams,
}: {
  searchParams: Promise<{ ok?: string; error?: string }>;
}) {
  const { ok, error } = await searchParams;
  const { shopId } = await requireShop();
  const supabase = await createClient();

  const { data: shop } = await supabase.from("shops").select("*").eq("id", shopId).maybeSingle();
  if (!shop) return null;

  return (
    <div className="max-w-3xl">
      <div className="mb-5">
        <p className="mb-1 text-[11px] uppercase tracking-[0.12em] text-muted">Partner desk</p>
        <h1 className="display text-[28px] text-ink">Store profile</h1>
        <p className="text-[13px] text-muted">Changes appear in the marketplace after you save.</p>
      </div>

      {ok ? <div className="mb-4"><Alert tone="success">Store profile saved.</Alert></div> : null}
      {error ? <div className="mb-4"><Alert tone="danger">{error}</Alert></div> : null}

      <form action={updateShopProfileAction}>
        <Card>
          <CardHeader title="Shop details" action={<button type="submit" className={buttonClass("primary")}>Save</button>} />
          <div className="grid gap-4 px-5 py-5 sm:grid-cols-2">
            <div className="sm:col-span-2">
              <label className="label" htmlFor="name">Shop name</label>
              <input id="name" name="name" required defaultValue={shop.name} className="field" />
            </div>
            <div>
              <label className="label" htmlFor="contact_phone">Phone</label>
              <input id="contact_phone" name="contact_phone" defaultValue={shop.contact_phone ?? ""} className="field" />
            </div>
            <div>
              <label className="label" htmlFor="contact_email">Email</label>
              <input id="contact_email" name="contact_email" type="email" defaultValue={shop.contact_email ?? ""} className="field" />
            </div>
            <div className="sm:col-span-2">
              <label className="label" htmlFor="description">Description</label>
              <textarea id="description" name="description" rows={4} defaultValue={shop.description ?? ""} className="field" />
            </div>
            <div className="sm:col-span-2">
              <label className="label" htmlFor="address_line">Address</label>
              <input id="address_line" name="address_line" required defaultValue={shop.address_line} className="field" />
            </div>
            <div>
              <label className="label" htmlFor="area">Area</label>
              <input id="area" name="area" defaultValue={shop.area ?? ""} className="field" />
            </div>
            <div>
              <label className="label" htmlFor="city">City</label>
              <input id="city" name="city" required defaultValue={shop.city} className="field" />
            </div>
            <div>
              <label className="label" htmlFor="pincode">PIN code</label>
              <input id="pincode" name="pincode" required defaultValue={shop.pincode} className="field" />
            </div>
            <div>
              <label className="label" htmlFor="operational_status">Operational status</label>
              <select id="operational_status" name="operational_status" defaultValue={shop.operational_status} className="field">
                <option value="open">Open for orders</option>
                <option value="paused">Paused</option>
                <option value="closed">Closed</option>
              </select>
            </div>
          </div>
        </Card>
      </form>

      <Card className="mt-5">
        <CardHeader title="Marketplace listing" />
        <div className="space-y-2 px-5 py-4 text-[13px]">
          <p className="flex justify-between"><span className="text-muted">Public URL</span><span className="font-mono text-[12px]">/stores/{shop.slug}</span></p>
          <p className="flex justify-between"><span className="text-muted">Approved</span><span>{shop.is_public ? "Yes" : "No"}</span></p>
          <p className="text-[11.5px] text-muted">
            Name, address and status can be changed here. Admin-controlled settings and commission are read-only.
          </p>
        </div>
      </Card>
    </div>
  );
}
