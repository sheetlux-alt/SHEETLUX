import { requireAdmin } from "@/lib/auth";
import { createAdminClient } from "@/lib/supabase/admin";
import { Card, CardHeader, EmptyState } from "@/components/ui";
import { formatDate } from "@/lib/format";

export const dynamic = "force-dynamic";

export default async function AuditPage() {
  await requireAdmin();
  const admin = createAdminClient();
  const { data: logs } = await admin
    .from("audit_logs")
    .select("id, action, entity, entity_id, meta, created_at, profiles (full_name)")
    .order("created_at", { ascending: false })
    .limit(150);

  return (
    <div>
      <div className="mb-5">
        <p className="mb-1 text-[11px] uppercase tracking-[0.12em] text-muted">Platform console</p>
        <h1 className="display text-[28px] text-ink">Audit log</h1>
        <p className="text-[13px] text-muted">Every privileged action is recorded with the actor and time.</p>
      </div>

      <Card>
        <CardHeader title="Recent actions" />
        {!logs?.length ? (
          <EmptyState title="No actions recorded yet" />
        ) : (
          <div className="overflow-x-auto">
            <table className="data">
              <thead>
                <tr><th>Action</th><th>Actor</th><th>Entity</th><th>Details</th><th>Time</th></tr>
              </thead>
              <tbody>
                {logs.map((log) => (
                  <tr key={log.id}>
                    <td className="font-mono text-[11.5px] text-ink">{log.action}</td>
                    <td className="text-muted">{(log.profiles as { full_name?: string } | null)?.full_name ?? "System"}</td>
                    <td className="text-muted">{log.entity}</td>
                    <td className="max-w-[320px] truncate text-[11.5px] text-muted">{JSON.stringify(log.meta)}</td>
                    <td className="whitespace-nowrap text-muted">{formatDate(log.created_at)}</td>
                  </tr>
                ))}
              </tbody>
            </table>
          </div>
        )}
      </Card>
    </div>
  );
}
