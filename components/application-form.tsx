"use client";

import { useRef, useState } from "react";
import { buttonClass } from "@/components/ui";
import { submitApplicationAction } from "@/app/actions/merchant";

const DAYS = ["Sun", "Mon", "Tue", "Wed", "Thu", "Fri", "Sat"];
const SERVICES = ["bw", "colour", "binding", "lamination", "scan", "photocopy", "id-cards"];

type Defaults = Record<string, unknown> | null;

export function ApplicationForm({ defaults }: { defaults: Defaults }) {
  const formRef = useRef<HTMLFormElement>(null);
  const [locating, setLocating] = useState(false);
  const [coords, setCoords] = useState<{ lat: string; lng: string }>({
    lat: String(defaults?.latitude ?? ""),
    lng: String(defaults?.longitude ?? ""),
  });
  const [submitting, setSubmitting] = useState(false);

  const workingDays = (defaults?.working_days as number[] | undefined) ?? [1, 2, 3, 4, 5, 6];
  const opening = (defaults?.opening_hours as Record<string, { open?: string; close?: string }> | undefined) ?? {};

  function locate() {
    if (!navigator.geolocation) return;
    setLocating(true);
    navigator.geolocation.getCurrentPosition(
      (position) => {
        setCoords({
          lat: position.coords.latitude.toFixed(6),
          lng: position.coords.longitude.toFixed(6),
        });
        setLocating(false);
      },
      () => setLocating(false),
      { timeout: 10000 },
    );
  }

  return (
    <form
      ref={formRef}
      action={submitApplicationAction}
      onSubmit={() => setSubmitting(true)}
      className="space-y-5"
    >
      <section className="card p-5">
        <h2 className="mb-4 text-[15px] font-semibold text-ink">Owner</h2>
        <div className="grid gap-4 sm:grid-cols-2">
          <div>
            <label className="label" htmlFor="full_name">Full name</label>
            <input id="full_name" name="full_name" required defaultValue={String(defaults?.full_name ?? "")} className="field" />
          </div>
          <div>
            <label className="label" htmlFor="phone">Phone number</label>
            <input id="phone" name="phone" required defaultValue={String(defaults?.phone ?? "")} className="field" placeholder="98765 43210" />
          </div>
        </div>
      </section>

      <section className="card p-5">
        <h2 className="mb-4 text-[15px] font-semibold text-ink">Shop</h2>
        <div className="grid gap-4 sm:grid-cols-2">
          <div className="sm:col-span-2">
            <label className="label" htmlFor="store_name">Shop name</label>
            <input id="store_name" name="store_name" required defaultValue={String(defaults?.store_name ?? "")} className="field" />
          </div>
          <div>
            <label className="label" htmlFor="store_category">Category</label>
            <input id="store_category" name="store_category" defaultValue={String(defaults?.store_category ?? "Xerox and printing")} className="field" />
          </div>
          <div>
            <label className="label" htmlFor="store_phone">Shop phone</label>
            <input id="store_phone" name="store_phone" defaultValue={String(defaults?.store_phone ?? "")} className="field" />
          </div>
          <div>
            <label className="label" htmlFor="store_email">Shop email</label>
            <input id="store_email" name="store_email" type="email" defaultValue={String(defaults?.store_email ?? "")} className="field" />
          </div>
          <div>
            <label className="label" htmlFor="printer_count">Printers available</label>
            <input id="printer_count" name="printer_count" type="number" min={1} max={50} defaultValue={Number(defaults?.printer_count ?? 1)} className="field" />
          </div>
          <div className="sm:col-span-2">
            <label className="label" htmlFor="store_description">Description</label>
            <textarea
              id="store_description"
              name="store_description"
              rows={3}
              defaultValue={String(defaults?.store_description ?? "")}
              className="field"
              placeholder="What you print, your turn-around time, and anything customers should know."
            />
          </div>
        </div>
      </section>

      <section className="card p-5">
        <div className="mb-4 flex items-center justify-between">
          <h2 className="text-[15px] font-semibold text-ink">Location</h2>
          <button type="button" onClick={locate} className="btn btn-secondary text-[12px]" disabled={locating}>
            {locating ? "Locating…" : "Use my location"}
          </button>
        </div>
        <div className="grid gap-4 sm:grid-cols-2">
          <div>
            <label className="label" htmlFor="city">City</label>
            <input id="city" name="city" required defaultValue={String(defaults?.city ?? "")} className="field" />
          </div>
          <div>
            <label className="label" htmlFor="area">Area</label>
            <input id="area" name="area" defaultValue={String(defaults?.area ?? "")} className="field" />
          </div>
          <div>
            <label className="label" htmlFor="district">District</label>
            <input id="district" name="district" defaultValue={String(defaults?.district ?? "")} className="field" />
          </div>
          <div>
            <label className="label" htmlFor="state">State</label>
            <input id="state" name="state" defaultValue={String(defaults?.state ?? "")} className="field" />
          </div>
          <div>
            <label className="label" htmlFor="pincode">PIN code</label>
            <input id="pincode" name="pincode" required inputMode="numeric" pattern="[1-9][0-9]{5}" defaultValue={String(defaults?.pincode ?? "")} className="field" />
          </div>
          <div>
            <label className="label" htmlFor="address_line">Full address</label>
            <input id="address_line" name="address_line" required defaultValue={String(defaults?.address_line ?? "")} className="field" />
          </div>
          <div>
            <label className="label" htmlFor="latitude">Latitude</label>
            <input id="latitude" name="latitude" value={coords.lat} onChange={(e) => setCoords((c) => ({ ...c, lat: e.target.value }))} className="field" placeholder="Optional" />
          </div>
          <div>
            <label className="label" htmlFor="longitude">Longitude</label>
            <input id="longitude" name="longitude" value={coords.lng} onChange={(e) => setCoords((c) => ({ ...c, lng: e.target.value }))} className="field" placeholder="Optional" />
          </div>
        </div>
      </section>

      <section className="card p-5">
        <h2 className="mb-4 text-[15px] font-semibold text-ink">Hours and services</h2>
        <div className="mb-4 grid gap-2">
          {DAYS.map((day, index) => {
            const closed = !workingDays.includes(index);
            const hours = opening[String(index)] ?? {};
            return (
              <div key={day} className="grid grid-cols-[46px_1fr_1fr_auto] items-center gap-2">
                <label className="flex items-center gap-1.5 text-[12.5px] text-muted">
                  <input type="checkbox" name="working_days" value={index} defaultChecked={!closed} className="h-3.5 w-3.5 accent-[#123d32]" />
                  {day}
                </label>
                <input name={`open_${index}`} type="time" defaultValue={hours.open ?? "09:00"} className="field py-1.5" aria-label={`${day} opening`} />
                <input name={`close_${index}`} type="time" defaultValue={hours.close ?? "20:00"} className="field py-1.5" aria-label={`${day} closing`} />
                <span className="text-[11px] text-muted">—</span>
              </div>
            );
          })}
        </div>
        <p className="label">Services</p>
        <div className="grid grid-cols-2 gap-2 sm:grid-cols-4">
          {SERVICES.map((service) => (
            <label key={service} className="flex items-center gap-2 rounded-lg border border-line px-2.5 py-2 text-[12.5px] text-ink">
              <input
                type="checkbox"
                name="services"
                value={service}
                defaultChecked={((defaults?.services as string[] | undefined) ?? ["bw", "colour"]).includes(service)}
                className="h-3.5 w-3.5 accent-[#123d32]"
              />
              {service.replace("-", " ")}
            </label>
          ))}
        </div>
        <p className="label mt-4">Paper sizes</p>
        <div className="grid grid-cols-2 gap-2 sm:grid-cols-4">
          {["A4", "A3", "A5", "Letter"].map((paper) => (
            <label key={paper} className="flex items-center gap-2 rounded-lg border border-line px-2.5 py-2 text-[12.5px] text-ink">
              <input
                type="checkbox"
                name="paper_sizes"
                value={paper}
                defaultChecked={((defaults?.paper_sizes as string[] | undefined) ?? ["A4"]).includes(paper)}
                className="h-3.5 w-3.5 accent-[#123d32]"
              />
              {paper}
            </label>
          ))}
        </div>
      </section>

      <div className="flex flex-col items-start gap-2">
        <button type="submit" className={buttonClass("primary")} disabled={submitting}>
          {submitting ? "Submitting…" : "Submit application"}
        </button>
        <p className="text-[11.5px] text-muted">
          Your shop stays hidden from buyers until SheetLux approves the application.
        </p>
      </div>
    </form>
  );
}
