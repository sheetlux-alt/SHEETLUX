import type { Metadata } from "next";
import Link from "next/link";
import { ShopCard } from "@/components/shop-card";
import { EmptyState, SectionTitle, buttonClass } from "@/components/ui";
import { listPublicShops } from "@/lib/queries";

export const metadata: Metadata = { title: "Find a print shop" };
export const dynamic = "force-dynamic";

const SERVICES = [
  { value: "", label: "All services" },
  { value: "bw", label: "Black & white" },
  { value: "colour", label: "Colour printing" },
  { value: "binding", label: "Binding" },
  { value: "lamination", label: "Lamination" },
  { value: "scan", label: "Scanning" },
];

export default async function StoresPage({
  searchParams,
}: {
  searchParams: Promise<{ q?: string; service?: string; paper?: string; sort?: string; lat?: string; lng?: string }>;
}) {
  const params = await searchParams;
  const lat = params.lat ? Number(params.lat) : undefined;
  const lng = params.lng ? Number(params.lng) : undefined;

  let shops: Awaited<ReturnType<typeof listPublicShops>> = [];
  let error: string | null = null;
  try {
    shops = await listPublicShops({
      q: params.q,
      service: params.service,
      paper: params.paper,
      sort: params.sort,
      lat: Number.isFinite(lat) ? lat : undefined,
      lng: Number.isFinite(lng) ? lng : undefined,
    });
  } catch (e) {
    error = (e as Error).message;
  }

  const query = new URLSearchParams(
    Object.entries(params).filter(([, v]) => Boolean(v)) as [string, string][],
  ).toString();

  return (
    <div className="shell py-10">
      <SectionTitle
        eyebrow="Marketplace"
        title="Find a print shop"
        description="Every shop below is approved by SheetLux. Prices are published by the shop and update automatically."
      />

      <form method="get" className="mb-8 grid gap-2 sm:grid-cols-[1.4fr_1fr_1fr_auto]">
        <input
          name="q"
          defaultValue={params.q ?? ""}
          placeholder="Shop name, area, city or PIN code"
          className="field"
          aria-label="Search shops"
        />
        <select name="service" defaultValue={params.service ?? ""} className="field" aria-label="Service">
          {SERVICES.map((s) => (
            <option key={s.value} value={s.value}>{s.label}</option>
          ))}
        </select>
        <select name="paper" defaultValue={params.paper ?? ""} className="field" aria-label="Paper size">
          <option value="">Any paper</option>
          <option value="A4">A4</option>
          <option value="A3">A3</option>
          <option value="A5">A5</option>
          <option value="Letter">Letter</option>
        </select>
        <button type="submit" className={buttonClass("primary")}>Apply</button>
        {lat != null && lng != null ? (
          <>
            <input type="hidden" name="lat" value={String(lat)} />
            <input type="hidden" name="lng" value={String(lng)} />
          </>
        ) : null}
      </form>

      <div className="mb-4 flex flex-wrap items-center justify-between gap-3 text-[13px] text-muted">
        <p>{shops.length} {shops.length === 1 ? "shop" : "shops"}</p>
        <div className="flex items-center gap-1">
          <span>Sort:</span>
          <Link href={`/stores?${new URLSearchParams({ ...params, sort: "new" }).toString()}`} className="rounded-md px-2 py-1 hover:bg-[#edeae2]">Newest</Link>
          <Link href={`/stores?${new URLSearchParams({ ...params, sort: "name" }).toString()}`} className="rounded-md px-2 py-1 hover:bg-[#edeae2]">Name</Link>
          {query ? <Link href={`/stores?${query}`} className="rounded-md px-2 py-1 hover:bg-[#edeae2]">Reset</Link> : null}
        </div>
      </div>

      {error ? (
        <div className="card">
          <EmptyState title="Could not load shops" description={error} />
        </div>
      ) : shops.length === 0 ? (
        <div className="card">
          <EmptyState
            title="No shops match these filters"
            description="Try another area or clear the filters. New shops appear here after admin approval."
            action={<Link href="/stores" className={buttonClass("secondary")}>Clear filters</Link>}
          />
        </div>
      ) : (
        <div className="grid gap-4 sm:grid-cols-2 lg:grid-cols-3">
          {shops.map((shop) => {
            const distance = (shop as unknown as { _distance?: number })._distance;
            return <ShopCard key={shop.id} shop={shop} distanceKm={distance} />;
          })}
        </div>
      )}
    </div>
  );
}
