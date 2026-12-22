import type { Metadata } from "next";
import { RegisterForm } from "@/components/auth-forms";

export const metadata: Metadata = { title: "Create account", robots: { index: false } };

export default async function RegisterPage({
  searchParams,
}: {
  searchParams: Promise<{ next?: string }>;
}) {
  const params = await searchParams;
  const next = params.next?.startsWith("/") ? params.next : "/dashboard";

  return (
    <div>
      <h1 className="display text-[30px] text-ink">Create your account</h1>
      <p className="mt-1.5 text-[14px] text-muted">Start printing in minutes. No card needed.</p>
      <div className="mt-7">
        <RegisterForm next={next} />
      </div>
    </div>
  );
}
