import Link from "next/link";
import { MapPin, Star, Clock } from "lucide-react";
import { Badge } from "@/components/ui";
import { inr, type Shop } from "@/lib/types";
import { minPrice, ratingOf, type ShopWithDetail } from "@/lib/queries";

export function ShopCard({ shop, distanceKm }: { shop: ShopWithDetail; distanceKm?: number | null }) {
  const from = minPrice(shop);
  const rating = ratingOf(shop);
  const open = isOpenNow(shop);

  return (
    <Link
      href={`/stores/${shop.slug}`}
      className="card group flex flex-col overflow-hidden transition hover:border-[#c9c4b7] hover:shadow-card"
    >
      <div className="relative h-[132px] overflow-hidden border-b border-line bg-[#efede6]">
        {shop.cover_url ? (
          // eslint-disable-next-line @next/next/no-img-element
          <img src={shop.cover_url} alt="" className="h-full w-full object-cover transition duration-500 group-hover:scale-[1.02]" />
        ) : (
          <div className="flex h-full items-end justify-between px-5 pb-4">
            <span className="display text-[40px] leading-none text-[#c9c3b4]">{shop.name.slice(0, 2).toUpperCase()}</span>
            <span className="font-mono text-[10px] uppercase tracking-[0.14em] text-[#a9a294]">{shop.city}</span>
          </div>
        )}
        <div className="absolute left-3 top-3 flex gap-1.5">
          <Badge tone={open ? "success" : "neutral"}>{open ? "Open now" : "Closed"}</Badge>
        </div>
      </div>
      <div className="flex flex-1 flex-col p-4">
        <div className="flex items-start justify-between gap-3">
          <h3 className="text-[15px] font-semibold text-ink">{shop.name}</h3>
          {rating ? (
            <span className="flex shrink-0 items-center gap-1 text-[12px] text-muted">
              <Star className="h-3 w-3 fill-[#c58b2a] text-[#c58b2a]" /> {rating.average.toFixed(1)}
            </span>
          ) : null}
        </div>
        <p className="mt-1 flex items-center gap-1.5 text-[12.5px] text-muted">
          <MapPin className="h-3.5 w-3.5 shrink-0" strokeWidth={1.6} />
          <span className="truncate">
            {shop.area ? `${shop.area}, ` : ""}{shop.city} · {shop.pincode}
          </span>
        </p>
        {distanceKm != null && Number.isFinite(distanceKm) ? (
          <p className="mt-1 text-[12px] text-muted">{distanceKm.toFixed(1)} km away</p>
        ) : null}
        <p className="mt-3 line-clamp-2 text-[12.5px] leading-relaxed text-muted">
          {shop.description || "Document printing, copies and finishing services."}
        </p>
        <div className="mt-auto flex items-end justify-between pt-4">
          <div>
            {from != null ? (
              <>
                <p className="text-[10px] uppercase tracking-[0.1em] text-muted">B&W from</p>
                <p className="text-[15px] font-semibold text-ink">{inr(from)}<span className="text-[11px] font-normal text-muted"> / sheet</span></p>
              </>
            ) : (
              <p className="text-[12px] text-muted">Prices not published yet</p>
            )}
          </div>
          <span className="text-[12px] text-muted group-hover:text-ink">View shop →</span>
        </div>
      </div>
    </Link>
  );
}

export function isOpenNow(shop: Pick<Shop, "opening_hours" | "working_days" | "operational_status">) {
  if (shop.operational_status !== "open") return false;
  const now = new Date();
  const day = now.getDay();
  if (Array.isArray(shop.working_days) && shop.working_days.length && !shop.working_days.includes(day)) return false;
  const hours = shop.opening_hours?.[String(day)] as { open?: string; close?: string; closed?: boolean } | undefined;
  if (!hours || hours.closed) return false;
  if (!hours.open || !hours.close) return true;
  const minutes = now.getHours() * 60 + now.getMinutes();
  const [oh, om] = hours.open.split(":").map(Number);
  const [ch, cm] = hours.close.split(":").map(Number);
  return minutes >= oh * 60 + om && minutes <= ch * 60 + cm;
}

export function OpeningHours({ shop }: { shop: Pick<Shop, "opening_hours"> }) {
  const days = ["Sunday", "Monday", "Tuesday", "Wednesday", "Thursday", "Friday", "Saturday"];
  return (
    <div className="space-y-1.5 text-[13px]">
      {days.map((label, index) => {
        const h = shop.opening_hours?.[String(index)] as { open?: string; close?: string; closed?: boolean } | undefined;
        return (
          <div key={label} className="flex justify-between gap-6">
            <span className="text-muted">{label}</span>
            <span className="text-ink">
              {!h || h.closed ? "Closed" : `${h.open ?? "—"} – ${h.close ?? "—"}`}
            </span>
          </div>
        );
      })}
      <p className="flex items-center gap-1.5 pt-2 text-[12px] text-muted">
        <Clock className="h-3.5 w-3.5" strokeWidth={1.6} /> Shop timing follows the owner&apos;s local time
      </p>
    </div>
  );
}
