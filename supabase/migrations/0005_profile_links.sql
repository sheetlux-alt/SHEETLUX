-- PostgREST can only embed a table through a direct foreign key.
-- Buyer names and audit actors live in profiles, so add explicit links.
-- The auth.users foreign keys remain in place; these are additional constraints.

alter table orders
  add constraint orders_buyer_profile_fkey
  foreign key (buyer_id) references profiles (id);

alter table audit_logs
  add constraint audit_logs_actor_profile_fkey
  foreign key (actor_id) references profiles (id);

-- Useful for the admin order monitor and buyer order lists.
create index if not exists orders_payment_status_idx on orders (payment_status, created_at desc);
create index if not exists orders_created_idx on orders (created_at desc);
