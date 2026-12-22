import { NextResponse, type NextRequest } from "next/server";
import { createAdminClient } from "@/lib/supabase/admin";
import { hashToken, newDeviceToken } from "@/lib/agent";

/**
 * One-time device pairing. The agent sends the shop's short-lived code.
 * The plain token is returned once and never stored by the server.
 */
export async function POST(request: NextRequest) {
  let body: {
    code?: string;
    device_name?: string;
    device_uid?: string;
    agent_version?: string;
    printers?: Array<{ name: string; model?: string; driver?: string; is_default?: boolean }>;
  };
  try {
    body = await request.json();
  } catch {
    return NextResponse.json({ error: "Invalid JSON" }, { status: 400 });
  }

  const code = String(body.code ?? "").trim().toUpperCase();
  const deviceName = String(body.device_name ?? "").trim().slice(0, 80);
  const deviceUid = String(body.device_uid ?? "").trim().slice(0, 120);
  if (!code || !deviceName || !deviceUid) {
    return NextResponse.json({ error: "code, device_name and device_uid are required" }, { status: 400 });
  }

  const admin = createAdminClient();
  const { data: pairing } = await admin
    .from("device_pairing_codes")
    .select("id, shop_id, code, expires_at, used_at")
    .eq("code", code)
    .maybeSingle();

  if (!pairing) return NextResponse.json({ error: "Invalid pairing code" }, { status: 404 });
  if (pairing.used_at) return NextResponse.json({ error: "This code was already used" }, { status: 409 });
  if (new Date(pairing.expires_at).getTime() < Date.now()) {
    return NextResponse.json({ error: "This code has expired" }, { status: 410 });
  }

  const { data: shop } = await admin
    .from("shops")
    .select("id, is_public")
    .eq("id", pairing.shop_id)
    .maybeSingle();
  if (!shop) return NextResponse.json({ error: "Shop not found" }, { status: 404 });

  // A machine id belongs to one shop. Re-pairing the same shop is allowed.
  const { data: existingDevice } = await admin
    .from("print_devices")
    .select("id, shop_id")
    .eq("device_uid", deviceUid)
    .maybeSingle();
  if (existingDevice && existingDevice.shop_id !== pairing.shop_id) {
    return NextResponse.json(
      { error: "This computer is already paired with another shop. Ask support to unlink it." },
      { status: 409 },
    );
  }

  const token = newDeviceToken();
  const { data: device, error } = await admin
    .from("print_devices")
    .upsert(
      {
        shop_id: pairing.shop_id,
        name: deviceName,
        device_uid: deviceUid,
        token_hash: hashToken(token),
        status: "online",
        agent_version: body.agent_version ?? null,
        last_seen_at: new Date().toISOString(),
        revoked_at: null,
      },
      { onConflict: "device_uid" },
    )
    .select("id")
    .single();

  if (error || !device) return NextResponse.json({ error: error?.message ?? "Pairing failed" }, { status: 500 });

  await admin
    .from("device_pairing_codes")
    .update({ used_at: new Date().toISOString() })
    .eq("id", pairing.id);

  const printers = (body.printers ?? []).slice(0, 20);
  if (printers.length) {
    await admin.from("printers").upsert(
      printers.map((printer) => ({
        device_id: device.id,
        name: String(printer.name).slice(0, 120),
        model: printer.model?.slice(0, 120) ?? null,
        driver: printer.driver?.slice(0, 120) ?? null,
        is_default: Boolean(printer.is_default),
      })),
      { onConflict: "device_id,name" },
    );
  }

  await admin.from("audit_logs").insert({
    action: "device.paired",
    entity: "print_device",
    entity_id: device.id,
    meta: { shop_id: pairing.shop_id, device_name: deviceName },
  });

  return NextResponse.json({
    device_id: device.id,
    shop_id: pairing.shop_id,
    token,
    message: "Store this token securely. It is shown once.",
  });
}
