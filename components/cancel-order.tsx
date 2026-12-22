"use client";

import { useState, useTransition } from "react";
import { useRouter } from "next/navigation";
import { buttonClass } from "@/components/ui";
import { cancelOrderAction } from "@/app/actions/orders";

export function CancelOrderButton({ orderId }: { orderId: string }) {
  const router = useRouter();
  const [pending, start] = useTransition();
  const [error, setError] = useState<string | null>(null);

  return (
    <div className="text-right">
      <button
        type="button"
        className={buttonClass("secondary")}
        disabled={pending}
        onClick={() => {
          if (!window.confirm("Cancel this order? This cannot be undone.")) return;
          start(async () => {
            const result = await cancelOrderAction(orderId);
            if (!result.ok) setError(result.error);
            else router.refresh();
          });
        }}
      >
        {pending ? "Cancelling…" : "Cancel order"}
      </button>
      {error ? <p className="mt-1 max-w-[220px] text-[11px] text-danger">{error}</p> : null}
    </div>
  );
}
