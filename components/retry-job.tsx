"use client";

import { useTransition } from "react";
import { useRouter } from "next/navigation";
import { retryPrintJobAction } from "@/app/actions/merchant";

export function RetryJob({ jobId }: { jobId: string }) {
  const router = useRouter();
  const [pending, start] = useTransition();
  return (
    <button
      type="button"
      className="btn btn-secondary text-[12px]"
      disabled={pending}
      onClick={() =>
        start(async () => {
          await retryPrintJobAction(jobId);
          router.refresh();
        })
      }
    >
      {pending ? "Retrying…" : "Retry"}
    </button>
  );
}
