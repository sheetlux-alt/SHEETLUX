import "server-only";
import { createAdminClient } from "@/lib/supabase/admin";

type NotificationInput = {
  userId?: string | null;
  shopId?: string | null;
  kind: string;
  title: string;
  body?: string | null;
  data?: Record<string, unknown>;
};

/** Persist a notification. Realtime delivers it to open dashboards. */
export async function notify(input: NotificationInput) {
  const admin = createAdminClient();
  await admin.from("notifications").insert({
    user_id: input.userId ?? null,
    shop_id: input.shopId ?? null,
    kind: input.kind,
    title: input.title,
    body: input.body ?? null,
    data: input.data ?? {},
  });
}

export async function notifyShopMembers(shopId: string, input: Omit<NotificationInput, "shopId">) {
  const admin = createAdminClient();
  const { data: members } = await admin.from("shop_members").select("user_id").eq("shop_id", shopId);
  if (!members?.length) return;
  await admin.from("notifications").insert(
    members.map((m) => ({
      user_id: m.user_id,
      shop_id: shopId,
      kind: input.kind,
      title: input.title,
      body: input.body ?? null,
      data: input.data ?? {},
    })),
  );
}

export async function notifyAdmins(input: Omit<NotificationInput, "userId">) {
  const admin = createAdminClient();
  const { data: admins } = await admin.from("user_roles").select("user_id").eq("role", "admin");
  if (!admins?.length) return;
  await admin.from("notifications").insert(
    admins.map((a) => ({
      user_id: a.user_id,
      shop_id: input.shopId ?? null,
      kind: input.kind,
      title: input.title,
      body: input.body ?? null,
      data: input.data ?? {},
    })),
  );
}

export async function writeAudit(input: {
  actorId: string;
  action: string;
  entity: string;
  entityId?: string | null;
  meta?: Record<string, unknown>;
}) {
  const admin = createAdminClient();
  await admin.from("audit_logs").insert({
    actor_id: input.actorId,
    action: input.action,
    entity: input.entity,
    entity_id: input.entityId ?? null,
    meta: input.meta ?? {},
  });
}
