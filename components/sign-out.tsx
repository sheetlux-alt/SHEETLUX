"use client";

import { LogOut } from "lucide-react";
import { signOutAction } from "@/app/actions/auth";
import { useTransition } from "react";

export function SignOutButton({ compact = false }: { compact?: boolean }) {
  const [pending, start] = useTransition();
  return (
    <button
      type="button"
      onClick={() => start(async () => { await signOutAction(); })}
      disabled={pending}
      className="btn btn-ghost"
      aria-label="Sign out"
      title="Sign out"
    >
      <LogOut className="h-4 w-4" strokeWidth={1.6} />
      {!compact ? <span className="hidden sm:inline">Sign out</span> : null}
    </button>
  );
}
