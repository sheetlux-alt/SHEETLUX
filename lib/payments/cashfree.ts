import "server-only";
import crypto from "node:crypto";

/**
 * Cashfree Payments REST helpers. Secrets never leave the server.
 * Docs: https://docs.cashfree.com/reference/pg-new-apis-endpoint
 * API version: 2023-08-01
 */

const API_VERSION = "2023-08-01";
const BASE_URL = "https://api.cashfree.com/pg";

export type CashfreeOrder = {
  cf_order_id: string | number;
  order_id: string;
  order_status: string;
  payment_session_id: string;
  order_amount: number;
  order_currency: string;
};

export type CashfreePayment = {
  cf_payment_id: string | number;
  payment_status: string;
  payment_amount: number;
  payment_method?: string | Record<string, unknown> | null;
  payment_message?: string | null;
  payment_time?: string | null;
};

function credentials() {
  const appId = process.env.CASHFREE_APP_ID;
  const secretKey = process.env.CASHFREE_SECRET_KEY;
  if (!appId || !secretKey) throw new Error("CASHFREE_NOT_CONFIGURED");
  return { appId, secretKey };
}

export function isCashfreeConfigured() {
  return Boolean(process.env.CASHFREE_APP_ID && process.env.CASHFREE_SECRET_KEY);
}

export function cashfreeMode(): "sandbox" | "production" {
  return process.env.CASHFREE_ENV === "production" ? "production" : "sandbox";
}

function apiHeaders(): Record<string, string> {
  const { appId, secretKey } = credentials();
  return {
    "x-client-id": appId,
    "x-client-secret": secretKey,
    "x-api-version": API_VERSION,
    "Content-Type": "application/json",
  };
}

export async function createCashfreeOrder(input: {
  providerOrderId: string;
  amountPaise: number;
  receipt: string;
  returnUrl: string;
  customer: {
    id: string;
    name?: string | null;
    email?: string | null;
    phone?: string | null;
  };
}): Promise<CashfreeOrder> {
  const customer: Record<string, string> = {
    customer_id: input.customer.id,
  };
  if (input.customer.name) customer.customer_name = input.customer.name;
  if (input.customer.email) customer.customer_email = input.customer.email;
  if (input.customer.phone) customer.customer_phone = input.customer.phone;

  const res = await fetch(`${BASE_URL}/orders`, {
    method: "POST",
    headers: apiHeaders(),
    body: JSON.stringify({
      order_id: input.providerOrderId,
      order_amount: Number((input.amountPaise / 100).toFixed(2)),
      order_currency: "INR",
      order_note: `SheetLux order ${input.receipt}`.slice(0, 200),
      customer_details: customer,
      order_meta: { return_url: input.returnUrl },
    }),
    cache: "no-store",
  });

  if (!res.ok) {
    const body = await res.text();
    throw new Error(`CASHFREE_ORDER_FAILED:${res.status}:${body.slice(0, 300)}`);
  }
  return (await res.json()) as CashfreeOrder;
}

export async function getCashfreeOrderPayments(providerOrderId: string): Promise<CashfreePayment[]> {
  const res = await fetch(`${BASE_URL}/orders/${encodeURIComponent(providerOrderId)}/payments`, {
    headers: apiHeaders(),
    cache: "no-store",
  });
  if (!res.ok) {
    const body = await res.text();
    throw new Error(`CASHFREE_PAYMENTS_FAILED:${res.status}:${body.slice(0, 300)}`);
  }
  const data = (await res.json()) as CashfreePayment[] | null;
  return Array.isArray(data) ? data : [];
}

export function paymentMethodLabel(value: CashfreePayment["payment_method"]): string | null {
  if (!value) return null;
  if (typeof value === "string") return value.toLowerCase();
  const keys = Object.keys(value);
  return keys.length ? keys[0].toLowerCase() : null;
}

/** Cashfree webhook signature: base64(HMAC SHA256(timestamp + rawBody, secret key)). */
export function verifyWebhookSignature(
  rawBody: string,
  timestamp: string | null,
  signature: string | null,
) {
  const secret = process.env.CASHFREE_SECRET_KEY;
  if (!secret || !timestamp || !signature) return false;
  const expected = crypto
    .createHmac("sha256", secret)
    .update(`${timestamp}${rawBody}`)
    .digest("base64");
  return timingSafeEqual(expected, signature);
}

export function timingSafeEqual(a: string, b: string) {
  const bufA = Buffer.from(a);
  const bufB = Buffer.from(b);
  if (bufA.length !== bufB.length) return false;
  return crypto.timingSafeEqual(bufA, bufB);
}
