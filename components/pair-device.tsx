"use client";

import { useState, useTransition } from "react";
import { Alert, buttonClass } from "@/components/ui";
import { createPairingCodeAction } from "@/app/actions/devices";

export function PairDevice() {
  const [pending, start] = useTransition();
  const [code, setCode] = useState<string | null>(null);
  const [error, setError] = useState<string | null>(null);

  return (
    <div>
      {code ? (
        <div className="mb-3 rounded-lg border border-line bg-[#fbfaf7] px-4 py-3 text-center">
          <p className="text-[10.5px] uppercase tracking-[0.12em] text-muted">Pairing code</p>
          <p className="mt-1 font-mono text-[26px] tracking-[0.22em] text-ink">{code}</p>
          <p className="mt-1 text-[11px] text-muted">Valid 15 minutes, single use</p>
        </div>
      ) : null}
      {error ? <div className="mb-3"><Alert tone="danger">{error}</Alert></div> : null}
      <button
        type="button"
        className={`${buttonClass("primary")} w-full`}
        disabled={pending}
        onClick={() => {
          setError(null);
          start(async () => {
            const result = await createPairingCodeAction();
            if (result.ok) setCode(result.code);
            else setError(result.error);
          });
        }}
      >
        {pending ? "Generating…" : "Generate pairing code"}
      </button>
    </div>
  );
}
