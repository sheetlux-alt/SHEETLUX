"use server";

import { revalidatePath } from "next/cache";
import { createAdminClient } from "@/lib/supabase/admin";
import { requireShop } from "@/lib/merchant";
import { writeAudit } from "@/lib/notify";

export async function createPairingCodeAction() {
  const { shopId, userId } = await requireShop();
  const admin = createAdminClient();
  const code = Array.from({ length: 8 }, () =>
    "ABCDEFGHJKLMNPQRSTUVWXYZ23456789"[Math.floor(Math.random() * 32)],
  ).join("");
  const expires = new Date(Date.now() + 15 * 60 * 1000).toISOString();

  const { error } = await admin.from("device_pairing_codes").insert({
    shop_id: shopId,
    code,
    created_by: userId,
    expires_at: expires,
  });
  if (error) return { ok: false as const, error: "Could not create a pairing code." };
  await writeAudit({ actorId: userId, action: "device.pairing_code_created", entity: "shop", entityId: shopId });
  revalidatePath("/partner-desk/devices");
  return { ok: true as const, code, expiresAt: expires };
}

export async function revokeDeviceAction(deviceId: string) {
  const { shopId, userId } = await requireShop();
  const admin = createAdminClient();
  await admin
    .from("print_devices")
    .update({ revoked_at: new Date().toISOString(), status: "offline" })
    .eq("id", deviceId)
    .eq("shop_id", shopId);
  await writeAudit({ actorId: userId, action: "device.revoked", entity: "print_device", entityId: deviceId });
  revalidatePath("/partner-desk/devices");
  return { ok: true as const };
}
