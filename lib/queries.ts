import "server-only";
import { createClient } from "@/lib/supabase/server";
import type { PriceRule, Shop, ShopService } from "@/lib/types";

export type ShopWithDetail = Shop & {
  shop_price_rules: PriceRule[];
  shop_services: ShopService[];
  reviews: Array<{ rating: number }>;
};

const SHOP_FIELDS = `
  id, name, slug, description, city, area, pincode, address_line, state, latitude, longitude,
  opening_hours, working_days, services, paper_sizes, contact_phone, contact_email, logo_url, cover_url,
  operational_status, shop_price_rules (id, shop_id, paper_size, colour, sides, price_paise, is_active),
  shop_services (id, shop_id, key, label, unit, price_paise, is_active),
  reviews (rating)
`;

export async function listPublicShops(filters: {
  q?: string;
  service?: string;
  paper?: string;
  sort?: string;
  lat?: number;
  lng?: number;
}): Promise<ShopWithDetail[]> {
  const supabase = await createClient();
  let query = supabase
    .from("shops")
    .select(SHOP_FIELDS)
    .eq("is_public", true)
    .eq("operational_status", "open")
    .limit(60);

  if (filters.q) {
    const term = filters.q.replace(/[%,()]/g, " ").trim();
    if (term) {
      query = query.or(
        `name.ilike.%${term}%,city.ilike.%${term}%,area.ilike.%${term}%,pincode.ilike.%${term}%`,
      );
    }
  }
  if (filters.service) query = query.contains("services", [filters.service]);
  if (filters.paper) query = query.contains("paper_sizes", [filters.paper]);

  const { data, error } = await query.order("created_at", { ascending: false });
  if (error) throw new Error(error.message);

  let shops = (data ?? []) as unknown as ShopWithDetail[];

  if (filters.lat != null && filters.lng != null) {
    shops = shops
      .map((s) => ({
        ...s,
        _distance: s.latitude != null && s.longitude != null
          ? haversine(filters.lat!, filters.lng!, Number(s.latitude), Number(s.longitude))
          : Number.POSITIVE_INFINITY,
      }))
      .sort((a, b) => (a as { _distance: number })._distance - (b as { _distance: number })._distance) as ShopWithDetail[];
  } else if (filters.sort === "name") {
    shops.sort((a, b) => a.name.localeCompare(b.name));
  }

  return shops;
}

export async function getShopBySlug(slug: string): Promise<ShopWithDetail | null> {
  const supabase = await createClient();
  const { data, error } = await supabase
    .from("shops")
    .select(SHOP_FIELDS)
    .eq("slug", slug)
    .eq("is_public", true)
    .maybeSingle();
  if (error) throw new Error(error.message);
  return (data as unknown as ShopWithDetail) ?? null;
}

export function minPrice(shop: ShopWithDetail) {
  const prices = shop.shop_price_rules?.filter((p) => p.is_active).map((p) => p.price_paise) ?? [];
  return prices.length ? Math.min(...prices) : null;
}

export function ratingOf(shop: ShopWithDetail) {
  const ratings = shop.reviews?.map((r) => r.rating) ?? [];
  if (!ratings.length) return null;
  return {
    average: ratings.reduce((a, b) => a + b, 0) / ratings.length,
    count: ratings.length,
  };
}

export function haversine(lat1: number, lng1: number, lat2: number, lng2: number) {
  const R = 6371;
  const dLat = ((lat2 - lat1) * Math.PI) / 180;
  const dLng = ((lng2 - lng1) * Math.PI) / 180;
  const a =
    Math.sin(dLat / 2) ** 2 +
    Math.cos((lat1 * Math.PI) / 180) * Math.cos((lat2 * Math.PI) / 180) * Math.sin(dLng / 2) ** 2;
  return 2 * R * Math.atan2(Math.sqrt(a), Math.sqrt(1 - a));
}
