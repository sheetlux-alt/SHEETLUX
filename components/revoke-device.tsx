"use client";

import { useTransition } from "react";
import { useRouter } from "next/navigation";
import { revokeDeviceAction } from "@/app/actions/devices";

export function RevokeDevice({ deviceId }: { deviceId: string }) {
  const router = useRouter();
  const [pending, start] = useTransition();
  return (
    <button
      type="button"
      className="btn btn-ghost text-[12px] text-danger"
      disabled={pending}
      onClick={() => {
        if (!window.confirm("Revoke this device? It will stop receiving print jobs.")) return;
        start(async () => {
          await revokeDeviceAction(deviceId);
          router.refresh();
        });
      }}
    >
      {pending ? "Revoking…" : "Revoke"}
    </button>
  );
}
