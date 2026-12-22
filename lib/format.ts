/** Human readable message for database or function errors. */
export function friendlyError(message: string | undefined | null) {
  if (!message) return "Something went wrong. Please try again.";
  const map: Record<string, string> = {
    SHOP_UNAVAILABLE: "This shop is not accepting orders right now.",
    EMPTY_ITEMS: "Add at least one document.",
    TOO_MANY_FILES: "A maximum of 20 documents is allowed per order.",
    BAD_PAGE_COUNT: "Documents must have 1 to 2000 pages.",
    BAD_SELECTION: "The page selection is out of range.",
    BAD_COPIES: "Copies must be between 1 and 1000.",
    BAD_LAYOUT: "Choose a supported pages-per-sheet option.",
    BAD_PAPER: "Choose a supported paper size.",
    BAD_COLOUR: "Choose black and white or colour.",
    BAD_SIDES: "Choose single-sided or double-sided.",
    PRICE_NOT_SET: "This shop has not published a price for that option yet.",
    SERVICE_UNAVAILABLE: "A selected service is no longer available.",
    MAINTENANCE_MODE: "Ordering is paused for maintenance. Please try later.",
    ONLINE_PAYMENT_DISABLED: "Online payment is currently turned off.",
    CASH_DISABLED: "Cash at store is currently turned off.",
    AUTH_REQUIRED: "Sign in to place an order.",
    FORBIDDEN: "You do not have permission to do that.",
    APPLICATION_NOT_FOUND: "Application not found.",
    ALREADY_APPROVED: "This application is already approved.",
    REASON_REQUIRED: "Enter a reason.",
    PROTECTED_FIELDS: "Those fields are managed by SheetLux.",
    ZERO_TOTAL: "The order total is zero. Check the print settings.",
    CASHFREE_NOT_CONFIGURED: "Online payment is not configured yet.",
  };
  for (const [key, value] of Object.entries(map)) {
    if (message.includes(key)) return value;
  }
  if (message.length > 180) return "Something went wrong. Please try again.";
  return message;
}

export function formatDate(value: string | null | undefined) {
  if (!value) return "—";
  return new Intl.DateTimeFormat("en-IN", {
    day: "2-digit",
    month: "short",
    year: "numeric",
    hour: "2-digit",
    minute: "2-digit",
  }).format(new Date(value));
}

export function formatDay(value: string | null | undefined) {
  if (!value) return "—";
  return new Intl.DateTimeFormat("en-IN", { day: "2-digit", month: "short", year: "numeric" }).format(
    new Date(value),
  );
}

export async function safeAction<T>(fn: () => Promise<T>) {
  try {
    return { ok: true as const, data: await fn() };
  } catch (error) {
    if (error && typeof error === "object" && "digest" in error) throw error;
    return { ok: false as const, error: friendlyError((error as Error).message) };
  }
}
