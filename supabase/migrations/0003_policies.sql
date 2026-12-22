-- Row Level Security. Everything is denied unless a policy allows it.
alter table profiles enable row level security;
alter table user_roles enable row level security;
alter table merchant_applications enable row level security;
alter table shops enable row level security;
alter table shop_members enable row level security;
alter table shop_price_rules enable row level security;
alter table shop_services enable row level security;
alter table orders enable row level security;
alter table order_items enable row level security;
alter table order_files enable row level security;
alter table order_status_history enable row level security;
alter table payments enable row level security;
alter table payment_events enable row level security;
alter table platform_settings enable row level security;
alter table commission_rules enable row level security;
alter table commission_ledger enable row level security;
alter table monthly_statements enable row level security;
alter table print_devices enable row level security;
alter table device_pairing_codes enable row level security;
alter table printers enable row level security;
alter table print_jobs enable row level security;
alter table notifications enable row level security;
alter table audit_logs enable row level security;
alter table reviews enable row level security;

-- profiles
create policy profiles_select on profiles for select to authenticated
  using (id = auth.uid() or public.is_admin()
         or exists (select 1 from orders o where o.buyer_id = profiles.id and public.is_shop_member(o.shop_id)));
create policy profiles_insert on profiles for insert to authenticated with check (id = auth.uid());
create policy profiles_update on profiles for update to authenticated
  using (id = auth.uid()) with check (id = auth.uid());

-- roles: readable by the owner and admins, never writable by clients
create policy user_roles_select on user_roles for select to authenticated
  using (user_id = auth.uid() or public.is_admin());

-- merchant applications
create policy applications_select on merchant_applications for select to authenticated
  using (user_id = auth.uid() or public.is_admin());
create policy applications_insert on merchant_applications for insert to authenticated
  with check (user_id = auth.uid() and status = 'pending');
create policy applications_update on merchant_applications for update to authenticated
  using (user_id = auth.uid() and status in ('pending', 'needs_info', 'rejected'))
  with check (user_id = auth.uid());

-- shops
create policy shops_select on shops for select to anon, authenticated
  using (is_public or public.is_shop_member(id) or public.is_admin());
create policy shops_update on shops for update to authenticated
  using (public.is_shop_member(id)) with check (public.is_shop_member(id));

-- shop members
create policy shop_members_select on shop_members for select to authenticated
  using (user_id = auth.uid() or public.is_admin());

-- pricing
create policy price_rules_select on shop_price_rules for select to anon, authenticated
  using (exists (select 1 from shops s where s.id = shop_id and (s.is_public or public.is_shop_member(s.id) or public.is_admin())));
create policy price_rules_write on shop_price_rules for all to authenticated
  using (public.is_shop_member(shop_id)) with check (public.is_shop_member(shop_id));

create policy shop_services_select on shop_services for select to anon, authenticated
  using (exists (select 1 from shops s where s.id = shop_id and (s.is_public or public.is_shop_member(s.id) or public.is_admin())));
create policy shop_services_write on shop_services for all to authenticated
  using (public.is_shop_member(shop_id)) with check (public.is_shop_member(shop_id));

-- orders: read-only to clients, writes go through create_print_order and trusted actions
create policy orders_select on orders for select to authenticated
  using (buyer_id = auth.uid() or public.is_shop_member(shop_id) or public.is_admin());
create policy order_items_select on order_items for select to authenticated
  using (exists (select 1 from orders o where o.id = order_id and
    (o.buyer_id = auth.uid() or public.is_shop_member(o.shop_id) or public.is_admin())));
create policy order_files_select on order_files for select to authenticated
  using (exists (select 1 from orders o where o.id = order_id and
    (o.buyer_id = auth.uid() or public.is_shop_member(o.shop_id) or public.is_admin())));
create policy order_history_select on order_status_history for select to authenticated
  using (exists (select 1 from orders o where o.id = order_id and
    (o.buyer_id = auth.uid() or public.is_shop_member(o.shop_id) or public.is_admin())));

-- payments
create policy payments_select on payments for select to authenticated
  using (public.is_admin() or exists (select 1 from orders o where o.id = order_id and o.buyer_id = auth.uid()));
create policy payment_events_select on payment_events for select to authenticated
  using (public.is_admin());

-- platform settings
create policy settings_select on platform_settings for select to authenticated
  using (public.is_admin());
create policy settings_update on platform_settings for update to authenticated
  using (public.is_admin()) with check (public.is_admin());

-- money
create policy commission_rules_select on commission_rules for select to authenticated
  using (public.is_admin());
create policy commission_rules_write on commission_rules for all to authenticated
  using (public.is_admin()) with check (public.is_admin());

create policy commission_ledger_select on commission_ledger for select to authenticated
  using (public.is_admin() or public.is_shop_member(shop_id));

create policy statements_select on monthly_statements for select to authenticated
  using (public.is_admin() or public.is_shop_member(shop_id));

-- devices
create policy devices_select on print_devices for select to authenticated
  using (public.is_admin() or public.is_shop_member(shop_id));
create policy devices_update on print_devices for update to authenticated
  using (public.is_shop_member(shop_id)) with check (public.is_shop_member(shop_id));
create policy pairing_codes_select on device_pairing_codes for select to authenticated
  using (public.is_admin() or public.is_shop_member(shop_id));
create policy printers_select on printers for select to authenticated
  using (public.is_admin() or exists (select 1 from print_devices d where d.id = device_id and public.is_shop_member(d.shop_id)));
create policy print_jobs_select on print_jobs for select to authenticated
  using (public.is_admin() or public.is_shop_member(shop_id));

-- notifications
create policy notifications_select on notifications for select to authenticated
  using (user_id = auth.uid() or (shop_id is not null and public.is_shop_member(shop_id)) or public.is_admin());
create policy notifications_update on notifications for update to authenticated
  using (user_id = auth.uid()) with check (user_id = auth.uid());

-- audit: admins only
create policy audit_select on audit_logs for select to authenticated using (public.is_admin());

-- reviews
create policy reviews_select on reviews for select to anon, authenticated using (true);
create policy reviews_insert on reviews for insert to authenticated
  with check (buyer_id = auth.uid() and exists (
    select 1 from orders o where o.id = order_id and o.buyer_id = auth.uid()
      and o.status in ('collected', 'completed')
  ));

-- device token hashes are never readable by browser roles
revoke select on print_devices from anon, authenticated;
grant select (id, shop_id, name, device_uid, status, agent_version, last_seen_at, paired_at, revoked_at)
  on print_devices to authenticated;
grant update (name, status) on print_devices to authenticated;

-- public flags view: only what the storefront needs to render checkout
create or replace view public.public_platform_flags as
  select maintenance_mode, online_payment_enabled, cash_at_store_enabled, support_email
    from platform_settings where id = true;
grant select on public.public_platform_flags to anon, authenticated;

-- documents bucket stays private; only the service role can read or write it
create policy documents_no_client_access on storage.objects for all to anon, authenticated
  using (bucket_id = 'documents' and false)
  with check (bucket_id = 'documents' and false);

-- function grants
grant execute on function public.quote_print_order(uuid, jsonb, jsonb) to anon, authenticated;
grant execute on function public.create_print_order(uuid, jsonb, jsonb, jsonb, text, text) to authenticated;
grant execute on function public.approve_merchant_application(uuid, text) to authenticated;
grant execute on function public.reject_merchant_application(uuid, text) to authenticated;
grant execute on function public.set_shop_suspension(uuid, boolean, text) to authenticated;
grant execute on function public.generate_monthly_statements(date) to authenticated;
grant execute on function public.is_admin() to anon, authenticated;
grant execute on function public.is_shop_member(uuid) to anon, authenticated;
