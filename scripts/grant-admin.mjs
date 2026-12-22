#!/usr/bin/env node
/**
 * Bootstrap a super administrator.
 *
 * Usage (server machine only, never in a browser):
 *   node scripts/grant-admin.mjs owner@example.com
 *
 * Reads NEXT_PUBLIC_SUPABASE_URL and SUPABASE_SERVICE_ROLE_KEY from the
 * environment or from .env.local. This is the only supported way to create
 * the first admin. There is no public endpoint that can grant the role.
 */
import fs from "node:fs";
import { createClient } from "@supabase/supabase-js";

function loadEnvLocal() {
  const path = new URL("../.env.local", import.meta.url);
  if (!fs.existsSync(path)) return;
  for (const line of fs.readFileSync(path, "utf8").split(/\r?\n/)) {
    const match = line.match(/^\s*([A-Z0-9_]+)\s*=\s*(.*)\s*$/);
    if (match && !process.env[match[1]]) {
      process.env[match[1]] = match[2].replace(/^["']|["']$/g, "");
    }
  }
}

loadEnvLocal();

const email = process.argv[2];
if (!email) {
  console.error("Usage: node scripts/grant-admin.mjs <email>");
  process.exit(1);
}

const url = process.env.NEXT_PUBLIC_SUPABASE_URL;
const key = process.env.SUPABASE_SERVICE_ROLE_KEY;
if (!url || !key) {
  console.error("Set NEXT_PUBLIC_SUPABASE_URL and SUPABASE_SERVICE_ROLE_KEY first.");
  process.exit(1);
}

const supabase = createClient(url, key, { auth: { persistSession: false } });
const { data, error } = await supabase.auth.admin.listUsers({ page: 1, perPage: 200 });
if (error) {
  console.error("Could not list users:", error.message);
  process.exit(1);
}

const user = data.users.find((u) => u.email?.toLowerCase() === email.toLowerCase());
if (!user) {
  console.error(`No user with email ${email}. Create the account in the app first.`);
  process.exit(1);
}

const { error: roleError } = await supabase
  .from("user_roles")
  .upsert({ user_id: user.id, role: "admin" }, { onConflict: "user_id,role" });
if (roleError) {
  console.error("Could not grant admin:", roleError.message);
  process.exit(1);
}

await supabase.from("audit_logs").insert({
  actor_id: user.id,
  action: "admin.granted_by_script",
  entity: "user",
  entity_id: user.id,
  meta: { email },
});

console.log(`Granted admin to ${email} (${user.id}).`);
