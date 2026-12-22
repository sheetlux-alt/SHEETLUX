"use client";

import { useState, useTransition } from "react";
import { useRouter } from "next/navigation";
import { Alert, buttonClass } from "@/components/ui";
import {
  approveApplicationAction,
  rejectApplicationAction,
  setSuspensionAction,
} from "@/app/actions/admin";

export function MerchantActions({
  applicationId,
  status,
  shopId,
  shopPublic,
}: {
  applicationId: string;
  status: string;
  shopId: string | null;
  shopPublic: boolean;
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
    <div className="flex flex-col items-end gap-2">
      {error ? <div className="max-w-[260px]"><Alert tone="danger">{error}</Alert></div> : null}
      <div className="flex flex-wrap justify-end gap-2">
        {status !== "approved" ? (
          <button
            type="button"
            disabled={pending}
            className={buttonClass("primary")}
            onClick={() => run(() => approveApplicationAction(applicationId))}
          >
            {pending ? "Working…" : "Approve shop"}
          </button>
        ) : null}

        {status !== "rejected" ? (
          <button
            type="button"
            disabled={pending}
            className={buttonClass("secondary")}
            onClick={() => {
              const reason = window.prompt("Reason shared with the merchant:");
              if (!reason) return;
              run(() => rejectApplicationAction(applicationId, reason));
            }}
          >
            Reject
          </button>
        ) : null}

        {shopId && shopPublic ? (
          <button
            type="button"
            disabled={pending}
            className="btn btn-ghost text-danger"
            onClick={() => {
              const reason = window.prompt("Reason for suspension:");
              if (reason == null) return;
              run(() => setSuspensionAction(shopId, true, reason));
            }}
          >
            Suspend
          </button>
        ) : null}

        {shopId && !shopPublic ? (
          <button
            type="button"
            disabled={pending}
            className={buttonClass("secondary")}
            onClick={() => run(() => setSuspensionAction(shopId, false))}
          >
            Reactivate
          </button>
        ) : null}
      </div>
    </div>
  );
}
