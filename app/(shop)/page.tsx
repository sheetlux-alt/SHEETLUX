import Link from "next/link";
import { ArrowRight, FileText, Search, ShieldCheck, Timer, Upload } from "lucide-react";
import { ShopCard } from "@/components/shop-card";
import { EmptyState, buttonClass } from "@/components/ui";
import { listPublicShops } from "@/lib/queries";

export const dynamic = "force-dynamic";

export default async function HomePage({
  searchParams,
}: {
  searchParams: Promise<{ q?: string }>;
}) {
  const params = await searchParams;
  const q = params.q?.trim() ?? "";

  let shops: Awaited<ReturnType<typeof listPublicShops>> = [];
  let dbError = false;
  try {
    shops = await listPublicShops({ q: q || undefined });
  } catch {
    dbError = true;
  }
  const featured = shops.slice(0, 6);

  return (
    <>
      <section className="border-b border-line bg-[#f3f1ea]">
        <div className="shell grid gap-12 py-16 lg:grid-cols-[1.15fr_0.85fr] lg:items-center lg:py-24">
          <div>
            <p className="mb-5 inline-flex items-center gap-2 rounded-full border border-line bg-surface px-3 py-1 text-[11px] uppercase tracking-[0.14em] text-muted">
              <span className="h-1.5 w-1.5 rounded-full bg-accent" /> Multi-vendor print marketplace
            </p>
            <h1 className="display max-w-[620px] text-[42px] leading-[1.05] text-ink sm:text-[56px]">
              Printing, without the queue.
            </h1>
            <p className="mt-5 max-w-[520px] text-[15.5px] leading-relaxed text-muted">
              Find a verified print shop near you, compare real prices per sheet, upload your document,
              and collect it when it is ready. Every order is tracked.
            </p>

            <form action="/stores" method="get" className="mt-8 flex max-w-[540px] flex-col gap-2 sm:flex-row">
              <div className="relative flex-1">
                <Search className="pointer-events-none absolute left-3.5 top-1/2 h-4 w-4 -translate-y-1/2 text-muted" strokeWidth={1.7} />
                <input
                  name="q"
                  defaultValue={q}
                  placeholder="Search by area, city or PIN code"
                  className="field h-[46px] pl-10"
                  aria-label="Search print shops by area, city or PIN code"
                />
              </div>
              <button type="submit" className={`${buttonClass("primary")} h-[46px] px-5`}>
                Find shops
              </button>
            </form>

            <div className="mt-8 flex flex-wrap items-center gap-x-6 gap-y-2 text-[12.5px] text-muted">
              <span className="flex items-center gap-1.5"><ShieldCheck className="h-4 w-4" strokeWidth={1.6} /> Admin-approved shops only</span>
              <span className="flex items-center gap-1.5"><Timer className="h-4 w-4" strokeWidth={1.6} /> Live order tracking</span>
            </div>
          </div>

          <div className="relative">
            <div className="card relative mx-auto max-w-[380px] p-5">
              <div className="flex items-center justify-between border-b border-line pb-3">
                <p className="text-[13px] font-medium">Order summary</p>
                <span className="font-mono text-[10px] uppercase tracking-[0.12em] text-muted">Example</span>
              </div>
              <div className="space-y-3 py-4 text-[13px]">
                <div className="flex justify-between"><span className="text-muted">Document</span><span>Project-report.pdf</span></div>
                <div className="flex justify-between"><span className="text-muted">Pages</span><span>42 · double-sided</span></div>
                <div className="flex justify-between"><span className="text-muted">Copies</span><span>2</span></div>
                <div className="flex justify-between"><span className="text-muted">Colour</span><span>Black &amp; white</span></div>
                <div className="flex justify-between"><span className="text-muted">Shop</span><span>Selected by you</span></div>
              </div>
              <div className="border-t border-line pt-3">
                <div className="flex items-baseline justify-between">
                  <span className="text-[12px] text-muted">Total is calculated by the shop</span>
                  <span className="font-mono text-[11px] text-muted">live price</span>
                </div>
              </div>
              <div className="mt-4 rounded-lg border border-dashed border-line bg-paper px-3 py-2.5 text-[11.5px] leading-relaxed text-muted">
                Prices come from each shop&apos;s published price list. The server calculates the final total.
              </div>
            </div>
          </div>
        </div>
      </section>

      <section className="shell py-14">
        <div className="mb-6 flex items-end justify-between gap-4">
          <div>
            <p className="mb-2 text-[11px] font-semibold uppercase tracking-[0.14em] text-accent">
              {q ? `Results for "${q}"` : "Nearby shops"}
            </p>
            <h2 className="display text-[26px] text-ink">
              {q ? "Print shops that match your search" : "Approved print shops on SheetLux"}
            </h2>
          </div>
          <Link href="/stores" className="hidden text-[13px] text-muted hover:text-ink sm:block">
            Browse all shops →
          </Link>
        </div>

        {dbError ? (
          <div className="card">
            <EmptyState
              title="The marketplace is not connected yet"
              description="Add your Supabase URL and anon key to .env.local, then run the migrations. Shops will appear here after an admin approves them."
            />
          </div>
        ) : featured.length === 0 ? (
          <div className="card">
            <EmptyState
              title={q ? "No shops match that search" : "No shops are listed yet"}
              description={
                q
                  ? "Try a nearby area, a different PIN code, or clear the search."
                  : "Shop owners can apply from the partner desk. Approved shops appear here automatically."
              }
              action={<Link href="/partner-desk/apply" className={buttonClass("secondary")}>List your shop</Link>}
            />
          </div>
        ) : (
          <div className="grid gap-4 sm:grid-cols-2 lg:grid-cols-3">
            {featured.map((shop) => (
              <ShopCard key={shop.id} shop={shop} />
            ))}
          </div>
        )}
      </section>

      <section className="border-y border-line bg-surface">
        <div className="shell grid gap-6 py-14 sm:grid-cols-3">
          {[
            { icon: Upload, title: "Upload your document", text: "PDF and image files up to 20 MB. Page counts are checked on the server." },
            { icon: FileText, title: "Configure the print", text: "Colour, sides, paper, layout, copies and page ranges, with prices from the shop you pick." },
            { icon: ShieldCheck, title: "Pay and track", text: "Pay online when enabled, or at the shop. Follow every status change until collection." },
          ].map((item, index) => (
            <div key={item.title}>
              <div className="mb-3 flex h-9 w-9 items-center justify-center rounded-lg border border-line bg-paper">
                <item.icon className="h-4 w-4 text-ink" strokeWidth={1.6} />
              </div>
              <p className="mb-1 font-mono text-[10px] uppercase tracking-[0.12em] text-muted">0{index + 1}</p>
              <h3 className="text-[15px] font-semibold text-ink">{item.title}</h3>
              <p className="mt-1 text-[13px] leading-relaxed text-muted">{item.text}</p>
            </div>
          ))}
        </div>
      </section>

      <section id="how" className="shell grid gap-12 py-16 lg:grid-cols-[0.9fr_1.1fr]">
        <div>
          <p className="mb-3 text-[11px] font-semibold uppercase tracking-[0.14em] text-accent">How SheetLux works</p>
          <h2 className="display text-[30px] leading-tight text-ink">One order, four clear steps.</h2>
          <p className="mt-3 max-w-md text-[14px] leading-relaxed text-muted">
            Each shop sets its own prices. You always see the correct price for the shop you choose before you pay.
            Previously placed orders keep the price they were charged.
          </p>
        </div>
        <div className="divide-y divide-line border-y border-line">
          {[
            ["Discover a shop", "Search by area, city or PIN code. Compare published rates and services."],
            ["Upload and configure", "Choose sides, paper, layout, copies and page ranges. The server computes the quote."],
            ["Place the order", "The shop accepts it, prints it, and updates the status in real time."],
            ["Collect or receive", "Get notified when the order is ready. Your history stays in your account."],
          ].map(([title, text], index) => (
            <div key={title} className="flex gap-5 py-5">
              <span className="font-mono text-[11px] text-muted">0{index + 1}</span>
              <div>
                <h3 className="text-[14.5px] font-semibold text-ink">{title}</h3>
                <p className="mt-1 text-[13px] leading-relaxed text-muted">{text}</p>
              </div>
            </div>
          ))}
        </div>
      </section>

      <section className="shell pb-8">
        <div className="card overflow-hidden">
          <div className="grid items-center gap-8 p-8 sm:p-10 lg:grid-cols-[1fr_auto]">
            <div>
              <p className="mb-2 text-[11px] font-semibold uppercase tracking-[0.14em] text-accent">For shop owners</p>
              <h2 className="display text-[28px] leading-tight text-ink">Run your Xerox shop from one desk.</h2>
              <p className="mt-2 max-w-xl text-[13.5px] leading-relaxed text-muted">
                Apply once. After SheetLux approves your shop, publish your own prices, accept orders,
                connect the Windows printing agent, and follow your earnings and commission.
              </p>
            </div>
            <Link href="/partner-desk/apply" className={buttonClass("primary")}>
              Apply as a shop <ArrowRight className="h-4 w-4" strokeWidth={1.6} />
            </Link>
          </div>
        </div>
      </section>
    </>
  );
}
