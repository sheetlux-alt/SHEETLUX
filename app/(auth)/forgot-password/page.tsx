import type { Metadata } from "next";
import { ForgotForm } from "@/components/auth-forms";

export const metadata: Metadata = { title: "Reset password", robots: { index: false } };

export default function ForgotPasswordPage() {
  return (
    <div>
      <h1 className="display text-[30px] text-ink">Reset your password</h1>
      <p className="mt-1.5 text-[14px] text-muted">We will email you a secure link.</p>
      <div className="mt-7">
        <ForgotForm />
      </div>
    </div>
  );
}
