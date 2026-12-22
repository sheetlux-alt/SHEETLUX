import Link from "next/link";
import { requireShop } from "@/lib/merchant";
import { createClient } from "@/lib/supabase/server";
import { Badge, Card, CardHeader, EmptyState } from "@/components/ui";
import { formatDate } from "@/lib/format";
import { RetryJob } from "@/components/retry-job";

export const dynamic = "force-dynamic";

type JobWithRelations = {
  orders?: { id?: string; order_number?: string } | { id?: string; order_number?: string }[] | null;
  print_devices?: { name?: string } | { name?: string }[] | null;
};

function jobOrder(job: JobWithRelations) {
  if (Array.isArray(job.orders)) return job.orders[0] ?? null;
  return job.orders ?? null;
}

function jobDeviceName(job: JobWithRelations) {
  if (Array.isArray(job.print_devices)) return job.print_devices[0]?.name ?? null;
  return job.print_devices?.name ?? null;
}

export default async function PrintQueuePage() {
  const { shopId } = await requireShop();
  const supabase = await createClient();

  const [{ data: jobs }, { data: devices }] = await Promise.all([
    supabase
      .from("print_jobs")
      .select("id, status, attempts, error, created_at, orders (order_number, id), print_devices (name)")
      .eq("shop_id", shopId)
      .order("created_at", { ascending: false })
      .limit(50),
    supabase.from("print_devices").select("id, name, status, last_seen_at").eq("shop_id", shopId),
  ]);

  const online = (devices ?? []).filter((d) => d.status === "online").length;

  return (
    <div>
      <div className="mb-5">
        <p className="mb-1 text-[11px] uppercase tracking-[0.12em] text-muted">Partner desk</p>
        <h1 className="display text-[28px] text-ink">Print queue</h1>
        <p className="text-[13px] text-muted">{online} device online. Jobs are claimed by one agent only.</p>
      </div>

      <Card>
        <CardHeader
          title="Jobs"
          description="Queued jobs wait for a paired Windows agent"
          action={<Link href="/partner-desk/devices" className="text-[12.5px] text-muted hover:text-ink">Devices</Link>}
        />
        {!jobs?.length ? (
          <EmptyState
            title="The queue is empty"
            description="Accept an order and use Print now to send it to the queue."
          />
        ) : (
          <div className="overflow-x-auto">
            <table className="data">
              <thead>
                <tr><th>Order</th><th>Device</th><th>Status</th><th>Attempts</th><th>Queued</th><th></th></tr>
              </thead>
              <tbody>
                {jobs.map((job) => (
                  <tr key={job.id}>
                    <td>
                      <Link href={`/partner-desk/orders/${jobOrder(job)?.id ?? ""}`} className="font-medium text-ink hover:underline">
                        {jobOrder(job)?.order_number ?? "Order"}
                      </Link>
                    </td>
                    <td className="text-muted">{jobDeviceName(job) ?? "Unclaimed"}</td>
                    <td>
                      <Badge tone={job.status === "failed" ? "danger" : job.status === "completed" ? "success" : "info"}>
                        {job.status}
                      </Badge>
                      {job.error ? <p className="mt-1 max-w-[240px] text-[11px] text-danger">{job.error}</p> : null}
                    </td>
                    <td className="text-muted">{job.attempts}</td>
                    <td className="whitespace-nowrap text-muted">{formatDate(job.created_at)}</td>
                    <td>{job.status === "failed" ? <RetryJob jobId={job.id} /> : null}</td>
                  </tr>
                ))}
              </tbody>
            </table>
          </div>
        )}
      </Card>

      <Card className="mt-5">
        <CardHeader title="How printing works" />
        <ol className="space-y-2 px-5 py-4 text-[13px] leading-relaxed text-muted">
          <li>1. You accept the order and click Print now. The job is queued.</li>
          <li>2. A paired Windows agent claims the job. Only one device can claim it.</li>
          <li>3. The agent downloads the file with a short-lived link and prints it.</li>
          <li>4. Status changes come back to this page, the buyer and the platform console.</li>
        </ol>
      </Card>
    </div>
  );
}
