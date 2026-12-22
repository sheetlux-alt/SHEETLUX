-- SheetLux server-side functions. All privileged logic lives here or in trusted route handlers.
-- A client never computes a price that is used for billing.

-- ---------- role helpers ----------
create or replace function public.is_admin()
returns boolean
language sql stable security definer set search_path = public
as $$
  select exists (
    select 1 from user_roles r where r.user_id = auth.uid() and r.role = 'admin'
  );
$$;

create or replace function public.is_shop_member(p_shop_id uuid)
returns boolean
language sql stable security definer set search_path = public
as $$
  select exists (
    select 1 from shop_members m where m.shop_id = p_shop_id and m.user_id = auth.uid()
  ) or exists (
    select 1 from shops s where s.id = p_shop_id and s.owner_id = auth.uid()
  );
$$;

-- ---------- pricing ----------
-- p_items: [{ page_count, selected_pages, copies, paper_size, colour, sides, page_layout, orientation, file_name }]
-- p_services: [{ id, qty }]
create or replace function public.quote_print_order(
  p_shop_id uuid,
  p_items jsonb,
  p_services jsonb default '[]'::jsonb
)
returns jsonb
language plpgsql stable security definer set search_path = public
as $$
declare
  v_item jsonb;
  v_svc jsonb;
  v_lines jsonb := '[]'::jsonb;
  v_service_lines jsonb := '[]'::jsonb;
  v_subtotal bigint := 0;
  v_services_total bigint := 0;
  v_pages int;
  v_selected int;
  v_copies int;
  v_layout int;
  v_sheets int;
  v_price bigint;
  v_paper text;
  v_colour text;
  v_sides text;
  v_orientation text;
  v_shop_ok boolean;
begin
  select exists (select 1 from shops where id = p_shop_id and is_public and operational_status = 'open')
    into v_shop_ok;
  if not v_shop_ok then
    raise exception 'SHOP_UNAVAILABLE' using hint = 'This shop is not accepting orders right now.';
  end if;

  if p_items is null or jsonb_typeof(p_items) <> 'array' or jsonb_array_length(p_items) = 0 then
    raise exception 'EMPTY_ITEMS' using hint = 'Add at least one document.';
  end if;
  if jsonb_array_length(p_items) > 20 then
    raise exception 'TOO_MANY_FILES' using hint = 'A maximum of 20 documents is allowed per order.';
  end if;

  for v_item in select value from jsonb_array_elements(p_items) loop
    v_pages := coalesce((v_item->>'page_count')::int, 1);
    if v_pages < 1 or v_pages > 2000 then
      raise exception 'BAD_PAGE_COUNT' using hint = 'Documents must have 1 to 2000 pages.';
    end if;

    v_selected := coalesce((v_item->>'selected_pages')::int, v_pages);
    if v_selected < 1 or v_selected > v_pages then
      raise exception 'BAD_SELECTION' using hint = 'The page selection is out of range.';
    end if;

    v_copies := coalesce((v_item->>'copies')::int, 1);
    if v_copies < 1 or v_copies > 1000 then
      raise exception 'BAD_COPIES' using hint = 'Copies must be between 1 and 1000.';
    end if;

    v_layout := coalesce((v_item->>'page_layout')::int, 1);
    if v_layout not in (1, 2, 4, 6, 9) then
      raise exception 'BAD_LAYOUT';
    end if;

    v_paper := coalesce(v_item->>'paper_size', 'A4');
    v_colour := coalesce(v_item->>'colour', 'bw');
    v_sides := coalesce(v_item->>'sides', 'single');
    v_orientation := coalesce(v_item->>'orientation', 'portrait');

    if v_paper not in ('A4', 'A3', 'A5', 'Letter') then raise exception 'BAD_PAPER'; end if;
    if v_colour not in ('bw', 'colour') then raise exception 'BAD_COLOUR'; end if;
    if v_sides not in ('single', 'double') then raise exception 'BAD_SIDES'; end if;
    if v_orientation not in ('portrait', 'landscape') then raise exception 'BAD_ORIENTATION'; end if;

    select price_paise into v_price
      from shop_price_rules
     where shop_id = p_shop_id and paper_size = v_paper and colour = v_colour and sides = v_sides and is_active;
    if v_price is null then
      raise exception 'PRICE_NOT_SET' using hint = 'This shop has not published a price for that combination yet.';
    end if;

    v_sheets := ceil(v_selected::numeric / v_layout)::int * v_copies;
    v_subtotal := v_subtotal + (v_sheets * v_price);

    v_lines := v_lines || jsonb_build_array(jsonb_build_object(
      'file_name', coalesce(v_item->>'file_name', 'document'),
      'page_count', v_pages,
      'selected_pages', v_selected,
      'copies', v_copies,
      'paper_size', v_paper,
      'colour', v_colour,
      'sides', v_sides,
      'page_layout', v_layout,
      'orientation', v_orientation,
      'unit_price_paise', v_price,
      'sheets', v_sheets,
      'amount_paise', v_sheets * v_price
    ));
  end loop;

  for v_svc in select value from jsonb_array_elements(coalesce(p_services, '[]'::jsonb)) loop
    select price_paise, label into v_price, v_paper
      from shop_services
     where shop_id = p_shop_id and id = (v_svc->>'id')::uuid and is_active;
    if v_price is null then
      raise exception 'SERVICE_UNAVAILABLE' using hint = 'A selected service is not available.';
    end if;
    v_selected := greatest(0, least(coalesce((v_svc->>'qty')::int, 1), 5000));
    if v_selected = 0 then continue; end if;
    v_services_total := v_services_total + (v_price * v_selected);
    v_service_lines := v_service_lines || jsonb_build_array(jsonb_build_object(
      'id', v_svc->>'id',
      'label', v_paper,
      'qty', v_selected,
      'unit_price_paise', v_price,
      'amount_paise', v_price * v_selected
    ));
  end loop;

  return jsonb_build_object(
    'shop_id', p_shop_id,
    'currency', 'INR',
    'lines', v_lines,
    'service_lines', v_service_lines,
    'subtotal_paise', v_subtotal,
    'services_paise', v_services_total,
    'total_paise', v_subtotal + v_services_total
  );
end;
$$;

create or replace function public.calc_commission(p_shop_id uuid, p_subtotal bigint)
returns jsonb
language plpgsql stable security definer set search_path = public
as $$
declare
  s platform_settings%rowtype;
  v_percent numeric(5, 2);
  v_type commission_type;
  v_monthly bigint;
  v_commission bigint;
begin
  select * into s from platform_settings where id = true;
  v_type := coalesce(s.commission_type, 'percentage');
  v_percent := coalesce(s.commission_percent, 0);
  v_monthly := coalesce(s.monthly_fee_paise, 0);

  select commission_override_percent into v_percent
    from shops where id = p_shop_id and commission_override_percent is not null;
  v_percent := coalesce(v_percent, s.commission_percent, 0);

  if v_type = 'fixed' then
    v_commission := 0;
  else
    v_commission := round(p_subtotal * v_percent / 100.0)::bigint;
  end if;

  return jsonb_build_object(
    'type', v_type,
    'percent', v_percent,
    'monthly_fee_paise', v_monthly,
    'commission_paise', v_commission,
    'merchant_paise', p_subtotal - v_commission,
    'calculated_at', now()
  );
end;
$$;

-- ---------- order creation (atomic) ----------
create or replace function public.create_print_order(
  p_shop_id uuid,
  p_items jsonb,
  p_services jsonb,
  p_files jsonb,
  p_payment_method text,
  p_notes text default null
)
returns jsonb
language plpgsql security definer set search_path = public
as $$
declare
  v_buyer uuid := auth.uid();
  v_settings platform_settings%rowtype;
  v_quote jsonb;
  v_commission jsonb;
  v_order_id uuid;
  v_order_number text;
  v_line jsonb;
  v_file jsonb;
  v_total bigint;
  v_commission_paise bigint;
begin
  if v_buyer is null then
    raise exception 'AUTH_REQUIRED';
  end if;

  select * into v_settings from platform_settings where id = true;
  if v_settings.maintenance_mode then
    raise exception 'MAINTENANCE_MODE' using hint = 'Ordering is paused for maintenance.';
  end if;
  if p_payment_method not in ('online', 'cash_at_store') then
    raise exception 'BAD_PAYMENT_METHOD';
  end if;
  if p_payment_method = 'online' and not v_settings.online_payment_enabled then
    raise exception 'ONLINE_PAYMENT_DISABLED';
  end if;
  if p_payment_method = 'cash_at_store' and not v_settings.cash_at_store_enabled then
    raise exception 'CASH_DISABLED';
  end if;

  v_quote := quote_print_order(p_shop_id, p_items, coalesce(p_services, '[]'::jsonb));
  v_total := (v_quote->>'total_paise')::bigint;
  if v_total <= 0 then
    raise exception 'ZERO_TOTAL';
  end if;
  v_commission := calc_commission(p_shop_id, v_total);
  v_commission_paise := (v_commission->>'commission_paise')::bigint;

  v_order_number := 'SL-' || to_char(now(), 'YYMMDD') || '-' ||
    upper(substr(encode(gen_random_bytes(4), 'hex'), 1, 6));

  insert into orders (
    order_number, buyer_id, shop_id, status, subtotal_paise, services_paise,
    total_paise, commission_paise, merchant_paise, payment_method, payment_status,
    commission_rule, price_snapshot, notes
  ) values (
    v_order_number, v_buyer, p_shop_id, 'pending',
    (v_quote->>'subtotal_paise')::bigint,
    (v_quote->>'services_paise')::bigint,
    v_total, v_commission_paise, v_total - v_commission_paise,
    p_payment_method::payment_method, 'pending',
    v_commission, v_quote, nullif(btrim(coalesce(p_notes, '')), '')
  ) returning id into v_order_id;

  for v_line in select value from jsonb_array_elements(v_quote->'lines') loop
    insert into order_items (
      order_id, file_name, page_count, selected_pages, copies, paper_size, colour,
      sides, page_layout, orientation, unit_price_paise, sheets, amount_paise, config
    ) values (
      v_order_id,
      v_line->>'file_name',
      (v_line->>'page_count')::int,
      (v_line->>'selected_pages')::int,
      (v_line->>'copies')::int,
      v_line->>'paper_size',
      v_line->>'colour',
      v_line->>'sides',
      (v_line->>'page_layout')::int,
      v_line->>'orientation',
      (v_line->>'unit_price_paise')::bigint,
      (v_line->>'sheets')::int,
      (v_line->>'amount_paise')::bigint,
      v_line
    );
  end loop;

  for v_file in select value from jsonb_array_elements(coalesce(p_files, '[]'::jsonb)) loop
    insert into order_files (
      order_id, storage_path, file_name, size_bytes, mime_type, checksum, page_count
    ) values (
      v_order_id,
      v_file->>'storage_path',
      v_file->>'file_name',
      coalesce((v_file->>'size_bytes')::bigint, 0),
      coalesce(v_file->>'mime_type', 'application/pdf'),
      v_file->>'checksum',
      coalesce((v_file->>'page_count')::int, 1)
    );
  end loop;

  insert into commission_ledger (order_id, shop_id, gross_paise, commission_paise, merchant_paise, rule_snapshot)
  values (v_order_id, p_shop_id, v_total, v_commission_paise, v_total - v_commission_paise, v_commission);

  insert into order_status_history (order_id, from_status, to_status, actor_id, note)
  values (v_order_id, null, 'pending', v_buyer, 'Order created');

  return jsonb_build_object(
    'order_id', v_order_id,
    'order_number', v_order_number,
    'total_paise', v_total,
    'commission_paise', v_commission_paise,
    'merchant_paise', v_total - v_commission_paise,
    'payment_method', p_payment_method
  );
end;
$$;

-- ---------- merchant approval ----------
create or replace function public.approve_merchant_application(p_application_id uuid, p_note text default null)
returns jsonb
language plpgsql security definer set search_path = public
as $$
declare
  a merchant_applications%rowtype;
  v_shop_id uuid;
  v_slug text;
begin
  if not is_admin() then raise exception 'FORBIDDEN'; end if;

  select * into a from merchant_applications where id = p_application_id for update;
  if not found then raise exception 'APPLICATION_NOT_FOUND'; end if;
  if a.status = 'approved' then raise exception 'ALREADY_APPROVED'; end if;

  select s.id into v_shop_id from shops s where s.application_id = a.id limit 1;
  v_slug := lower(regexp_replace(coalesce(a.store_name, 'shop'), '[^a-zA-Z0-9]+', '-', 'g'));
  v_slug := trim(both '-' from v_slug) || '-' || substr(a.id::text, 1, 6);

  if v_shop_id is null then
    insert into shops (
      owner_id, application_id, name, slug, description, category, contact_phone, contact_email,
      logo_url, cover_url, country, state, district, city, area, pincode, address_line,
      latitude, longitude, opening_hours, working_days, services, paper_sizes, is_public
    ) values (
      a.user_id, a.id, a.store_name, v_slug, a.store_description, a.store_category,
      a.store_phone, a.store_email, a.logo_url, a.cover_url, a.country, a.state, a.district,
      a.city, a.area, a.pincode, a.address_line, a.latitude, a.longitude,
      a.opening_hours, a.working_days, a.services, a.paper_sizes, true
    ) returning id into v_shop_id;
  else
    update shops set
      name = a.store_name, description = a.store_description, category = a.store_category,
      contact_phone = a.store_phone, contact_email = a.store_email, logo_url = a.logo_url,
      cover_url = a.cover_url, country = a.country, state = a.state, district = a.district,
      city = a.city, area = a.area, pincode = a.pincode, address_line = a.address_line,
      latitude = a.latitude, longitude = a.longitude, opening_hours = a.opening_hours,
      working_days = a.working_days, services = a.services, paper_sizes = a.paper_sizes,
      is_public = true, updated_at = now()
    where id = v_shop_id;
  end if;

  insert into shop_members (shop_id, user_id, role) values (v_shop_id, a.user_id, 'owner')
  on conflict (shop_id, user_id) do nothing;

  insert into user_roles (user_id, role) values (a.user_id, 'merchant')
  on conflict (user_id, role) do nothing;

  update merchant_applications set
    status = 'approved', admin_note = p_note, reviewed_by = auth.uid(),
    reviewed_at = now(), rejected_reason = null, updated_at = now()
  where id = a.id;

  insert into audit_logs (actor_id, action, entity, entity_id, meta)
  values (auth.uid(), 'merchant.approved', 'merchant_application', a.id,
          jsonb_build_object('shop_id', v_shop_id, 'note', p_note));

  insert into notifications (user_id, kind, title, body, data)
  values (a.user_id, 'application_approved', 'Your store is approved',
          'You can now open your Partner Desk and publish prices.', jsonb_build_object('shop_id', v_shop_id));

  return jsonb_build_object('shop_id', v_shop_id, 'status', 'approved');
end;
$$;

create or replace function public.reject_merchant_application(p_application_id uuid, p_reason text)
returns void
language plpgsql security definer set search_path = public
as $$
declare
  a merchant_applications%rowtype;
begin
  if not is_admin() then raise exception 'FORBIDDEN'; end if;
  if coalesce(btrim(p_reason), '') = '' then raise exception 'REASON_REQUIRED'; end if;

  select * into a from merchant_applications where id = p_application_id for update;
  if not found then raise exception 'APPLICATION_NOT_FOUND'; end if;

  update merchant_applications set
    status = 'rejected', rejected_reason = p_reason, reviewed_by = auth.uid(),
    reviewed_at = now(), updated_at = now()
  where id = a.id;

  update shops set is_public = false, updated_at = now() where application_id = a.id;

  insert into audit_logs (actor_id, action, entity, entity_id, meta)
  values (auth.uid(), 'merchant.rejected', 'merchant_application', a.id, jsonb_build_object('reason', p_reason));

  insert into notifications (user_id, kind, title, body, data)
  values (a.user_id, 'application_rejected', 'Application update needed', p_reason,
          jsonb_build_object('application_id', a.id));
end;
$$;

create or replace function public.set_shop_suspension(p_shop_id uuid, p_suspended boolean, p_reason text default null)
returns void
language plpgsql security definer set search_path = public
as $$
begin
  if not is_admin() then raise exception 'FORBIDDEN'; end if;
  update shops set is_public = not p_suspended, updated_at = now() where id = p_shop_id;
  update merchant_applications set status = case when p_suspended then 'suspended' else 'approved' end,
    updated_at = now()
    where id = (select application_id from shops where id = p_shop_id);
  insert into audit_logs (actor_id, action, entity, entity_id, meta)
  values (auth.uid(), case when p_suspended then 'shop.suspended' else 'shop.reactivated' end,
          'shop', p_shop_id, jsonb_build_object('reason', p_reason));
end;
$$;

-- ---------- printing agent ----------
create or replace function public.claim_next_print_job(p_device_id uuid)
returns setof print_jobs
language plpgsql security definer set search_path = public
as $$
begin
  return query
  with next_job as (
    select j.id
      from print_jobs j
      join print_devices d on d.id = p_device_id
     where j.shop_id = d.shop_id
       and d.revoked_at is null
       and j.status = 'queued'
     order by j.created_at
     limit 1
     for update of j skip locked
  )
  update print_jobs pj
     set status = 'claimed', device_id = p_device_id, claimed_at = now(),
         attempts = pj.attempts + 1, updated_at = now()
   where pj.id in (select id from next_job)
  returning pj.*;
end;
$$;

create or replace function public.update_print_job_status(
  p_job_id uuid, p_device_id uuid, p_status print_job_status, p_error text default null
)
returns void
language plpgsql security definer set search_path = public
as $$
declare
  j print_jobs%rowtype;
begin
  select * into j from print_jobs where id = p_job_id for update;
  if not found then raise exception 'JOB_NOT_FOUND'; end if;
  if j.device_id is distinct from p_device_id then raise exception 'JOB_NOT_OWNED'; end if;

  update print_jobs set status = p_status, error = nullif(p_error, ''),
    spooled_at = case when p_status = 'spooled' then now() else spooled_at end,
    completed_at = case when p_status in ('completed', 'failed', 'cancelled') then now() else completed_at end,
    updated_at = now()
  where id = p_job_id;

  if p_status = 'spooled' then
    update orders set status = 'printing', updated_at = now()
     where id = j.order_id and status in ('accepted', 'queued', 'processing');
  elsif p_status = 'completed' then
    update orders set status = 'completed', updated_at = now()
     where id = j.order_id and status = 'printing';
    update commission_ledger set status = 'settled', settled_at = now()
     where order_id = j.order_id and status = 'pending';
  elsif p_status = 'failed' then
    insert into notifications (shop_id, kind, title, body, data)
    values (j.shop_id, 'print_failed', 'Print job failed',
            coalesce(p_error, 'The printer reported a failure.'), jsonb_build_object('job_id', j.id, 'order_id', j.order_id));
  end if;
end;
$$;

-- ---------- statements ----------
create or replace function public.generate_monthly_statements(p_period date)
returns int
language plpgsql security definer set search_path = public
as $$
declare
  v_count int := 0;
  s platform_settings%rowtype;
begin
  if not is_admin() then raise exception 'FORBIDDEN'; end if;
  select * into s from platform_settings where id = true;

  insert into monthly_statements (shop_id, period, gross_paise, commission_paise, fixed_fee_paise, payable_paise)
  select l.shop_id, date_trunc('month', p_period)::date,
         coalesce(sum(o.total_paise), 0),
         coalesce(sum(l.commission_paise), 0),
         case when s.commission_type in ('fixed', 'hybrid') then s.monthly_fee_paise else 0 end,
         coalesce(sum(l.merchant_paise), 0)
           - case when s.commission_type in ('fixed', 'hybrid') then s.monthly_fee_paise else 0 end
    from commission_ledger l
    join orders o on o.id = l.order_id
   where l.status <> 'reversed'
     and date_trunc('month', o.created_at)::date = date_trunc('month', p_period)::date
   group by l.shop_id
  on conflict (shop_id, period) do update set
    gross_paise = excluded.gross_paise,
    commission_paise = excluded.commission_paise,
    fixed_fee_paise = excluded.fixed_fee_paise,
    payable_paise = excluded.payable_paise,
    generated_at = now();
  get diagnostics v_count = row_count;
  return v_count;
end;
$$;

-- ---------- triggers ----------
create or replace function public.handle_new_user()
returns trigger
language plpgsql security definer set search_path = public
as $$
begin
  insert into profiles (id, full_name, avatar_url)
  values (new.id, new.raw_user_meta_data->>'full_name', new.raw_user_meta_data->>'avatar_url')
  on conflict (id) do nothing;
  insert into user_roles (user_id, role) values (new.id, 'buyer')
  on conflict (user_id, role) do nothing;
  return new;
end;
$$;

drop trigger if exists on_auth_user_created on auth.users;
create trigger on_auth_user_created after insert on auth.users
for each row execute function public.handle_new_user();

create or replace function public.touch_updated_at()
returns trigger language plpgsql as $$
begin
  new.updated_at = now();
  return new;
end;
$$;

do $$
declare t text;
begin
  foreach t in array array['profiles', 'merchant_applications', 'shops', 'shop_price_rules', 'orders', 'payments', 'print_jobs', 'print_devices']
  loop
    execute format('drop trigger if exists set_updated_at on %I', t);
    execute format('create trigger set_updated_at before update on %I for each row execute function public.touch_updated_at()', t);
  end loop;
end $$;

create or replace function public.on_order_created()
returns trigger
language plpgsql security definer set search_path = public
as $$
declare
  v_shop_name text;
begin
  select name into v_shop_name from shops where id = new.shop_id;

  insert into notifications (user_id, kind, title, body, data)
  values (new.buyer_id, 'order_placed', 'Order placed',
          'Order ' || new.order_number || ' was sent to ' || coalesce(v_shop_name, 'the shop') || '.',
          jsonb_build_object('order_id', new.id, 'order_number', new.order_number));

  insert into notifications (user_id, shop_id, kind, title, body, data)
  select m.user_id, new.shop_id, 'order_new', 'New order ' || new.order_number,
         'A new print order needs your review.', jsonb_build_object('order_id', new.id, 'total_paise', new.total_paise)
    from shop_members m where m.shop_id = new.shop_id;

  insert into notifications (user_id, kind, title, body, data)
  select r.user_id, 'admin_order_new', 'New order ' || new.order_number,
         'A new order was placed at ' || coalesce(v_shop_name, 'a shop') || '.',
         jsonb_build_object('order_id', new.id, 'shop_id', new.shop_id, 'total_paise', new.total_paise)
    from user_roles r where r.role = 'admin';

  return new;
end;
$$;

drop trigger if exists on_order_created on orders;
create trigger on_order_created after insert on orders
for each row execute function public.on_order_created();

create or replace function public.on_order_status_change()
returns trigger
language plpgsql security definer set search_path = public
as $$
declare
  v_title text;
  v_body text;
begin
  if new.status = old.status then return new; end if;

  insert into order_status_history (order_id, from_status, to_status, actor_id, note)
  values (new.id, old.status, new.status, auth.uid(), null);

  v_title := case new.status
    when 'accepted' then 'Order accepted'
    when 'printing' then 'Printing started'
    when 'completed' then 'Printing completed'
    when 'ready_for_collection' then 'Ready for collection'
    when 'collected' then 'Order collected'
    when 'rejected' then 'Order declined'
    when 'cancelled' then 'Order cancelled'
    when 'refunded' then 'Refund completed'
    when 'failed' then 'Order failed'
    else 'Order updated' end;
  v_body := 'Order ' || new.order_number || ' is now ' || replace(new.status::text, '_', ' ') || '.';

  insert into notifications (user_id, kind, title, body, data)
  values (new.buyer_id, 'order_' || new.status::text, v_title, v_body,
          jsonb_build_object('order_id', new.id, 'status', new.status));

  if new.status = 'cancelled' then
    insert into notifications (user_id, shop_id, kind, title, body, data)
    select m.user_id, new.shop_id, 'order_cancelled', v_title, v_body,
           jsonb_build_object('order_id', new.id)
      from shop_members m where m.shop_id = new.shop_id;
  end if;

  return new;
end;
$$;

drop trigger if exists on_order_status_change on orders;
create trigger on_order_status_change after update of status on orders
for each row execute function public.on_order_status_change();

create or replace function public.on_order_paid()
returns trigger
language plpgsql security definer set search_path = public
as $$
begin
  if new.payment_status = 'paid' and old.payment_status is distinct from 'paid' then
    update orders set payment_status = 'paid', status = 'accepted', updated_at = now()
     where id = new.order_id and status = 'pending';
    insert into notifications (user_id, kind, title, body, data)
    select m.user_id, 'payment_verified', 'Payment verified',
           'Payment for order ' || o.order_number || ' is confirmed.',
           jsonb_build_object('order_id', o.id)
      from orders o join shop_members m on m.shop_id = o.shop_id
     where o.id = new.order_id;
  end if;
  return new;
end;
$$;

drop trigger if exists on_payment_paid on payments;
create trigger on_payment_paid after update of status on payments
for each row execute function public.on_order_paid();

create or replace function public.guard_shop_update()
returns trigger language plpgsql security definer set search_path = public
as $$
begin
  if is_admin() then return new; end if;
  if new.owner_id is distinct from old.owner_id
     or new.is_public is distinct from old.is_public
     or new.commission_override_percent is distinct from old.commission_override_percent
     or new.slug is distinct from old.slug
     or new.application_id is distinct from old.application_id then
    raise exception 'PROTECTED_FIELDS';
  end if;
  return new;
end;
$$;

drop trigger if exists guard_shop_update on shops;
create trigger guard_shop_update before update on shops
for each row execute function public.guard_shop_update();

create or replace function public.guard_application_update()
returns trigger language plpgsql security definer set search_path = public
as $$
begin
  if is_admin() then return new; end if;
  -- A merchant may resubmit a rejected application, but may not approve
  -- or review anything themselves.
  if new.status is distinct from old.status
     and not (new.status = 'pending' and old.status in ('rejected', 'needs_info')) then
    raise exception 'PROTECTED_FIELDS';
  end if;
  if new.reviewed_by is distinct from old.reviewed_by
     or new.user_id is distinct from old.user_id then
    raise exception 'PROTECTED_FIELDS';
  end if;
  return new;
end;
$$;

drop trigger if exists guard_application_update on merchant_applications;
create trigger guard_application_update before update on merchant_applications
for each row execute function public.guard_application_update();

-- ---------- realtime ----------
alter publication supabase_realtime add table orders;
alter publication supabase_realtime add table order_status_history;
alter publication supabase_realtime add table notifications;
alter publication supabase_realtime add table print_jobs;
alter publication supabase_realtime add table print_devices;
alter publication supabase_realtime add table merchant_applications;

-- ---------- grants ----------
-- PUBLIC must be revoked too: Postgres grants EXECUTE to PUBLIC by default.
revoke execute on function public.claim_next_print_job(uuid) from public, anon, authenticated;
revoke execute on function public.update_print_job_status(uuid, uuid, print_job_status, text) from public, anon, authenticated;
revoke execute on function public.approve_merchant_application(uuid, text) from anon;
revoke execute on function public.reject_merchant_application(uuid, text) from anon;
revoke execute on function public.set_shop_suspension(uuid, boolean, text) from anon;
revoke execute on function public.generate_monthly_statements(date) from anon;
