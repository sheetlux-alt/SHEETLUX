import { z } from "zod";

export const printItemSchema = z.object({
  file_name: z.string().min(1).max(200),
  page_count: z.number().int().min(1).max(2000),
  selected_pages: z.number().int().min(1).max(2000),
  copies: z.number().int().min(1).max(1000),
  paper_size: z.enum(["A4", "A3", "A5", "Letter"]),
  colour: z.enum(["bw", "colour"]),
  sides: z.enum(["single", "double"]),
  page_layout: z.union([z.literal(1), z.literal(2), z.literal(4), z.literal(6), z.literal(9)]),
  orientation: z.enum(["portrait", "landscape"]),
});

export const quoteSchema = z.object({
  shopId: z.string().uuid(),
  items: z.array(printItemSchema).min(1).max(20),
  services: z
    .array(z.object({ id: z.string().uuid(), qty: z.number().int().min(1).max(5000) }))
    .max(20)
    .default([]),
});

export const orderSchema = quoteSchema.extend({
  paymentMethod: z.enum(["online", "cash_at_store"]),
  notes: z.string().max(1000).optional().nullable(),
  files: z
    .array(
      z.object({
        storage_path: z.string().min(1),
        file_name: z.string().min(1).max(200),
        size_bytes: z.number().int().min(0),
        mime_type: z.string().min(1),
        page_count: z.number().int().min(1),
      }),
    )
    .min(1)
    .max(20),
});

export const applicationSchema = z.object({
  full_name: z.string().trim().min(2).max(120),
  phone: z.string().trim().regex(/^[0-9+\-\s]{8,16}$/, "Enter a valid phone number"),
  store_name: z.string().trim().min(2).max(120),
  store_description: z.string().trim().max(1200).optional().default(""),
  store_category: z.string().trim().max(80).optional().default("Xerox and printing"),
  store_phone: z.string().trim().max(20).optional().default(""),
  store_email: z.string().trim().email().optional().or(z.literal("")),
  city: z.string().trim().min(2).max(80),
  area: z.string().trim().max(120).optional().default(""),
  district: z.string().trim().max(80).optional().default(""),
  state: z.string().trim().max(80).optional().default(""),
  pincode: z.string().trim().regex(/^[1-9][0-9]{5}$/, "Enter a 6 digit PIN code"),
  address_line: z.string().trim().min(5).max(300),
  latitude: z.coerce.number().min(-90).max(90).optional().nullable(),
  longitude: z.coerce.number().min(-180).max(180).optional().nullable(),
  opening_hours: z.record(z.object({ open: z.string(), close: z.string(), closed: z.boolean().optional() })).default({}),
  working_days: z.array(z.number().int().min(0).max(6)).default([1, 2, 3, 4, 5, 6]),
  services: z.array(z.string().max(40)).default([]),
  paper_sizes: z.array(z.enum(["A4", "A3", "A5", "Letter"])).min(1).default(["A4"]),
  printer_count: z.coerce.number().int().min(1).max(50).default(1),
});

export const priceRuleSchema = z.object({
  paper_size: z.enum(["A4", "A3", "A5", "Letter"]),
  colour: z.enum(["bw", "colour"]),
  sides: z.enum(["single", "double"]),
  price_paise: z.number().int().min(0).max(100000),
  is_active: z.boolean().default(true),
});

export function firstError(error: z.ZodError) {
  return error.issues[0]?.message ?? "Check the form and try again.";
}
