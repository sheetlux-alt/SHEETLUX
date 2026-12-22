import { NextResponse, type NextRequest } from "next/server";
import { createAdminClient } from "@/lib/supabase/admin";
import { authenticateAgent } from "@/lib/agent";

export async function POST(request: NextRequest) {
  const device = await authenticateAgent(request);
  if (!device) return NextResponse.json({ error: "Unauthorized" }, { status: 401 });

  let body: {
    agent_version?: string;
    printers?: Array<{ name: string; model?: string; driver?: string; is_default?: boolean }>;
  } = {};
  try {
    body = await request.json();
  } catch {
    body = {};
  }

  const admin = createAdminClient();
  await admin
    .from("print_devices")
    .update({
      status: "online",
      last_seen_at: new Date().toISOString(),
      agent_version: body.agent_version?.slice(0, 40) ?? null,
    })
    .eq("id", device.id);

  if (Array.isArray(body.printers) && body.printers.length) {
    await admin.from("printers").upsert(
      body.printers.slice(0, 20).map((printer) => ({
        device_id: device.id,
        name: String(printer.name).slice(0, 120),
        model: printer.model?.slice(0, 120) ?? null,
        driver: printer.driver?.slice(0, 120) ?? null,
        is_default: Boolean(printer.is_default),
      })),
      { onConflict: "device_id,name" },
    );
  }

  const { data: job } = await admin
    .from("print_jobs")
    .select("id")
    .eq("shop_id", device.shop_id)
    .eq("status", "queued")
    .limit(1)
    .maybeSingle();

  return NextResponse.json({ ok: true, shop: device.shop?.name ?? null, queued_jobs: job ? 1 : 0 });
}
