// Thin wrapper around PayPal's REST Orders v2 API (sandbox or live, picked
// via PAYPAL_ENV). No SDK dependency — three fetch calls is all this needs.

export function getPayPalBaseUrl(): string {
  const env = (process.env.PAYPAL_ENV || 'sandbox').toLowerCase();
  return env === 'live' ? 'https://api-m.paypal.com' : 'https://api-m.sandbox.paypal.com';
}

function requireCredentials(): { clientId: string; clientSecret: string } {
  const clientId = process.env.PAYPAL_CLIENT_ID;
  const clientSecret = process.env.PAYPAL_CLIENT_SECRET;
  if (!clientId || !clientSecret) {
    throw new Error(
      'PAYPAL_CLIENT_ID / PAYPAL_CLIENT_SECRET are not configured. Set them in the environment before accepting payments.'
    );
  }
  return { clientId, clientSecret };
}

// Every PayPal call is bounded: a hung socket must not hold a checkout open forever
// or leave a payment stuck in 'capturing' / stock stuck in 'reserving'.
const PAYPAL_TIMEOUT_MS = 15000;

interface TokenCache {
  accessToken: string;
  expiresAt: number;
}

// Cache the OAuth2 access token in-module so every order create/capture
// doesn't round-trip an extra token request. Refreshed a little before
// actual expiry.
let tokenCache: TokenCache | null = null;

export async function getAccessToken(): Promise<string> {
  const now = Date.now();
  if (tokenCache && now < tokenCache.expiresAt) {
    return tokenCache.accessToken;
  }

  const { clientId, clientSecret } = requireCredentials();
  const basicAuth = Buffer.from(`${clientId}:${clientSecret}`).toString('base64');

  const res = await fetch(`${getPayPalBaseUrl()}/v1/oauth2/token`, {
    method: 'POST',
    headers: {
      Authorization: `Basic ${basicAuth}`,
      'Content-Type': 'application/x-www-form-urlencoded',
    },
    body: 'grant_type=client_credentials',
    signal: AbortSignal.timeout(PAYPAL_TIMEOUT_MS),
  });

  if (!res.ok) {
    const text = await res.text().catch(() => '');
    throw new Error(`PayPal OAuth token request failed (${res.status}): ${text}`);
  }

  const data = await res.json();
  tokenCache = {
    accessToken: data.access_token,
    // Refresh 60s before actual expiry so a slow request never straddles
    // the cutoff mid-call.
    expiresAt: now + Math.max(0, (data.expires_in - 60) * 1000),
  };
  return tokenCache.accessToken;
}

const PAYPAL_TEXT_MAX_LENGTH = 127;

/** A non-2xx PayPal response. `status` and `body` (JSON text) let callers tell a decline from an outage. */
export class PayPalApiError extends Error {
  status: number;
  body: string;

  constructor(message: string, status: number, body: string) {
    super(message);
    this.name = 'PayPalApiError';
    this.status = status;
    this.body = body;
  }
}

export async function createOrder({
  amount,
  referenceId,
  customId,
  description,
}: {
  amount: number;
  referenceId: string;
  customId?: string;
  description?: string;
}): Promise<{ id: string; status: string }> {
  const accessToken = await getAccessToken();
  const unit: Record<string, unknown> = {
    reference_id: referenceId,
    amount: { currency_code: 'USD', value: amount.toFixed(2) },
  };
  if (customId) unit.custom_id = customId.slice(0, PAYPAL_TEXT_MAX_LENGTH);
  if (description) unit.description = description.slice(0, PAYPAL_TEXT_MAX_LENGTH);

  const res = await fetch(`${getPayPalBaseUrl()}/v2/checkout/orders`, {
    method: 'POST',
    headers: {
      Authorization: `Bearer ${accessToken}`,
      'Content-Type': 'application/json',
      // Idempotency: PayPal returns the original order instead of creating
      // a second one for any repeat call with this same referenceId. Only
      // actually protects against a duplicate submission if the caller
      // reuses the same Payment._id on retry — see the recent-pending-
      // payment reuse in app/api/payments/paypal/orders/route.ts.
      'PayPal-Request-Id': referenceId,
    },
    body: JSON.stringify({
      intent: 'CAPTURE',
      purchase_units: [unit],
    }),
    signal: AbortSignal.timeout(PAYPAL_TIMEOUT_MS),
  });

  const data = await res.json();
  if (!res.ok) {
    throw new Error(`PayPal order creation failed (${res.status}): ${JSON.stringify(data)}`);
  }
  return data;
}

export interface PayPalCaptureResult {
  status: string;
  purchase_units?: Array<{
    payments?: {
      captures?: Array<{
        id: string;
        status?: string;
        amount?: { value: string; currency_code?: string };
      }>;
    };
  }>;
  payer?: { email_address?: string };
}

export async function captureOrder(
  orderId: string,
  opts?: { requestId?: string }
): Promise<PayPalCaptureResult> {
  const accessToken = await getAccessToken();

  const res = await fetch(`${getPayPalBaseUrl()}/v2/checkout/orders/${orderId}/capture`, {
    method: 'POST',
    headers: {
      Authorization: `Bearer ${accessToken}`,
      'Content-Type': 'application/json',
      ...(opts?.requestId ? { 'PayPal-Request-Id': opts.requestId } : {}),
    },
    signal: AbortSignal.timeout(PAYPAL_TIMEOUT_MS),
  });

  const data = await res.json();
  if (!res.ok) {
    const body = JSON.stringify(data);
    throw new PayPalApiError(`PayPal order capture failed (${res.status}): ${body}`, res.status, body);
  }
  return data;
}

/** Fetch an order (same response shape as a capture). Used to recover from unknown capture outcomes. */
export async function getOrder(orderId: string): Promise<PayPalCaptureResult> {
  const accessToken = await getAccessToken();

  const res = await fetch(`${getPayPalBaseUrl()}/v2/checkout/orders/${encodeURIComponent(orderId)}`, {
    method: 'GET',
    headers: {
      Authorization: `Bearer ${accessToken}`,
    },
    signal: AbortSignal.timeout(PAYPAL_TIMEOUT_MS),
  });

  const data = await res.json();
  if (!res.ok) {
    const body = JSON.stringify(data);
    throw new PayPalApiError(`PayPal order lookup failed (${res.status}): ${body}`, res.status, body);
  }
  return data;
}
