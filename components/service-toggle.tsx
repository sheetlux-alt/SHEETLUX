"use client";

import { useTransition } from "react";
import { useRouter } from "next/navigation";
import { toggleServiceAction } from "@/app/actions/merchant";

export function ServiceToggle({ serviceId, active }: { serviceId: string; active: boolean }) {
  const router = useRouter();
  const [pending, start] = useTransition();
  return (
    <button
      type="button"
      className="btn btn-ghost text-[12px]"
      disabled={pending}
      onClick={() =>
        start(async () => {
          await toggleServiceAction(serviceId, !active);
          router.refresh();
        })
      }
    >
      {pending ? "Saving…" : active ? "Disable" : "Enable"}
    </button>
  );
}
