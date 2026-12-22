import { requireUser, getRoles } from "@/lib/auth";
import { createClient } from "@/lib/supabase/server";
import { Alert, Card, CardHeader, buttonClass } from "@/components/ui";
import { updateProfileAction } from "@/app/actions/profile";
import { SignOutButton } from "@/components/sign-out";

export const dynamic = "force-dynamic";

export default async function ProfilePage({
  searchParams,
}: {
  searchParams: Promise<{ ok?: string; error?: string }>;
}) {
  const params = await searchParams;
  const user = await requireUser("/dashboard/profile");
  const roles = await getRoles();
  const supabase = await createClient();
  const { data: profile } = await supabase
    .from("profiles")
    .select("full_name, phone, created_at")
    .eq("id", user.id)
    .maybeSingle();

  return (
    <div className="max-w-2xl">
      <div className="mb-6">
        <p className="mb-1 text-[11px] uppercase tracking-[0.12em] text-muted">Buyer panel</p>
        <h1 className="display text-[28px] text-ink">Profile</h1>
      </div>

      {params.ok ? <div className="mb-4"><Alert tone="success">Profile saved.</Alert></div> : null}
      {params.error ? <div className="mb-4"><Alert tone="danger">{params.error}</Alert></div> : null}

      <Card>
        <CardHeader title="Your details" description="Used on orders and receipts." />
        <form action={updateProfileAction} className="space-y-4 px-5 py-5">
          <div>
            <label className="label" htmlFor="full_name">Full name</label>
            <input
              id="full_name"
              name="full_name"
              defaultValue={profile?.full_name ?? (user.user_metadata?.full_name as string) ?? ""}
              required
              className="field"
            />
          </div>
          <div>
            <label className="label" htmlFor="phone">Phone</label>
            <input id="phone" name="phone" type="tel" defaultValue={profile?.phone ?? ""} className="field" placeholder="Optional" />
          </div>
          <div>
            <label className="label" htmlFor="email">Email</label>
            <input id="email" value={user.email ?? ""} disabled className="field bg-[#f4f2ec] text-muted" />
            <p className="mt-1 text-[11px] text-muted">Email changes are handled by support for security.</p>
          </div>
          <button type="submit" className={buttonClass("primary")}>Save profile</button>
        </form>
      </Card>

      <Card className="mt-5">
        <CardHeader title="Account" description={`Roles: ${roles.join(", ") || "buyer"}`} />
        <div className="flex items-center justify-between px-5 py-4">
          <p className="text-[13px] text-muted">Member since {new Date(user.created_at).toLocaleDateString("en-IN")}</p>
          <SignOutButton />
        </div>
      </Card>
    </div>
  );
}
