"use client";

import { useActionState } from "react";
import { useFormStatus } from "react-dom";
import Link from "next/link";
import { Alert, buttonClass } from "@/components/ui";
import { forgotAction, googleAction, loginAction, registerAction, resetPasswordAction, type AuthState } from "@/app/actions/auth";

function Submit({ label }: { label: string }) {
  const { pending } = useFormStatus();
  return (
    <button type="submit" className={`${buttonClass("primary")} w-full`} disabled={pending}>
      {pending ? "Please wait…" : label}
    </button>
  );
}

function GoogleButton() {
  const { pending } = useFormStatus();
  return (
    <button type="submit" className={`${buttonClass("secondary")} w-full`} disabled={pending}>
      <GoogleMark />
      {pending ? "Opening Google…" : "Continue with Google"}
    </button>
  );
}

export function LoginForm({ next = "/dashboard", initialError }: { next?: string; initialError?: string }) {
  const [state, action] = useActionState<AuthState, FormData>(loginAction, initialError ? { error: initialError } : null);

  return (
    <div className="space-y-5">
      <form action={googleAction}>
        <input type="hidden" name="next" value={next} />
        <GoogleButton />
      </form>
      <Divider />
      <form action={action} className="space-y-4">
        <input type="hidden" name="next" value={next} />
        {state?.error ? <Alert tone="danger">{state.error}</Alert> : null}
        {state?.message ? <Alert tone="success">{state.message}</Alert> : null}
        <div>
          <label className="label" htmlFor="email">Email</label>
          <input id="email" name="email" type="email" autoComplete="email" required className="field" placeholder="you@example.com" />
        </div>
        <div>
          <div className="flex items-center justify-between">
            <label className="label" htmlFor="password">Password</label>
            <Link href="/forgot-password" className="mb-1.5 text-[12px] text-muted hover:text-ink">Forgot?</Link>
          </div>
          <input id="password" name="password" type="password" autoComplete="current-password" required className="field" placeholder="Your password" />
        </div>
        <Submit label="Sign in" />
      </form>
      <p className="text-center text-[13px] text-muted">
        New to SheetLux? <Link href={`/register?next=${encodeURIComponent(next)}`} className="font-medium text-ink underline decoration-line underline-offset-4">Create an account</Link>
      </p>
    </div>
  );
}

export function RegisterForm({ next = "/dashboard" }: { next?: string }) {
  const [state, action] = useActionState<AuthState, FormData>(registerAction, null);
  return (
    <div className="space-y-5">
      <form action={googleAction}>
        <input type="hidden" name="next" value={next} />
        <GoogleButton />
      </form>
      <Divider />
      <form action={action} className="space-y-4">
        <input type="hidden" name="next" value={next} />
        {state?.error ? <Alert tone="danger">{state.error}</Alert> : null}
        {state?.message ? <Alert tone="success">{state.message}</Alert> : null}
        <div>
          <label className="label" htmlFor="full_name">Full name</label>
          <input id="full_name" name="full_name" required autoComplete="name" className="field" placeholder="Your name" />
        </div>
        <div>
          <label className="label" htmlFor="email">Email</label>
          <input id="email" name="email" type="email" required autoComplete="email" className="field" placeholder="you@example.com" />
        </div>
        <div>
          <label className="label" htmlFor="password">Password</label>
          <input id="password" name="password" type="password" required minLength={8} autoComplete="new-password" className="field" placeholder="At least 8 characters" />
        </div>
        <Submit label="Create account" />
        <p className="text-[11.5px] leading-relaxed text-muted">
          By continuing you agree to use SheetLux for lawful printing. Shop owners can apply from the partner desk.
        </p>
      </form>
      <p className="text-center text-[13px] text-muted">
        Already have an account? <Link href={`/login?next=${encodeURIComponent(next)}`} className="font-medium text-ink underline decoration-line underline-offset-4">Sign in</Link>
      </p>
    </div>
  );
}

export function ForgotForm() {
  const [state, action] = useActionState<AuthState, FormData>(forgotAction, null);
  return (
    <form action={action} className="space-y-4">
      {state?.error ? <Alert tone="danger">{state.error}</Alert> : null}
      {state?.message ? <Alert tone="success">{state.message}</Alert> : null}
      <div>
        <label className="label" htmlFor="email">Email</label>
        <input id="email" name="email" type="email" required className="field" placeholder="you@example.com" />
      </div>
      <Submit label="Send reset link" />
      <p className="text-center text-[13px] text-muted">
        <Link href="/login" className="muted-link underline decoration-line underline-offset-4">Back to sign in</Link>
      </p>
    </form>
  );
}

export function ResetForm() {
  const [state, action] = useActionState<AuthState, FormData>(resetPasswordAction, null);
  return (
    <form action={action} className="space-y-4">
      {state?.error ? <Alert tone="danger">{state.error}</Alert> : null}
      <div>
        <label className="label" htmlFor="password">New password</label>
        <input id="password" name="password" type="password" required minLength={8} className="field" />
      </div>
      <div>
        <label className="label" htmlFor="confirm">Confirm password</label>
        <input id="confirm" name="confirm" type="password" required minLength={8} className="field" />
      </div>
      <Submit label="Update password" />
    </form>
  );
}

function Divider() {
  return (
    <div className="flex items-center gap-3">
      <span className="h-px flex-1 bg-line" />
      <span className="text-[11px] uppercase tracking-[0.1em] text-muted">or</span>
      <span className="h-px flex-1 bg-line" />
    </div>
  );
}

function GoogleMark() {
  return (
    <svg width="16" height="16" viewBox="0 0 24 24" aria-hidden="true">
      <path fill="#4285F4" d="M22.56 12.25c0-.78-.07-1.53-.2-2.25H12v4.26h5.92a5.06 5.06 0 0 1-2.2 3.32v2.76h3.56c2.08-1.92 3.28-4.74 3.28-8.09z" />
      <path fill="#34A853" d="M12 23c2.97 0 5.46-.98 7.28-2.66l-3.56-2.76c-.98.66-2.23 1.06-3.72 1.06-2.86 0-5.29-1.93-6.16-4.53H2.18v2.84A11 11 0 0 0 12 23z" />
      <path fill="#FBBC05" d="M5.84 14.11a6.6 6.6 0 0 1 0-4.22V7.05H2.18a11 11 0 0 0 0 9.9l3.66-2.84z" />
      <path fill="#EA4335" d="M12 5.38c1.62 0 3.06.56 4.21 1.64l3.15-3.15C17.45 2.09 14.97 1 12 1a11 11 0 0 0-9.82 6.05l3.66 2.84C6.71 7.29 9.14 5.38 12 5.38z" />
    </svg>
  );
}
