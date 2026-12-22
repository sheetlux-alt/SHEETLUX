export type AppRole = "buyer" | "merchant" | "admin";

export type OrderStatus =
  | "pending"
  | "accepted"
  | "queued"
  | "processing"
  | "printing"
  | "completed"
  | "ready_for_collection"
  | "collected"
  | "rejected"
  | "cancelled"
  | "failed"
  | "refund_pending"
  | "refunded";

export type PaymentStatus = "pending" | "paid" | "failed" | "refunded" | "cancelled";
export type PaymentMethod = "online" | "cash_at_store";
export type ApplicationStatus = "pending" | "needs_info" | "approved" | "rejected" | "suspended";

export type Shop = {
  id: string;
  name: string;
  slug: string;
  description: string | null;
  city: string;
  area: string | null;
  pincode: string;
  address_line: string;
  state: string | null;
  latitude: number | null;
  longitude: number | null;
  opening_hours: Record<string, { open?: string; close?: string; closed?: boolean }>;
  working_days: number[];
  services: string[];
  paper_sizes: string[];
  contact_phone: string | null;
  contact_email: string | null;
  logo_url: string | null;
  cover_url: string | null;
  operational_status: string;
};

export type PriceRule = {
  id: string;
  shop_id: string;
  paper_size: string;
  colour: "bw" | "colour";
  sides: "single" | "double";
  price_paise: number;
  is_active: boolean;
};

export type ShopService = {
  id: string;
  shop_id: string;
  key: string;
  label: string;
  unit: "per_sheet" | "per_copy" | "per_order";
  price_paise: number;
  is_active: boolean;
};

export type PrintItem = {
  file_name: string;
  page_count: number;
  selected_pages: number;
  copies: number;
  paper_size: "A4" | "A3" | "A5" | "Letter";
  colour: "bw" | "colour";
  sides: "single" | "double";
  page_layout: 1 | 2 | 4 | 6 | 9;
  orientation: "portrait" | "landscape";
};

export type Quote = {
  shop_id: string;
  currency: "INR";
  lines: Array<
    PrintItem & {
      unit_price_paise: number;
      sheets: number;
      amount_paise: number;
    }
  >;
  service_lines: Array<{
    id: string;
    label: string;
    qty: number;
    unit_price_paise: number;
    amount_paise: number;
  }>;
  subtotal_paise: number;
  services_paise: number;
  total_paise: number;
};

export type OrderRow = {
  id: string;
  order_number: string;
  buyer_id: string;
  shop_id: string;
  status: OrderStatus;
  subtotal_paise: number;
  services_paise: number;
  total_paise: number;
  commission_paise: number;
  merchant_paise: number;
  payment_method: PaymentMethod;
  payment_status: PaymentStatus;
  notes: string | null;
  created_at: string;
  shops?: { name: string; city: string; slug: string } | null;
  profiles?: { full_name: string | null; phone: string | null } | null;
};

export type OrderItemRow = {
  id: string;
  order_id: string;
  file_name: string;
  page_count: number;
  selected_pages: number | null;
  copies: number;
  paper_size: string;
  colour: string;
  sides: string;
  page_layout: number;
  orientation: string;
  unit_price_paise: number;
  sheets: number;
  amount_paise: number;
};

export type PlatformFlags = {
  maintenance_mode: boolean;
  online_payment_enabled: boolean;
  cash_at_store_enabled: boolean;
  support_email: string;
};

export const inr = (paise: number) =>
  new Intl.NumberFormat("en-IN", {
    style: "currency",
    currency: "INR",
    maximumFractionDigits: 2,
  }).format((paise ?? 0) / 100);

export const ORDER_STATUS_LABEL: Record<OrderStatus, string> = {
  pending: "Pending",
  accepted: "Accepted",
  queued: "Queued",
  processing: "Processing",
  printing: "Printing",
  completed: "Completed",
  ready_for_collection: "Ready for collection",
  collected: "Collected",
  rejected: "Rejected",
  cancelled: "Cancelled",
  failed: "Failed",
  refund_pending: "Refund pending",
  refunded: "Refunded",
};

export const ORDER_FLOW: OrderStatus[] = [
  "pending",
  "accepted",
  "queued",
  "processing",
  "printing",
  "completed",
  "ready_for_collection",
  "collected",
];
