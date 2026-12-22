export type CashfreeMode = "sandbox" | "production";

type CashfreeCheckoutOptions = {
  paymentSessionId: string;
  redirectTarget?: "_self" | "_modal";
  returnUrl?: string;
};

type CashfreeResult = {
  error?: unknown;
  redirect?: boolean;
  paymentDetails?: unknown;
};

type CashfreeInstance = {
  checkout: (options: CashfreeCheckoutOptions) => Promise<CashfreeResult>;
};

declare global {
  interface Window {
    Cashfree?: (options: { mode: CashfreeMode }) => CashfreeInstance;
  }
}

const SDK_URL = "https://sdk.cashfree.com/js/v3/cashfree.js";

export async function loadCashfree(): Promise<boolean> {
  if (window.Cashfree) return true;
  const tagged = document.querySelector<HTMLScriptElement>('script[data-cashfree-sdk="true"]');
  if (tagged) {
    return new Promise((resolve) => {
      tagged.addEventListener("load", () => resolve(true));
      tagged.addEventListener("error", () => resolve(false));
    });
  }
  return new Promise((resolve) => {
    const script = document.createElement("script");
    script.src = SDK_URL;
    script.dataset.cashfreeSdk = "true";
    script.onload = () => resolve(true);
    script.onerror = () => resolve(false);
    document.body.appendChild(script);
  });
}

export async function openCashfreeCheckout(input: {
  paymentSessionId: string;
  mode: CashfreeMode;
  returnUrl?: string;
}): Promise<{ ok: true } | { ok: false; error: string }> {
  const loaded = await loadCashfree();
  if (!loaded || !window.Cashfree) {
    return {
      ok: false,
      error: "Could not open the payment window. Check your connection and retry.",
    };
  }
  try {
    const cashfree = window.Cashfree({ mode: input.mode });
    const result = await cashfree.checkout({
      paymentSessionId: input.paymentSessionId,
      redirectTarget: "_modal",
      ...(input.returnUrl ? { returnUrl: input.returnUrl } : {}),
    });
    if (result?.error) {
      return {
        ok: false,
        error: "Payment was not completed. The order is saved and can be paid from My Orders.",
      };
    }
    return { ok: true };
  } catch {
    return {
      ok: false,
      error: "Payment was not completed. The order is saved and can be paid from My Orders.",
    };
  }
}
