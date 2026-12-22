import { NextResponse, type NextRequest } from "next/server";
import { createAdminClient } from "@/lib/supabase/admin";
import { authenticateAgent } from "@/lib/agent";

const ALLOWED = new Set(["downloading", "rendered", "spooled", "printing", "completed", "failed"]);

export async function POST(request: NextRequest, context: { params: Promise<{ id: string }> }) {
  const device = await authenticateAgent(request);
  if (!device) return NextResponse.json({ error: "Unauthorized" }, { status: 401 });

  const { id } = await context.params;
  let body: { status?: string; error?: string };
  try {
    body = await request.json();
  } catch {
    return NextResponse.json({ error: "Invalid JSON" }, { status: 400 });
  }

  const status = String(body.status ?? "");
  if (!ALLOWED.has(status)) return NextResponse.json({ error: "Unsupported status" }, { status: 400 });

  const admin = createAdminClient();
  // The SQL function checks that this device owns the job.
  const { error } = await admin.rpc("update_print_job_status", {
    p_job_id: id,
    p_device_id: device.id,
    p_status: status,
    p_error: body.error?.slice(0, 500) ?? null,
  });

  if (error) return NextResponse.json({ error: error.message }, { status: 400 });
  return NextResponse.json({ ok: true });
}
