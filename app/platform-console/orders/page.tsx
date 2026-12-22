import { requireAdmin } from "@/lib/auth";
import { createAdminClient } from "@/lib/supabase/admin";
import { AdminOrdersLive } from "@/components/admin-orders-live";

export const dynamic = "force-dynamic";

export default async function ConsoleOrders() {
  await requireAdmin();
  const admin = createAdminClient();

  const [{ data: orders }, { data: shops }] = await Promise.all([
    admin
      .from("orders")
      .select("id, order_number, status, total_paise, commission_paise, merchant_paise, payment_method, payment_status, created_at, shop_id, buyer_id, shops (name, city), profiles (full_name)")
      .order("created_at", { ascending: false })
      .limit(80),
    admin.from("shops").select("id, name"),
  ]);

  return (
    <div>
      <div className="mb-5">
        <p className="mb-1 text-[11px] uppercase tracking-[0.12em] text-muted">Platform console</p>
        <h1 className="display text-[28px] text-ink">Order monitor</h1>
        <p className="text-[13px] text-muted">New orders arrive in real time from every approved shop.</p>
      </div>
      <AdminOrdersLive initialOrders={(orders ?? []) as never} shops={shops ?? []} />
    </div>
  );
}
