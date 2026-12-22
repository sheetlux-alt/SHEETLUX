"use client";

import { useEffect, useMemo, useRef, useState, useTransition } from "react";
import { useRouter } from "next/navigation";
import { FileText, Trash2, Upload, Lock, Check } from "lucide-react";
import { Alert, buttonClass } from "@/components/ui";
import { parsePageSelection } from "@/lib/pages";
import { inr, type PlatformFlags, type PriceRule, type Quote, type ShopService } from "@/lib/types";
import { placeOrderAction, quoteOrderAction } from "@/app/actions/orders";
import { openCashfreeCheckout } from "@/lib/cashfree-client";

type FileConfig = {
  copies: number;
  paper_size: string;
  colour: "bw" | "colour";
  sides: "single" | "double";
  page_layout: 1 | 2 | 4 | 6 | 9;
  orientation: "portrait" | "landscape";
  pages: string;
};

type Draft = {
  id: string;
  file: File;
  pageCount: number | null;
  error?: string;
  config: FileConfig;
};

const DEFAULT_CONFIG: FileConfig = {
  copies: 1,
  paper_size: "A4",
  colour: "bw",
  sides: "single",
  page_layout: 1,
  orientation: "portrait",
  pages: "All",
};

export function OrderBuilder({
  shop,
  flags,
}: {
  shop: {
    id: string;
    slug: string;
    name: string;
    paperSizes: string[];
    priceRules: PriceRule[];
    services: ShopService[];
  };
  flags: PlatformFlags;
}) {
  const router = useRouter();
  const inputRef = useRef<HTMLInputElement>(null);
  const [drafts, setDrafts] = useState<Draft[]>([]);
  const [selectedServices, setSelectedServices] = useState<Record<string, number>>({});
  const [paymentMethod, setPaymentMethod] = useState<"online" | "cash_at_store" | null>(
    flags.online_payment_enabled ? "online" : flags.cash_at_store_enabled ? "cash_at_store" : null,
  );
  const [notes, setNotes] = useState("");
  const [quote, setQuote] = useState<Quote | null>(null);
  const [quoteError, setQuoteError] = useState<string | null>(null);
  const [error, setError] = useState<string | null>(null);
  const [submitting, startSubmit] = useTransition();

  const availablePapers = shop.paperSizes.length ? shop.paperSizes : ["A4"];

  const priceFor = (paper: string, colour: string, sides: string) =>
    shop.priceRules.find(
      (r) => r.paper_size === paper && r.colour === colour && r.sides === sides && r.is_active,
    )?.price_paise;

  const hasPrice = (paper: string, colour: string, sides: string) => priceFor(paper, colour, sides) != null;

  async function addFiles(files: FileList | null) {
    if (!files) return;
    setError(null);
    const next: Draft[] = [];
    for (const file of Array.from(files)) {
      const okType = ["application/pdf", "image/jpeg", "image/png"].includes(file.type);
      if (!okType) {
        setError(`${file.name}: only PDF, JPG and PNG are supported.`);
        continue;
      }
      if (file.size > 20 * 1024 * 1024) {
        setError(`${file.name} is larger than 20 MB.`);
        continue;
      }
      let pageCount: number | null = 1;
      if (file.type === "application/pdf") {
        try {
          const { PDFDocument } = await import("pdf-lib");
          const doc = await PDFDocument.load(await file.arrayBuffer(), { ignoreEncryption: true, updateMetadata: false });
          pageCount = doc.getPageCount();
        } catch {
          setError(`${file.name} could not be read. Export the PDF again and retry.`);
          continue;
        }
      }
      const paper = availablePapers.find((p) => hasPrice(p, "bw", "single")) ?? availablePapers[0];
      next.push({
        id: crypto.randomUUID(),
        file,
        pageCount,
        config: { ...DEFAULT_CONFIG, paper_size: paper },
      });
    }
    if (drafts.length + next.length > 20) {
      setError("A maximum of 20 documents is allowed per order.");
      return;
    }
    setDrafts((prev) => [...prev, ...next]);
    if (inputRef.current) inputRef.current.value = "";
  }

  function updateConfig(id: string, patch: Partial<FileConfig>) {
    setDrafts((prev) => prev.map((d) => (d.id === id ? { ...d, config: { ...d.config, ...patch } } : d)));
  }

  function removeDraft(id: string) {
    setDrafts((prev) => prev.filter((d) => d.id !== id));
  }

  const payload = useMemo(() => {
    return drafts.map((d) => {
      const selection = parsePageSelection(d.config.pages, d.pageCount ?? 1);
      return {
        file_name: d.file.name,
        page_count: d.pageCount ?? 1,
        selected_pages: selection.count,
        copies: d.config.copies,
        paper_size: d.config.paper_size,
        colour: d.config.colour,
        sides: d.config.sides,
        page_layout: d.config.page_layout,
        orientation: d.config.orientation,
      };
    });
  }, [drafts]);

  const invalidSelection = drafts.find(
    (d) => parsePageSelection(d.config.pages, d.pageCount ?? 1).error != null,
  );

  useEffect(() => {
    if (!payload.length) {
      setQuote(null);
      setQuoteError(null);
      return;
    }
    if (invalidSelection) {
      setQuoteError(parsePageSelection(invalidSelection.config.pages, invalidSelection.pageCount ?? 1).error ?? null);
      setQuote(null);
      return;
    }
    let cancelled = false;
    const timer = setTimeout(async () => {
      const result = await quoteOrderAction({
        shopId: shop.id,
        items: payload,
        services: Object.entries(selectedServices).map(([id, qty]) => ({ id, qty })),
      });
      if (cancelled) return;
      if (result.ok) {
        setQuote(result.quote);
        setQuoteError(null);
      } else {
        setQuoteError(result.error);
        setQuote(null);
      }
    }, 350);
    return () => {
      cancelled = true;
      clearTimeout(timer);
    };
  }, [payload, selectedServices, shop.id, invalidSelection]);

  // Quantities for services follow the shop's unit model.
  const totalSheets = quote?.lines?.reduce((sum, line) => sum + line.sheets, 0) ?? 0;
  const totalCopies = quote?.lines?.reduce((sum, line) => sum + line.copies, 0) ?? 0;

  const serviceQty = (service: ShopService) =>
    service.unit === "per_sheet" ? totalSheets : service.unit === "per_copy" ? totalCopies : 1;

  const effectiveServices = useMemo(
    () =>
      Object.entries(selectedServices)
        .map(([id, qty]) => ({ id, qty }))
        .filter((s) => s.qty > 0),
    [selectedServices],
  );

  // Re-quote when generated service quantities change (e.g. sheet count changes).
  useEffect(() => {
    if (!effectiveServices.length) return;
    setSelectedServices((prev) => {
      const next = { ...prev };
      let changed = false;
      for (const service of shop.services) {
        if (next[service.id] != null) {
          const expected = service.unit === "per_sheet" ? totalSheets : service.unit === "per_copy" ? totalCopies : 1;
          if (expected > 0 && next[service.id] !== expected) {
            next[service.id] = expected;
            changed = true;
          }
        }
      }
      return changed ? next : prev;
    });
    // eslint-disable-next-line react-hooks/exhaustive-deps
  }, [totalSheets, totalCopies]);

  function submit() {
    setError(null);
    if (!drafts.length) return setError("Add at least one document.");
    if (invalidSelection) return setError("Fix the page selection before you continue.");
    if (!paymentMethod) return setError("No payment method is available right now.");
    if (!quote) return setError("The price is still being calculated. Try again in a moment.");

    const formData = new FormData();
    formData.set("shopId", shop.id);
    formData.set("paymentMethod", paymentMethod);
    formData.set("notes", notes);
    formData.set("configs", JSON.stringify(payload));
    formData.set("services", JSON.stringify(effectiveServices));
    drafts.forEach((d) => formData.append("files", d.file, d.file.name));

    startSubmit(async () => {
      const result = await placeOrderAction(formData);
      if (!result.ok) {
        setError(result.error);
        return;
      }
      if (result.checkout) {
        const paid = await openCashfreeCheckout({
          paymentSessionId: result.checkout.paymentSessionId,
          mode: result.checkout.mode,
        });
        await fetch("/api/payments/verify", {
          method: "POST",
          headers: { "Content-Type": "application/json" },
          body: JSON.stringify({ orderId: result.orderId }),
        });
        if (!paid.ok) {
          setError(`${paid.error} The order is saved; open it from My Orders to pay.`);
        }
        router.push(`/dashboard/orders/${result.orderId}`);
        router.refresh();
        return;
      }
      router.push(`/dashboard/orders/${result.orderId}`);
      router.refresh();
    });
  }

  return (
    <div className="grid gap-8 lg:grid-cols-[1.55fr_1fr]">
      <div className="space-y-5">
        <section className="card p-5">
          <div className="mb-3 flex items-end justify-between">
            <div>
              <h2 className="text-[15px] font-semibold text-ink">1. Documents</h2>
              <p className="text-[12.5px] text-muted">PDF, JPG or PNG. Up to 20 MB each.</p>
            </div>
            <span className="font-mono text-[11px] text-muted">{drafts.length}/20</span>
          </div>

          {drafts.length > 0 ? (
            <ul className="mb-3 space-y-2">
              {drafts.map((draft) => (
                <li key={draft.id} className="rounded-lg border border-line">
                  <div className="flex items-center gap-3 px-3 py-2.5">
                    <FileText className="h-4 w-4 shrink-0 text-muted" strokeWidth={1.6} />
                    <div className="min-w-0 flex-1">
                      <p className="truncate text-[13px] font-medium text-ink">{draft.file.name}</p>
                      <p className="text-[11.5px] text-muted">
                        {(draft.file.size / 1024 / 1024).toFixed(2)} MB · {draft.pageCount ?? 1} {draft.pageCount === 1 ? "page" : "pages"}
                        {draft.file.type !== "application/pdf" ? " · image" : ""}
                      </p>
                    </div>
                    <button
                      type="button"
                      onClick={() => removeDraft(draft.id)}
                      className="btn btn-ghost px-2"
                      aria-label={`Remove ${draft.file.name}`}
                    >
                      <Trash2 className="h-4 w-4" strokeWidth={1.6} />
                    </button>
                  </div>

                  <div className="grid gap-3 border-t border-line bg-[#fbfaf7] p-3 sm:grid-cols-2">
                    <div>
                      <label className="label" htmlFor={`pages-${draft.id}`}>Page range</label>
                      <input
                        id={`pages-${draft.id}`}
                        className="field"
                        value={draft.config.pages}
                        onChange={(e) => updateConfig(draft.id, { pages: e.target.value })}
                        placeholder="All, or 1-3,5"
                      />
                      {parsePageSelection(draft.config.pages, draft.pageCount ?? 1).error ? (
                        <p className="mt-1 text-[11px] text-danger">{parsePageSelection(draft.config.pages, draft.pageCount ?? 1).error}</p>
                      ) : null}
                    </div>
                    <div>
                      <label className="label" htmlFor={`copies-${draft.id}`}>Copies</label>
                      <input
                        id={`copies-${draft.id}`}
                        type="number"
                        min={1}
                        max={1000}
                        className="field"
                        value={draft.config.copies}
                        onChange={(e) =>
                          updateConfig(draft.id, { copies: Math.max(1, Math.min(1000, Number(e.target.value) || 1)) })
                        }
                      />
                    </div>
                    <div>
                      <label className="label" htmlFor={`paper-${draft.id}`}>Paper size</label>
                      <select
                        id={`paper-${draft.id}`}
                        className="field"
                        value={draft.config.paper_size}
                        onChange={(e) => updateConfig(draft.id, { paper_size: e.target.value })}
                      >
                        {availablePapers.map((p) => (
                          <option key={p} value={p} disabled={!hasPrice(p, draft.config.colour, draft.config.sides)}>
                            {p}
                          </option>
                        ))}
                      </select>
                    </div>
                    <div>
                      <label className="label" htmlFor={`colour-${draft.id}`}>Colour</label>
                      <select
                        id={`colour-${draft.id}`}
                        className="field"
                        value={draft.config.colour}
                        onChange={(e) => updateConfig(draft.id, { colour: e.target.value as "bw" | "colour" })}
                      >
                        <option value="bw">Black &amp; white</option>
                        <option value="colour">Colour</option>
                      </select>
                    </div>
                    <div>
                      <label className="label" htmlFor={`sides-${draft.id}`}>Sides</label>
                      <select
                        id={`sides-${draft.id}`}
                        className="field"
                        value={draft.config.sides}
                        onChange={(e) => updateConfig(draft.id, { sides: e.target.value as "single" | "double" })}
                      >
                        <option value="single">Single-sided</option>
                        <option value="double">Double-sided</option>
                      </select>
                    </div>
                    <div>
                      <label className="label" htmlFor={`layout-${draft.id}`}>Pages per sheet</label>
                      <select
                        id={`layout-${draft.id}`}
                        className="field"
                        value={draft.config.page_layout}
                        onChange={(e) =>
                          updateConfig(draft.id, { page_layout: Number(e.target.value) as 1 | 2 | 4 | 6 | 9 })
                        }
                      >
                        {[1, 2, 4, 6, 9].map((n) => (
                          <option key={n} value={n}>{n} {n === 1 ? "page" : "pages"}</option>
                        ))}
                      </select>
                    </div>
                    <div>
                      <label className="label" htmlFor={`orientation-${draft.id}`}>Orientation</label>
                      <select
                        id={`orientation-${draft.id}`}
                        className="field"
                        value={draft.config.orientation}
                        onChange={(e) =>
                          updateConfig(draft.id, { orientation: e.target.value as "portrait" | "landscape" })
                        }
                      >
                        <option value="portrait">Portrait</option>
                        <option value="landscape">Landscape</option>
                      </select>
                    </div>
                    <div className="flex items-end">
                      <p className="w-full rounded-lg border border-dashed border-line px-3 py-2 text-[11.5px] text-muted">
                        {(() => {
                          const count = parsePageSelection(draft.config.pages, draft.pageCount ?? 1).count;
                          const sheets = Math.ceil(count / draft.config.page_layout) * draft.config.copies;
                          const price = priceFor(draft.config.paper_size, draft.config.colour, draft.config.sides);
                          return `${sheets} sheets${price != null ? ` · ${inr(sheets * price)}` : " · price not set"}`;
                        })()}
                      </p>
                    </div>
                  </div>
                </li>
              ))}
            </ul>
          ) : null}

          <button
            type="button"
            onClick={() => inputRef.current?.click()}
            className="flex w-full flex-col items-center justify-center gap-2 rounded-xl border border-dashed border-[#cfc9ba] bg-[#fbfaf7] px-4 py-8 text-center transition hover:border-accent"
          >
            <Upload className="h-5 w-5 text-muted" strokeWidth={1.5} />
            <span className="text-[13px] font-medium text-ink">Choose files to print</span>
            <span className="text-[11.5px] text-muted">PDF, JPG, PNG · 20 MB per file</span>
          </button>
          <input
            ref={inputRef}
            type="file"
            multiple
            accept=".pdf,.jpg,.jpeg,.png,application/pdf,image/jpeg,image/png"
            className="hidden"
            onChange={(e) => void addFiles(e.target.files)}
          />
        </section>

        {shop.services.length ? (
          <section className="card p-5">
            <h2 className="text-[15px] font-semibold text-ink">2. Finishing services</h2>
            <p className="mb-3 text-[12.5px] text-muted">Only services offered by this shop are shown.</p>
            <div className="space-y-2">
              {shop.services.map((service) => {
                const active = selectedServices[service.id] != null;
                const qty = serviceQty(service);
                return (
                  <label
                    key={service.id}
                    className="flex cursor-pointer items-center justify-between gap-3 rounded-lg border border-line px-3 py-2.5"
                  >
                    <span className="flex items-center gap-2.5">
                      <input
                        type="checkbox"
                        checked={active}
                        onChange={(e) =>
                          setSelectedServices((prev) => {
                            const next = { ...prev };
                            if (e.target.checked) next[service.id] = Math.max(1, qty);
                            else delete next[service.id];
                            return next;
                          })
                        }
                        className="h-4 w-4 accent-[#123d32]"
                      />
                      <span>
                        <span className="block text-[13px] font-medium text-ink">{service.label}</span>
                        <span className="block text-[11.5px] text-muted">
                          {inr(service.price_paise)} · {service.unit.replace(/_/g, " ")}
                        </span>
                      </span>
                    </span>
                    {active ? <span className="font-mono text-[11px] text-muted">×{selectedServices[service.id]}</span> : null}
                  </label>
                );
              })}
            </div>
          </section>
        ) : null}

        <section className="card p-5">
          <h2 className="text-[15px] font-semibold text-ink">3. Payment</h2>
          <p className="mb-3 text-[12.5px] text-muted">Payment options are controlled by SheetLux.</p>
          {!flags.online_payment_enabled && !flags.cash_at_store_enabled ? (
            <Alert tone="warning">No payment method is available right now. Please try later.</Alert>
          ) : (
            <div className="space-y-2">
              {flags.online_payment_enabled ? (
                <label className="flex cursor-pointer items-center gap-3 rounded-lg border border-line px-3 py-3">
                  <input
                    type="radio"
                    name="payment"
                    checked={paymentMethod === "online"}
                    onChange={() => setPaymentMethod("online")}
                    className="h-4 w-4 accent-[#123d32]"
                  />
                  <span className="flex-1">
                    <span className="block text-[13px] font-medium text-ink">Pay online</span>
                    <span className="block text-[11.5px] text-muted">UPI, cards and netbanking through Cashfree</span>
                  </span>
                  <Lock className="h-4 w-4 text-muted" strokeWidth={1.6} />
                </label>
              ) : null}
              {flags.cash_at_store_enabled ? (
                <label className="flex cursor-pointer items-center gap-3 rounded-lg border border-line px-3 py-3">
                  <input
                    type="radio"
                    name="payment"
                    checked={paymentMethod === "cash_at_store"}
                    onChange={() => setPaymentMethod("cash_at_store")}
                    className="h-4 w-4 accent-[#123d32]"
                  />
                  <span className="flex-1">
                    <span className="block text-[13px] font-medium text-ink">Pay at the shop</span>
                    <span className="block text-[11.5px] text-muted">The shop confirms payment when you collect</span>
                  </span>
                </label>
              ) : null}
            </div>
          )}
          <div className="mt-4">
            <label className="label" htmlFor="notes">Note for the shop (optional)</label>
            <textarea
              id="notes"
              value={notes}
              onChange={(e) => setNotes(e.target.value.slice(0, 1000))}
              rows={2}
              className="field"
              placeholder="For example: staple each copy, call when ready."
            />
          </div>
        </section>
      </div>

      <aside className="lg:sticky lg:top-[86px] lg:self-start">
        <div className="card p-5">
          <div className="mb-3 flex items-center justify-between">
            <h2 className="text-[15px] font-semibold text-ink">Quote</h2>
            <span className="font-mono text-[10px] uppercase tracking-[0.1em] text-muted">{shop.name}</span>
          </div>

          {!drafts.length ? (
            <p className="rounded-lg border border-dashed border-line px-3 py-6 text-center text-[12.5px] text-muted">
              Add a document to see the price from this shop.
            </p>
          ) : quoteError ? (
            <Alert tone="warning">{quoteError}</Alert>
          ) : quote ? (
            <div className="space-y-3">
              {quote.lines.map((line, index) => (
                <div key={index} className="flex justify-between gap-3 text-[12.5px]">
                  <div className="min-w-0">
                    <p className="truncate font-medium text-ink">{line.file_name}</p>
                    <p className="text-[11px] text-muted">
                      {line.sheets} sheets · {line.paper_size} · {line.colour === "bw" ? "B&W" : "Colour"} ·{" "}
                      {line.sides === "double" ? "double" : "single"}
                    </p>
                  </div>
                  <span className="shrink-0 text-ink">{inr(line.amount_paise)}</span>
                </div>
              ))}
              {quote.service_lines.map((line) => (
                <div key={line.id} className="flex justify-between gap-3 text-[12.5px]">
                  <span className="text-muted">{line.label} ×{line.qty}</span>
                  <span className="text-ink">{inr(line.amount_paise)}</span>
                </div>
              ))}
              <div className="space-y-1.5 border-t border-line pt-3 text-[12.5px]">
                <div className="flex justify-between text-muted">
                  <span>Printing</span><span>{inr(quote.subtotal_paise)}</span>
                </div>
                <div className="flex justify-between text-muted">
                  <span>Services</span><span>{inr(quote.services_paise)}</span>
                </div>
              </div>
              <div className="flex items-baseline justify-between border-t border-line pt-3">
                <span className="text-[13px] font-medium text-ink">Total</span>
                <span className="text-[20px] font-semibold text-ink">{inr(quote.total_paise)}</span>
              </div>
              <p className="text-[11px] leading-relaxed text-muted">
                Calculated on the server from this shop&apos;s published prices. The final total is confirmed when the order is created.
              </p>
            </div>
          ) : (
            <div className="space-y-2">
              <div className="skeleton h-4 w-3/4" />
              <div className="skeleton h-4 w-1/2" />
              <div className="skeleton h-4 w-2/3" />
            </div>
          )}

          {error ? <div className="mt-3"><Alert tone="danger">{error}</Alert></div> : null}

          <button
            type="button"
            onClick={submit}
            disabled={submitting || !drafts.length || !quote}
            className={`${buttonClass("primary")} mt-4 w-full`}
          >
            {submitting ? "Placing order…" : paymentMethod === "online" ? "Continue to payment" : "Place order"}
            {!submitting ? <Check className="h-4 w-4" strokeWidth={1.6} /> : null}
          </button>
          <p className="mt-2 text-center text-[11px] text-muted">
            You can cancel before the shop accepts the order.
          </p>
        </div>
      </aside>
    </div>
  );
}

