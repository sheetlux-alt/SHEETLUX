import { NextResponse, type NextRequest } from "next/server";
import { createAdminClient } from "@/lib/supabase/admin";
import { authenticateAgent } from "@/lib/agent";

/**
 * Atomically claims the next queued job for the agent's shop.
 * The claim is a single SQL statement with SKIP LOCKED, so two agents
 * can never receive the same job.
 */
export async function GET(request: NextRequest) {
  const device = await authenticateAgent(request);
  if (!device) return NextResponse.json({ error: "Unauthorized" }, { status: 401 });

  const admin = createAdminClient();
  const { data: jobs, error } = await admin.rpc("claim_next_print_job", { p_device_id: device.id });
  if (error) return NextResponse.json({ error: error.message }, { status: 500 });

  const job = Array.isArray(jobs) ? jobs[0] : jobs;
  if (!job) return NextResponse.json({ job: null });

  const [{ data: order }, { data: items }, { data: files }, { data: printer }] = await Promise.all([
    admin.from("orders").select("id, order_number, status").eq("id", job.order_id).maybeSingle(),
    admin.from("order_items").select("*").eq("order_id", job.order_id),
    admin.from("order_files").select("*").eq("order_id", job.order_id),
    admin
      .from("printers")
      .select("name, is_default")
      .eq("device_id", device.id)
      .eq("is_default", true)
      .maybeSingle(),
  ]);

  const documents = await Promise.all(
    (files ?? []).map(async (file) => {
      const { data } = await admin.storage.from("documents").createSignedUrl(file.storage_path, 600);
      return {
        file_name: file.file_name,
        mime_type: file.mime_type,
        page_count: file.page_count,
        download_url: data?.signedUrl ?? null,
        expires_in: 600,
      };
    }),
  );

  return NextResponse.json({
    job: {
      id: job.id,
      order_id: job.order_id,
      order_number: order?.order_number ?? null,
      attempts: job.attempts,
      printer: printer?.name ?? null,
      documents,
      items: (items ?? []).map((item) => ({
        file_name: item.file_name,
        page_count: item.page_count,
        selected_pages: item.selected_pages,
        copies: item.copies,
        paper_size: item.paper_size,
        colour: item.colour,
        sides: item.sides,
        page_layout: item.page_layout,
        orientation: item.orientation,
      })),
    },
  });
}
