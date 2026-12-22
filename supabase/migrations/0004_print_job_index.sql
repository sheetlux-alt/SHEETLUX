-- Only one active print job per order. Prevents duplicate printing.
create unique index if not exists one_active_job_per_order
  on print_jobs (order_id)
  where status in ('queued', 'claimed', 'downloading', 'rendered', 'spooled', 'printing');

-- A device only receives jobs for its own shop. Supporting index for the claim query.
create index if not exists print_jobs_claim_idx on print_jobs (shop_id, status, created_at);

-- Token lookup on every agent request.
create index if not exists print_devices_token_idx on print_devices (token_hash);
