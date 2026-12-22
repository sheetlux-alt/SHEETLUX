import type { Metadata } from "next";
import Link from "next/link";
import { ResetForm } from "@/components/auth-forms";
import { getSessionUser } from "@/lib/auth";
import { Alert } from "@/components/ui";

export const metadata: Metadata = { title: "Set a new password", robots: { index: false } };
export const dynamic = "force-dynamic";

export default async function ResetPasswordPage() {
  const user = await getSessionUser();
  return (
    <div>
      <h1 className="display text-[30px] text-ink">Set a new password</h1>
      <p className="mt-1.5 text-[14px] text-muted">Choose a strong password you do not use elsewhere.</p>
      <div className="mt-7">
        {user ? (
          <ResetForm />
        ) : (
          <div className="space-y-4">
            <Alert tone="warning">This link is invalid or has expired.</Alert>
            <Link href="/forgot-password" className="btn btn-primary w-full">Request a new link</Link>
          </div>
        )}
      </div>
    </div>
  );
}
