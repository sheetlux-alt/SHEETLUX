"use client";

import { useState, useTransition } from "react";
import { useRouter } from "next/navigation";
import { buttonClass } from "@/components/ui";
import { startPaymentAction } from "@/app/actions/payments";
import { openCashfreeCheckout } from "@/lib/cashfree-client";
import { inr } from "@/lib/types";

export function PayNow({ orderId, amount }: { orderId: string; amount: number }) {
  const router = useRouter();
  const [pending, start] = useTransition();
  const [error, setError] = useState<string | null>(null);

  function pay() {
    setError(null);
    start(async () => {
      const result = await startPaymentAction(orderId);
      if (!result.ok) {
        setError(result.error);
        return;
      }
      const paid = await openCashfreeCheckout({
        paymentSessionId: result.checkout.paymentSessionId,
        mode: result.checkout.mode,
      });
      await fetch("/api/payments/verify", {
        method: "POST",
        headers: { "Content-Type": "application/json" },
        body: JSON.stringify({ orderId }),
      });
      if (!paid.ok) setError(paid.error);
      router.refresh();
    });
  }

  return (
    <div className="text-right">
      <button type="button" onClick={pay} disabled={pending} className={buttonClass("primary")}>
        {pending ? "Opening…" : `Pay ${inr(amount)}`}
      </button>
      {error ? <p className="mt-1 max-w-[240px] text-[11px] text-danger">{error}</p> : null}
    </div>
  );
}
