"use client";

import { useTransition } from "react";
import { useRouter } from "next/navigation";
import { buttonClass } from "@/components/ui";
import { markAllReadAction } from "@/app/actions/notifications";

export function MarkAllRead() {
  const router = useRouter();
  const [pending, start] = useTransition();
  return (
    <button
      type="button"
      className={buttonClass("secondary")}
      disabled={pending}
      onClick={() => start(async () => { await markAllReadAction(); router.refresh(); })}
    >
      {pending ? "Marking…" : "Mark all as read"}
    </button>
  );
}
