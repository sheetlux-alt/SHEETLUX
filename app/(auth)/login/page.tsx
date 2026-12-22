import type { Metadata } from "next";
import { LoginForm } from "@/components/auth-forms";

export const metadata: Metadata = { title: "Sign in", robots: { index: false } };

export default async function LoginPage({
  searchParams,
}: {
  searchParams: Promise<{ next?: string; error?: string }>;
}) {
  const params = await searchParams;
  const next = params.next?.startsWith("/") ? params.next : "/dashboard";

  return (
    <div>
      <h1 className="display text-[30px] text-ink">Welcome back</h1>
      <p className="mt-1.5 text-[14px] text-muted">Sign in to place orders and track printing.</p>
      <div className="mt-7">
        <LoginForm next={next} initialError={params.error} />
      </div>
    </div>
  );
}
