import Link from "next/link";
import { requireUser } from "@/lib/auth";
import { createClient } from "@/lib/supabase/server";
import { Card, EmptyState } from "@/components/ui";
import { formatDate } from "@/lib/format";
import { MarkAllRead } from "@/components/mark-all-read";
import { Badge } from "@/components/ui";

export const dynamic = "force-dynamic";

export default async function NotificationsPage() {
  const user = await requireUser("/dashboard/notifications");
  const supabase = await createClient();
  const { data } = await supabase
    .from("notifications")
    .select("id, kind, title, body, data, read_at, created_at")
    .eq("user_id", user.id)
    .order("created_at", { ascending: false })
    .limit(60);

  const rows = data ?? [];
  const unread = rows.filter((n) => !n.read_at).length;

  return (
    <div>
      <div className="mb-6 flex items-end justify-between">
        <div>
          <p className="mb-1 text-[11px] uppercase tracking-[0.12em] text-muted">Buyer panel</p>
          <h1 className="display text-[28px] text-ink">Notifications</h1>
          <p className="text-[13px] text-muted">{unread} unread</p>
        </div>
        {unread ? <MarkAllRead /> : null}
      </div>

      <Card>
        {!rows.length ? (
          <EmptyState title="Nothing here yet" description="Order updates and account notices appear here." />
        ) : (
          <ul className="divide-y divide-line">
            {rows.map((n) => (
              <li key={n.id} className="flex items-start gap-3 px-5 py-4">
                <span className={`mt-1.5 h-2 w-2 shrink-0 rounded-full ${n.read_at ? "bg-line" : "bg-accent"}`} />
                <div className="min-w-0 flex-1">
                  <div className="flex flex-wrap items-center gap-2">
                    <p className="text-[13.5px] font-medium text-ink">{n.title}</p>
                    {!n.read_at ? <Badge tone="info">New</Badge> : null}
                  </div>
                  {n.body ? <p className="mt-0.5 text-[12.5px] text-muted">{n.body}</p> : null}
                  <p className="mt-1 text-[11px] text-muted">{formatDate(n.created_at)}</p>
                </div>
                {(n.data as { order_id?: string })?.order_id ? (
                  <Link href={`/dashboard/orders/${(n.data as { order_id: string }).order_id}`} className="text-[12px] text-accent hover:underline">
                    Open
                  </Link>
                ) : null}
              </li>
            ))}
          </ul>
        )}
      </Card>
    </div>
  );
}
