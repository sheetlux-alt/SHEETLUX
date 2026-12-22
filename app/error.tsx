"use client";

import { useEffect } from "react";
import { buttonClass } from "@/components/ui";

export default function GlobalError({ error, reset }: { error: Error & { digest?: string }; reset: () => void }) {
  useEffect(() => {
    console.error(error);
  }, [error]);

  return (
    <div className="flex min-h-screen flex-col items-center justify-center px-6 text-center">
      <p className="font-mono text-[11px] uppercase tracking-[0.16em] text-muted">Something went wrong</p>
      <h1 className="display mt-2 text-[28px] text-ink">The page could not be loaded</h1>
      <p className="mt-2 max-w-md text-[13.5px] text-muted">
        This is usually temporary. Try again. If it continues, check that the Supabase environment variables and
        migrations are set up.
      </p>
      <button type="button" onClick={reset} className={`${buttonClass("primary")} mt-6`}>
        Try again
      </button>
    </div>
  );
}
