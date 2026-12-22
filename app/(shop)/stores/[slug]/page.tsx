import type { Metadata } from "next";
import Link from "next/link";
import { notFound } from "next/navigation";
import { MapPin, Phone, Mail, Star, ArrowRight } from "lucide-react";
import { getShopBySlug, minPrice, ratingOf } from "@/lib/queries";
import { OpeningHours, isOpenNow } from "@/components/shop-card";
import { PriceTable } from "@/components/price-table";
import { Badge, Card, buttonClass } from "@/components/ui";
import { inr } from "@/lib/types";

export const dynamic = "force-dynamic";

export async function generateMetadata({
  params,
}: {
  params: Promise<{ slug: string }>;
}): Promise<Metadata> {
  const { slug } = await params;
  try {
    const shop = await getShopBySlug(slug);
    if (!shop) return { title: "Shop not found" };
    return {
      title: `${shop.name} — Print shop in ${shop.city}`,
      description: shop.description ?? `Print documents at ${shop.name} in ${shop.city}. View live prices and place an order on SheetLux.`,
    };
  } catch {
    return { title: "Print shop" };
  }
}

export default async function ShopPage({ params }: { params: Promise<{ slug: string }> }) {
  const { slug } = await params;
  const shop = await getShopBySlug(slug);
  if (!shop) notFound();

  const rating = ratingOf(shop);
  const from = minPrice(shop);
  const open = isOpenNow(shop);
  const services = shop.shop_services?.filter((s) => s.is_active) ?? [];

  return (
    <div>
      <div className="relative h-[220px] overflow-hidden border-b border-line bg-[#e9e6dd] sm:h-[260px]">
        {shop.cover_url ? (
          // eslint-disable-next-line @next/next/no-img-element
          <img src={shop.cover_url} alt="" className="h-full w-full object-cover" />
        ) : (
          <div className="shell flex h-full items-end pb-8">
            <span className="display text-[88px] leading-none text-[#cfc9ba]">{shop.name.slice(0, 2).toUpperCase()}</span>
          </div>
        )}
      </div>

      <div className="shell -mt-12 pb-10">
        <div className="grid gap-8 lg:grid-cols-[1.6fr_1fr]">
          <div>
            <Card className="p-6">
              <div className="flex flex-wrap items-start justify-between gap-4">
                <div className="flex gap-4">
                  <div className="flex h-14 w-14 shrink-0 items-center justify-center overflow-hidden rounded-xl border border-line bg-paper">
                    {shop.logo_url ? (
                      // eslint-disable-next-line @next/next/no-img-element
                      <img src={shop.logo_url} alt="" className="h-full w-full object-cover" />
                    ) : (
                      <span className="display text-[22px] text-[#a9a294]">{shop.name.slice(0, 1)}</span>
                    )}
                  </div>
                  <div>
                    <div className="mb-1.5 flex flex-wrap items-center gap-2">
                      <h1 className="text-[24px] font-semibold tracking-tight text-ink">{shop.name}</h1>
                      <Badge tone={open ? "success" : "neutral"}>{open ? "Open now" : "Closed"}</Badge>
                    </div>
                    <p className="flex items-center gap-1.5 text-[13px] text-muted">
                      <MapPin className="h-3.5 w-3.5" strokeWidth={1.6} />
                      {shop.address_line}, {shop.area ? `${shop.area}, ` : ""}{shop.city} {shop.pincode}
                    </p>
                    {rating ? (
                      <p className="mt-1.5 flex items-center gap-1.5 text-[12.5px] text-muted">
                        <Star className="h-3.5 w-3.5 fill-[#c58b2a] text-[#c58b2a]" />
                        {rating.average.toFixed(1)} from {rating.count} {rating.count === 1 ? "review" : "reviews"}
                      </p>
                    ) : (
                      <p className="mt-1.5 text-[12px] text-muted">No reviews yet</p>
                    )}
                  </div>
                </div>
                <Link href={`/stores/${shop.slug}/order`} className={buttonClass("primary")}>
                  Start an order <ArrowRight className="h-4 w-4" strokeWidth={1.6} />
                </Link>
              </div>

              <p className="mt-5 max-w-2xl text-[14px] leading-relaxed text-muted">
                {shop.description ?? "Document printing, copies and finishing services. Upload your file, choose the settings, and collect when ready."}
              </p>

              <div className="mt-5 flex flex-wrap gap-x-6 gap-y-2 text-[13px] text-muted">
                {shop.contact_phone ? (
                  <a href={`tel:${shop.contact_phone}`} className="flex items-center gap-1.5 hover:text-ink">
                    <Phone className="h-3.5 w-3.5" strokeWidth={1.6} /> {shop.contact_phone}
                  </a>
                ) : null}
                {shop.contact_email ? (
                  <a href={`mailto:${shop.contact_email}`} className="flex items-center gap-1.5 hover:text-ink">
                    <Mail className="h-3.5 w-3.5" strokeWidth={1.6} /> {shop.contact_email}
                  </a>
                ) : null}
                {shop.latitude != null && shop.longitude != null ? (
                  <a
                    href={`https://www.google.com/maps?q=${shop.latitude},${shop.longitude}`}
                    target="_blank"
                    rel="noreferrer"
                    className="flex items-center gap-1.5 hover:text-ink"
                  >
                    <MapPin className="h-3.5 w-3.5" strokeWidth={1.6} /> Open in Maps
                  </a>
                ) : null}
              </div>
            </Card>

            <Card className="mt-5 p-6">
              <div className="mb-4 flex items-end justify-between">
                <div>
                  <h2 className="text-[16px] font-semibold text-ink">Printing prices</h2>
                  <p className="text-[12.5px] text-muted">Published by the shop</p>
                </div>
                {from != null ? (
                  <p className="text-[13px] text-muted">From <span className="font-semibold text-ink">{inr(from)}</span></p>
                ) : null}
              </div>
              <PriceTable rules={shop.shop_price_rules ?? []} />
            </Card>

            <Card className="mt-5 p-6">
              <h2 className="mb-3 text-[16px] font-semibold text-ink">Services at this shop</h2>
              {services.length ? (
                <div className="grid gap-2 sm:grid-cols-2">
                  {services.map((s) => (
                    <div key={s.id} className="flex items-center justify-between rounded-lg border border-line px-3 py-2.5">
                      <div>
                        <p className="text-[13px] font-medium text-ink">{s.label}</p>
                        <p className="text-[11px] text-muted">{s.unit.replace(/_/g, " ")}</p>
                      </div>
                      <p className="text-[13px] text-ink">{inr(s.price_paise)}</p>
                    </div>
                  ))}
                </div>
              ) : (
                <p className="text-[13px] text-muted">This shop has not listed additional services.</p>
              )}
            </Card>
          </div>

          <aside className="space-y-5">
            <Card className="p-5">
              <h2 className="mb-3 text-[15px] font-semibold text-ink">Opening hours</h2>
              <OpeningHours shop={shop} />
            </Card>
            <Card className="p-5">
              <h2 className="mb-2 text-[15px] font-semibold text-ink">Before you order</h2>
              <ul className="space-y-2 text-[13px] leading-relaxed text-muted">
                <li>· PDF and image files up to 20 MB per file.</li>
                <li>· Page counts are verified on the server.</li>
                <li>· You can pay online or at the shop, when the platform enables it.</li>
                <li>· The shop may contact you about large jobs.</li>
              </ul>
              <Link href={`/stores/${shop.slug}/order`} className={`${buttonClass("secondary")} mt-4 w-full`}>
                Upload and configure
              </Link>
            </Card>
          </aside>
        </div>
      </div>
    </div>
  );
}
