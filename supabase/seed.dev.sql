-- Development-only seed. Do not run this against production.
-- Creates demo prices for the first approved shop so the storefront is not empty.
-- Prices are examples only. Replace them from Partner Desk > Printing Prices.

insert into shop_price_rules (shop_id, paper_size, colour, sides, price_paise)
select s.id, v.paper_size, v.colour, v.sides, v.price_paise
from shops s
cross join (values
  ('A4', 'bw', 'single', 200::bigint),
  ('A4', 'bw', 'double', 300::bigint),
  ('A4', 'colour', 'single', 1000::bigint),
  ('A4', 'colour', 'double', 1800::bigint),
  ('A3', 'bw', 'single', 500::bigint),
  ('A3', 'colour', 'single', 2500::bigint),
  ('A5', 'bw', 'single', 150::bigint),
  ('A5', 'colour', 'single', 700::bigint)
) as v(paper_size, colour, sides, price_paise)
on conflict (shop_id, paper_size, colour, sides) do nothing;

insert into shop_services (shop_id, key, label, unit, price_paise)
select s.id, v.key, v.label, v.unit, v.price_paise
from shops s
cross join (values
  ('spiral', 'Spiral binding', 'per_copy', 4000::bigint),
  ('lamination', 'Lamination', 'per_sheet', 1500::bigint),
  ('staple', 'Staple and pin', 'per_copy', 500::bigint)
) as v(key, label, unit, price_paise)
on conflict (shop_id, key) do nothing;
