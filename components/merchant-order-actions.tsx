"use client";

import { useState, useTransition } from "react";
import { useRouter } from "next/navigation";
import { Alert, buttonClass } from "@/components/ui";
import { startPrintAction, updateOrderStatusAction } from "@/app/actions/merchant";

export function MerchantOrderActions({
  orderId,
  status,
  paymentMethod,
  paymentStatus,
}: {
  orderId: string;
  status: string;
  paymentMethod: string;
  paymentStatus: string;
}) {
  const router = useRouter();
  const [pending, start] = useTransition();
  const [error, setError] = useState<string | null>(null);

  function run(fn: () => Promise<{ ok: boolean; error?: string }>, confirmText?: string) {
    if (confirmText && !window.confirm(confirmText)) return;
    setError(null);
    start(async () => {
      const result = await fn();
      if (!result.ok) setError(result.error ?? "Action failed.");
      else router.refresh();
    });
  }

  const blockedByPayment = paymentMethod === "online" && paymentStatus !== "paid";

  return (
    <div className="space-y-2">
      {error ? <Alert tone="danger">{error}</Alert> : null}
      {status === "pending" ? (
        <div className="flex flex-wrap gap-2">
          <button
            type="button"
            disabled={pending || blockedByPayment}
            className={buttonClass("primary")}
            onClick={() => run(() => updateOrderStatusAction(orderId, "accepted"))}
          >
            Accept order
          </button>
          <button
            type="button"
            disabled={pending}
            className={buttonClass("secondary")}
            onClick={() => run(() => updateOrderStatusAction(orderId, "rejected"), "Reject this order?")}
          >
            Reject
          </button>
        </div>
      ) : null}

      {blockedByPayment && status === "pending" ? (
        <p className="text-[11.5px] text-muted">Online payment is not verified. You can accept after it completes.</p>
      ) : null}

      {status === "accepted" ? (
        <div className="flex flex-wrap gap-2">
          <button
            type="button"
            disabled={pending || blockedByPayment}
            className={buttonClass("primary")}
            onClick={() => run(() => startPrintAction(orderId))}
          >
            Print now
          </button>
          <button
            type="button"
            disabled={pending}
            className={buttonClass("secondary")}
            onClick={() => run(() => updateOrderStatusAction(orderId, "cancelled"), "Cancel this order?")}
          >
            Cancel
          </button>
        </div>
      ) : null}

      {["queued", "processing"].includes(status) ? (
        <div className="flex flex-wrap gap-2">
          <button
            type="button"
            disabled={pending}
            className={buttonClass("secondary")}
            onClick={() => run(() => updateOrderStatusAction(orderId, status === "queued" ? "processing" : "printing"))}
          >
            {status === "queued" ? "Mark processing" : "Mark printing"}
          </button>
        </div>
      ) : null}

      {status === "printing" ? (
        <button
          type="button"
          disabled={pending}
          className={buttonClass("primary")}
          onClick={() => run(() => updateOrderStatusAction(orderId, "completed"))}
        >
          Mark printed
        </button>
      ) : null}

      {status === "completed" ? (
        <button
          type="button"
          disabled={pending}
          className={buttonClass("primary")}
          onClick={() => run(() => updateOrderStatusAction(orderId, "ready_for_collection"))}
        >
          Ready for collection
        </button>
      ) : null}

      {status === "ready_for_collection" ? (
        <button
          type="button"
          disabled={pending}
          className={buttonClass("primary")}
          onClick={() =>
            run(
              () => updateOrderStatusAction(orderId, "collected"),
              paymentMethod === "cash_at_store" && paymentStatus !== "paid"
                ? "Confirm cash received and mark collected?"
                : "Mark collected?",
            )
          }
        >
          {paymentMethod === "cash_at_store" && paymentStatus !== "paid" ? "Cash received and collected" : "Mark collected"}
        </button>
      ) : null}

      {pending ? <p className="text-[11.5px] text-muted">Working…</p> : null}
    </div>
  );
}
