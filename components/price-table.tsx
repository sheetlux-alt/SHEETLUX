import { inr, type PriceRule } from "@/lib/types";
import { Badge } from "@/components/ui";

const SIZES = ["A4", "A3", "A5", "Letter"] as const;

export function PriceTable({ rules }: { rules: PriceRule[] }) {
  const active = rules.filter((r) => r.is_active);
  const sizes = SIZES.filter((s) => active.some((r) => r.paper_size === s));

  if (!sizes.length) {
    return (
      <p className="rounded-lg border border-dashed border-line px-4 py-6 text-center text-[13px] text-muted">
        This shop has not published prices yet.
      </p>
    );
  }

  const price = (size: string, colour: string, sides: string) =>
    active.find((r) => r.paper_size === size && r.colour === colour && r.sides === sides)?.price_paise;

  return (
    <div className="space-y-5">
      {sizes.map((size) => (
        <div key={size}>
          <div className="mb-2 flex items-center gap-2">
            <h3 className="text-[13px] font-semibold text-ink">{size}</h3>
            <span className="text-[11px] text-muted">price per printed side</span>
          </div>
          <div className="grid grid-cols-2 gap-2">
            {[
              { colour: "bw", sides: "single", label: "B&W single" },
              { colour: "bw", sides: "double", label: "B&W double" },
              { colour: "colour", sides: "single", label: "Colour single" },
              { colour: "colour", sides: "double", label: "Colour double" },
            ].map((cell) => {
              const value = price(size, cell.colour, cell.sides);
              return (
                <div key={cell.label} className="flex items-center justify-between rounded-lg border border-line px-3 py-2">
                  <span className="text-[12px] text-muted">{cell.label}</span>
                  <span className="text-[13px] font-medium text-ink">{value != null ? inr(value) : "—"}</span>
                </div>
              );
            })}
          </div>
        </div>
      ))}
      <p className="flex items-center gap-2 text-[11.5px] text-muted">
        <Badge tone="neutral">Live</Badge> These prices come from this shop&apos;s account. A new order uses the price at the time it is placed.
      </p>
    </div>
  );
}
