import { requireShop } from "@/lib/merchant";
import { createClient } from "@/lib/supabase/server";
import { Badge, Card, CardHeader } from "@/components/ui";
import { formatDate } from "@/lib/format";
import { PairDevice } from "@/components/pair-device";
import { RevokeDevice } from "@/components/revoke-device";

export const dynamic = "force-dynamic";

export default async function DevicesPage() {
  const { shopId } = await requireShop();
  const supabase = await createClient();

  const [{ data: devices }, { data: printers }, { data: codes }] = await Promise.all([
    supabase
      .from("print_devices")
      .select("id, name, device_uid, status, agent_version, last_seen_at, paired_at, revoked_at")
      .eq("shop_id", shopId)
      .order("paired_at", { ascending: false }),
    supabase.from("printers").select("id, device_id, name, model, is_default"),
    supabase
      .from("device_pairing_codes")
      .select("id, code, expires_at, used_at")
      .eq("shop_id", shopId)
      .order("created_at", { ascending: false })
      .limit(5),
  ]);

  const activeDevices = (devices ?? []).filter((d) => !d.revoked_at);

  return (
    <div>
      <div className="mb-5">
        <p className="mb-1 text-[11px] uppercase tracking-[0.12em] text-muted">Partner desk</p>
        <h1 className="display text-[28px] text-ink">Printer devices</h1>
        <p className="text-[13px] text-muted">Pair the SheetLux printing agent on the shop computer.</p>
      </div>

      <div className="grid gap-5 lg:grid-cols-[1.4fr_1fr]">
        <Card>
          <CardHeader title="Paired devices" description={`${activeDevices.length} active`} />
          {!devices?.length ? (
            <p className="px-5 py-5 text-[13px] text-muted">No device is paired yet.</p>
          ) : (
            <ul className="divide-y divide-line">
              {devices.map((device) => (
                <li key={device.id} className="px-5 py-4">
                  <div className="flex flex-wrap items-center justify-between gap-2">
                    <div>
                      <div className="flex items-center gap-2">
                        <p className="text-[13.5px] font-medium text-ink">{device.name}</p>
                        <Badge tone={device.revoked_at ? "neutral" : device.status === "online" ? "success" : "warning"}>
                          {device.revoked_at ? "revoked" : device.status}
                        </Badge>
                      </div>
                      <p className="font-mono text-[10.5px] text-muted">{device.device_uid}</p>
                      <p className="text-[11.5px] text-muted">
                        Agent {device.agent_version ?? "unknown"} · last seen {formatDate(device.last_seen_at)}
                      </p>
                    </div>
                    {!device.revoked_at ? <RevokeDevice deviceId={device.id} /> : null}
                  </div>
                  {printers?.filter((p) => p.device_id === device.id).length ? (
                    <p className="mt-2 text-[11.5px] text-muted">
                      Printers: {printers.filter((p) => p.device_id === device.id).map((p) => p.name).join(", ")}
                    </p>
                  ) : null}
                </li>
              ))}
            </ul>
          )}
        </Card>

        <div className="space-y-5">
          <Card>
            <CardHeader title="Pair a new device" description="Code is valid for 15 minutes and works once" />
            <div className="px-5 py-4">
              <PairDevice />
            </div>
          </Card>

          <Card>
            <CardHeader title="Recent pairing codes" />
            {!codes?.length ? (
              <p className="px-5 py-4 text-[13px] text-muted">No codes generated.</p>
            ) : (
              <ul className="divide-y divide-line">
                {codes.map((code) => (
                  <li key={code.id} className="flex items-center justify-between px-5 py-2.5 text-[12.5px]">
                    <span className="font-mono tracking-[0.15em] text-ink">{code.code}</span>
                    <span className="text-muted">{code.used_at ? "used" : formatDate(code.expires_at)}</span>
                  </li>
                ))}
              </ul>
            )}
          </Card>

          <Card>
            <CardHeader title="Install the agent" />
            <ol className="space-y-2 px-5 py-4 text-[12.5px] leading-relaxed text-muted">
              <li>1. Copy the SheetLux Print Agent build to the shop computer.</li>
              <li>2. Run <span className="font-mono text-ink">sheetlux-agent pair</span> and enter the code.</li>
              <li>3. Start the agent. It connects outbound; open no inbound ports.</li>
              <li>4. The device appears here as online within one minute.</li>
            </ol>
          </Card>
        </div>
      </div>
    </div>
  );
}
