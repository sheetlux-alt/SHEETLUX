import type { Metadata } from "next";
import Link from "next/link";
import { notFound, redirect } from "next/navigation";
import { getShopBySlug } from "@/lib/queries";
import { getSessionUser } from "@/lib/auth";
import { getPublicFlags } from "@/lib/settings";
import { OrderBuilder } from "@/components/order-builder";
import { Alert, buttonClass } from "@/components/ui";

export const metadata: Metadata = { title: "Configure your print", robots: { index: false } };
export const dynamic = "force-dynamic";

export default async function OrderPage({
  params,
  searchParams,
}: {
  params: Promise<{ slug: string }>;
  searchParams: Promise<{ from?: string }>;
}) {
  const { slug } = await params;
  await searchParams;
  const shop = await getShopBySlug(slug);
  if (!shop) notFound();

  const user = await getSessionUser();
  if (!user) redirect(`/login?next=${encodeURIComponent(`/stores/${slug}/order`)}`);

  const flags = await getPublicFlags();

  if (flags.maintenance_mode) {
    return (
      <div className="shell max-w-xl py-16">
        <Alert tone="warning">
          Ordering is paused while SheetLux performs maintenance. Your saved orders are safe. Please try again later.
        </Alert>
        <Link href="/stores" className={`${buttonClass("secondary")} mt-4`}>Back to shops</Link>
      </div>
    );
  }

  return (
    <div className="shell py-8">
      <div className="mb-6 flex flex-wrap items-center justify-between gap-3">
        <div>
          <p className="mb-1 text-[11px] uppercase tracking-[0.12em] text-muted">New order</p>
          <h1 className="display text-[26px] text-ink">{shop.name}</h1>
          <p className="text-[13px] text-muted">
            {shop.area ? `${shop.area}, ` : ""}{shop.city} · {shop.pincode}
          </p>
        </div>
        <Link href={`/stores/${shop.slug}`} className="text-[13px] text-muted hover:text-ink">
          ← Back to shop
        </Link>
      </div>

      <OrderBuilder
        shop={{
          id: shop.id,
          slug: shop.slug,
          name: shop.name,
          paperSizes: shop.paper_sizes ?? ["A4"],
          priceRules: shop.shop_price_rules?.filter((r) => r.is_active) ?? [],
          services: shop.shop_services?.filter((s) => s.is_active) ?? [],
        }}
        flags={flags}
      />
    </div>
  );
}
