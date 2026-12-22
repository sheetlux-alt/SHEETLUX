"use client";

import { useState, useTransition } from "react";
import { useRouter } from "next/navigation";
import { Alert, buttonClass } from "@/components/ui";
import { adminCancelOrderAction, markRefundedAction } from "@/app/actions/admin";

export function AdminOrderActions({
  orderId,
  status,
  paymentStatus,
}: {
  orderId: string;
  status: string;
  paymentStatus: string;
}) {
  const router = useRouter();
  const [pending, start] = useTransition();
  const [error, setError] = useState<string | null>(null);

  function run(fn: () => Promise<{ ok: boolean; error?: string }>) {
    setError(null);
    start(async () => {
      const result = await fn();
      if (!result.ok) setError(result.error ?? "Action failed.");
      else router.refresh();
    });
  }

  return (
    <div className="space-y-3">
      {error ? <Alert tone="danger">{error}</Alert> : null}
      <div className="flex flex-wrap gap-2">
        {!["collected", "refunded", "cancelled"].includes(status) ? (
          <button
            type="button"
            disabled={pending}
            className="btn btn-danger"
            onClick={() => {
              const reason = window.prompt("Reason for cancellation (visible to the shop):");
              if (!reason) return;
              run(() => adminCancelOrderAction(orderId, reason));
            }}
          >
            Cancel order
          </button>
        ) : null}

        {["refund_pending", "cancelled"].includes(status) && paymentStatus === "paid" ? (
          <button
            type="button"
            disabled={pending}
            className={buttonClass("secondary")}
            onClick={() => {
              const reference = window.prompt("Refund reference from Cashfree dashboard:");
              if (!reference) return;
              run(() => markRefundedAction(orderId, reference));
            }}
          >
            Mark refunded
          </button>
        ) : null}
      </div>
      <p className="text-[11.5px] leading-relaxed text-muted">
        Refunds are issued from the Cashfree dashboard. Marking an order refunded here records the financial state
        and reverses the commission ledger entry. It does not move money by itself.
      </p>
    </div>
  );
}
