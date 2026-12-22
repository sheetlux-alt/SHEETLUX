import { requireShop } from "@/lib/merchant";
import { createClient } from "@/lib/supabase/server";
import { Alert, Card, CardHeader, buttonClass } from "@/components/ui";
import { savePricesAction, saveServiceAction } from "@/app/actions/merchant";
import { ServiceToggle } from "@/components/service-toggle";
import { inr, type PriceRule, type ShopService } from "@/lib/types";

export const dynamic = "force-dynamic";

const SIZES = ["A4", "A3", "A5", "Letter"] as const;
const COLOURS = [
  { key: "bw", label: "Black & white" },
  { key: "colour", label: "Colour" },
] as const;
const SIDES = [
  { key: "single", label: "Single-sided" },
  { key: "double", label: "Double-sided" },
] as const;

export default async function PricesPage({
  searchParams,
}: {
  searchParams: Promise<{ ok?: string; error?: string }>;
}) {
  const { ok, error } = await searchParams;
  const { shopId } = await requireShop();
  const supabase = await createClient();

  const [{ data: rules }, { data: services }] = await Promise.all([
    supabase.from("shop_price_rules").select("*").eq("shop_id", shopId),
    supabase.from("shop_services").select("*").eq("shop_id", shopId).order("label"),
  ]);

  const byKey = new Map(
    ((rules ?? []) as PriceRule[]).map((r) => [`${r.paper_size}_${r.colour}_${r.sides}`, r]),
  );

  return (
    <div>
      <div className="mb-5">
        <p className="mb-1 text-[11px] uppercase tracking-[0.12em] text-muted">Partner desk</p>
        <h1 className="display text-[28px] text-ink">Printing prices</h1>
        <p className="text-[13px] text-muted">
          These prices are used by the buyer marketplace immediately after you save.
        </p>
      </div>

      {ok ? <div className="mb-4"><Alert tone="success">Prices saved.</Alert></div> : null}
      {error ? <div className="mb-4"><Alert tone="danger">{error}</Alert></div> : null}

      <form action={savePricesAction}>
        <Card>
          <CardHeader
            title="Price per printed side"
            description="Enter rupees. Leave a row empty to hide that option."
            action={<button type="submit" className={buttonClass("primary")}>Save prices</button>}
          />
          <div className="space-y-6 px-5 py-5">
            {SIZES.map((size) => (
              <div key={size}>
                <h2 className="mb-2 text-[13px] font-semibold text-ink">{size}</h2>
                <div className="grid gap-2 sm:grid-cols-2">
                  {COLOURS.map((colour) =>
                    SIDES.map((side) => {
                      const key = `${size}_${colour.key}_${side.key}`;
                      const rule = byKey.get(key);
                      return (
                        <div key={key} className="flex items-center gap-2 rounded-lg border border-line px-3 py-2">
                          <div className="flex-1">
                            <p className="text-[12px] text-ink">{colour.label} · {side.label}</p>
                            <p className="text-[10.5px] text-muted">{rule ? inr(rule.price_paise) + " current" : "Not offered"}</p>
                          </div>
                          <div className="flex items-center gap-2">
                            <span className="text-[12px] text-muted">₹</span>
                            <input
                              name={`price_${key}`}
                              type="number"
                              min={0}
                              max={1000}
                              step="0.5"
                              defaultValue={rule ? (Number(rule.price_paise) / 100).toString() : ""}
                              className="field w-[74px] py-1.5"
                              aria-label={`${size} ${colour.label} ${side.label} price`}
                            />
                            <input
                              type="checkbox"
                              name={`active_${key}`}
                              defaultChecked={rule ? rule.is_active : false}
                              className="h-3.5 w-3.5 accent-[#123d32]"
                              aria-label={`${size} ${colour.label} ${side.label} active`}
                            />
                          </div>
                        </div>
                      );
                    }),
                  )}
                </div>
              </div>
            ))}
          </div>
        </Card>
      </form>

      <Card className="mt-5">
        <CardHeader title="Finishing services" description="Charged per sheet, per copy or per order" />
        <div className="divide-y divide-line">
          {!services?.length ? (
            <p className="px-5 py-4 text-[13px] text-muted">No services yet.</p>
          ) : (
            (services as ShopService[]).map((service) => (
              <div key={service.id} className="flex items-center justify-between gap-3 px-5 py-3">
                <div>
                  <p className="text-[13px] font-medium text-ink">{service.label}</p>
                  <p className="text-[11.5px] text-muted">
                    {inr(service.price_paise)} · {service.unit.replace(/_/g, " ")}
                  </p>
                </div>
                <ServiceToggle serviceId={service.id} active={service.is_active} />
              </div>
            ))
          )}
        </div>
        <form action={saveServiceAction} className="grid gap-3 border-t border-line px-5 py-4 sm:grid-cols-[1.4fr_1fr_1fr_auto]">
          <input name="label" placeholder="Service name" className="field" required maxLength={60} />
          <select name="unit" className="field" aria-label="Charge unit">
            <option value="per_sheet">Per sheet</option>
            <option value="per_copy">Per copy</option>
            <option value="per_order">Per order</option>
          </select>
          <input name="price" type="number" min={0} step="0.5" placeholder="Price ₹" className="field" required />
          <button type="submit" className={buttonClass("secondary")}>Add</button>
        </form>
      </Card>
    </div>
  );
}
