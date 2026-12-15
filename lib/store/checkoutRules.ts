// Pure checkout rules for the xFlag storefront: input normalisation, the
// checkout hash, PayPal capture classification, the StorePayment retry plan
// and the client reply table. No runtime imports except node:* built-ins, so
// it runs under node:test without a database or network.

import { createHash } from 'node:crypto';
import type { CartItem, CheckoutInput, QuoteRequest } from './types';

export type NormalizeResult<T> = { ok: true; value: T } | { ok: false; error: string };

const CART_ITEMS_MIN = 1;
const CART_ITEMS_MAX = 50;
const QTY_MIN = 1;
const QTY_MAX = 99;
const OBJECT_ID_RE = /^[a-f0-9]{24}$/i;
const QUOTE_TEXT_MAX = 100;
const CONTACT_MAX = 200;
const ADDRESS_MAX = 200;
const PICKUP_MAX = 100;
const SHIPPING_METHOD_MAX = 100;
const COUPON_MAX = 50;
const CART_ERROR = 'Invalid cart items.';

const CONTACT_KEYS = ['name', 'phone', 'email'] as const;
const ADDRESS_KEYS = ['fullAddress', 'houseNo', 'street', 'city', 'state', 'zip'] as const;
const PICKUP_KEYS = ['state', 'city'] as const;

const MONEY_RE = /^\d+(\.\d{1,2})?$/;
const USD = 'USD';

export const RETRYABLE_STATUSES: readonly string[] = [
  'captured',
  'confirm_failed',
  'capture_pending',
  'capture_unknown',
  'capturing',
];
export const ATTENTION_STATUSES: readonly string[] = [
  ...RETRYABLE_STATUSES,
  'amount_mismatch',
  'needs_refund',
  'needs_cancel',
];
export const TERMINAL_CONFIRM_CODES: readonly string[] = [
  'order_cancelled',
  'bad_state',
  'capture_conflict',
  'not_found',
  'invalid_input',
];
export const ALERT_STATUSES: readonly string[] = [
  'confirm_failed',
  'needs_refund',
  'amount_mismatch',
  'capture_unknown',
];
export const MAX_CONFIRM_ATTEMPTS = 50;
export const RETRY_MIN_AGE_MS = 30000;
export const CAPTURING_STALE_MS = 120000;

const DECLINED_CAPTURE_STATUSES: readonly string[] = ['DECLINED', 'FAILED'];

export type CaptureUnitLike = {
  id?: string;
  status?: string;
  amount?: { value?: string; currency_code?: string };
};
export type CaptureResponseLike = {
  status?: string;
  purchase_units?: { payments?: { captures?: CaptureUnitLike[] } }[];
};
export type CaptureProblem = 'amount_mismatch' | 'payment_declined' | 'payment_pending';

export type RetryAction = 'confirm' | 'check_paypal' | 'skip';

export type PayPalOrderLike = CaptureResponseLike & { payer?: { email_address?: string } };
export type CaptureRecord = {
  captureId: string;
  capturedAmount: number;
  captureStatus: 'COMPLETED' | 'PENDING';
  payerEmail: string;
  currency: string;
};
export type PayPalCheckResult =
  | { action: 'confirm' | 'pending'; capture: CaptureRecord }
  | { action: 'failed' | 'unknown' };

export type ClientReply = { httpStatus: number; error?: string; code?: string };

export function toCents(n: number | string): number {
  return Math.round(Number(n) * 100);
}

function asRecord(value: unknown): Record<string, unknown> | null {
  return typeof value === 'object' && value !== null && !Array.isArray(value)
    ? (value as Record<string, unknown>)
    : null;
}

/** Trimmed text, '' when absent, null when not text or longer than max. */
function readText(source: Record<string, unknown>, key: string, max: number): string | null {
  const raw = source[key];
  if (raw === undefined || raw === null) return '';
  if (typeof raw !== 'string') return null;
  const value = raw.trim();
  return value.length <= max ? value : null;
}

/** Reads every key as text (see readText); null when any key is invalid. */
function readFields<K extends string>(
  source: Record<string, unknown>,
  keys: readonly K[],
  max: number
): Record<K, string> | null {
  const out = {} as Record<K, string>;
  for (const key of keys) {
    const value = readText(source, key, max);
    if (value === null) return null;
    out[key] = value;
  }
  return out;
}

function pick<T extends object, K extends keyof T>(source: T, keys: readonly K[]): Pick<T, K> {
  const out = {} as Pick<T, K>;
  for (const key of keys) out[key] = source[key];
  return out;
}

function fail(error: string): { ok: false; error: string } {
  return { ok: false, error };
}

export function normalizeCartItems(items: unknown): CartItem[] | null {
  if (!Array.isArray(items)) return null;
  if (items.length < CART_ITEMS_MIN || items.length > CART_ITEMS_MAX) return null;

  const normalized: CartItem[] = [];
  for (const raw of items) {
    const item = asRecord(raw);
    if (!item) return null;
    const { productId, variantId, qty } = item;
    if (typeof productId !== 'string' || !OBJECT_ID_RE.test(productId)) return null;
    if (typeof variantId !== 'string' || !OBJECT_ID_RE.test(variantId)) return null;
    if (typeof qty !== 'number' || !Number.isInteger(qty) || qty < QTY_MIN || qty > QTY_MAX) return null;
    normalized.push({ productId: productId.toLowerCase(), variantId: variantId.toLowerCase(), qty });
  }
  return normalized;
}

export function normalizeQuoteBody(body: unknown): NormalizeResult<QuoteRequest> {
  const source = asRecord(body);
  if (!source) return fail('Invalid request body.');

  const items = normalizeCartItems(source.items);
  if (!items) return fail(CART_ERROR);

  const couponCode = readText(source, 'couponCode', QUOTE_TEXT_MAX);
  const shippingMethodId = readText(source, 'shippingMethodId', QUOTE_TEXT_MAX);
  const taxState = readText(source, 'taxState', QUOTE_TEXT_MAX);
  if (couponCode === null || shippingMethodId === null || taxState === null) {
    return fail('Invalid quote request.');
  }

  return {
    ok: true,
    value: {
      items,
      giftWrap: source.giftWrap === true,
      ...(couponCode ? { couponCode } : {}),
      ...(shippingMethodId ? { shippingMethodId } : {}),
      ...(taxState ? { taxState } : {}),
    },
  };
}

function normalizeFulfilment(
  source: Record<string, unknown>
): { ok: true; value: Pick<CheckoutInput, 'address' | 'pickup'> } | { ok: false; error: string } {
  const hasAddress = source.address !== undefined && source.address !== null;
  const hasPickup = source.pickup !== undefined && source.pickup !== null;
  if (hasAddress === hasPickup) {
    return fail('Choose either a delivery address or a pickup location.');
  }

  if (hasAddress) {
    const address = asRecord(source.address);
    const fields = address && readFields(address, ADDRESS_KEYS, ADDRESS_MAX);
    return fields ? { ok: true, value: { address: fields } } : fail('Invalid delivery address.');
  }

  const pickup = asRecord(source.pickup);
  const fields = pickup && readFields(pickup, PICKUP_KEYS, PICKUP_MAX);
  return fields ? { ok: true, value: { pickup: fields } } : fail('Invalid pickup location.');
}

export function normalizeCheckoutBody(body: unknown): NormalizeResult<CheckoutInput> {
  const source = asRecord(body);
  if (!source) return fail('Invalid request body.');

  const items = normalizeCartItems(source.items);
  if (!items) return fail(CART_ERROR);

  const contactSource = asRecord(source.contact);
  const contact = contactSource && readFields(contactSource, CONTACT_KEYS, CONTACT_MAX);
  if (!contact) return fail('Invalid contact details.');

  const shippingMethodId = readText(source, 'shippingMethodId', SHIPPING_METHOD_MAX);
  if (shippingMethodId === null) return fail('Invalid shipping method.');

  const giftWrap = source.giftWrap === undefined ? false : source.giftWrap;
  if (typeof giftWrap !== 'boolean') return fail('Invalid gift wrap option.');

  const couponCode = readText(source, 'couponCode', COUPON_MAX);
  if (couponCode === null) return fail('Invalid coupon code.');

  const fulfilment = normalizeFulfilment(source);
  if (!fulfilment.ok) return fulfilment;

  return {
    ok: true,
    value: {
      items,
      contact,
      shippingMethodId,
      giftWrap,
      ...(couponCode ? { couponCode } : {}),
      ...fulfilment.value,
    },
  };
}

function compareCartItems(a: CartItem, b: CartItem): number {
  if (a.variantId !== b.variantId) return a.variantId < b.variantId ? -1 : 1;
  if (a.productId !== b.productId) return a.productId < b.productId ? -1 : 1;
  return 0;
}

/**
 * sha256 hex of a canonical JSON form of the checkout. Item order and object
 * key order do not change the hash; the fixed key order below does.
 */
export function checkoutHash(input: CheckoutInput): string {
  const canonical = {
    items: input.items
      .map(({ productId, variantId, qty }) => ({ productId, variantId, qty }))
      .sort(compareCartItems),
    shippingMethodId: input.shippingMethodId,
    giftWrap: input.giftWrap,
    address: input.address ? pick(input.address, ADDRESS_KEYS) : null,
    pickup: input.pickup ? pick(input.pickup, PICKUP_KEYS) : null,
    email: input.contact.email,
  };
  return createHash('sha256').update(JSON.stringify(canonical)).digest('hex');
}

/** The first capture unit of a PayPal capture (or order) response, or null. */
export function captureUnit(resp: CaptureResponseLike | null | undefined): CaptureUnitLike | null {
  const captures = resp?.purchase_units?.[0]?.payments?.captures;
  return captures?.[0] || null;
}

function amountAndCurrencyMatch(unit: CaptureUnitLike, total: number): boolean {
  const amount = unit.amount || {};
  const value = String(amount.value ?? '');
  if (amount.currency_code !== USD || !MONEY_RE.test(value)) return false;
  return toCents(value) === toCents(total);
}

/**
 * What is wrong with a capture (or a fetched PayPal order, same shape):
 * - null: paid in full;
 * - 'amount_mismatch': wrong or missing amount or currency, whatever the status;
 * - 'payment_declined': right amount, but PayPal DECLINED or FAILED it;
 * - 'payment_pending': right amount, any other not-yet-final state (held for review).
 */
export function captureProblem(resp: CaptureResponseLike | null | undefined, total: number): CaptureProblem | null {
  const unit = captureUnit(resp);
  if (!unit || !amountAndCurrencyMatch(unit, total)) return 'amount_mismatch';
  if (resp?.status === 'COMPLETED' && unit.status === 'COMPLETED') return null;
  return DECLINED_CAPTURE_STATUSES.includes(unit.status ?? '') ? 'payment_declined' : 'payment_pending';
}

export function statusAfterConfirm(r: { ok: boolean; status: number; code?: string }): string {
  if (r.ok) return 'confirmed';
  if (r.status === 202 || r.code === 'payment_pending') return 'capture_pending';
  if (r.code === 'amount_mismatch') return 'amount_mismatch';
  if (r.code && TERMINAL_CONFIRM_CODES.includes(r.code)) return 'needs_refund';
  return 'confirm_failed';
}

/** A capture PayPal refused for the payment instrument (HTTP 422 INSTRUMENT_DECLINED). */
export function isPayPalDecline(status: number, body: string): boolean {
  return status === 422 && body.includes('INSTRUMENT_DECLINED');
}

/** Longest gap between automatic sweeps of a confirm-type payment. */
export const RETRY_BACKOFF_CAP_MS = 6 * 60 * 60 * 1000;
/** Gap between PayPal checks of a capture_pending payment once it is older than PENDING_GRACE_MS. */
export const PENDING_RETRY_GAP_MS = 15 * 60 * 1000;
export const PENDING_GRACE_MS = 60 * 60 * 1000;
const MAX_BACKOFF_EXPONENT = 30;

/** Minimum gap before the next automatic sweep: doubles with each attempt, capped at RETRY_BACKOFF_CAP_MS. */
export function retryGapMs(attempts: number): number {
  const exponent = Math.min(Math.max(attempts, 0), MAX_BACKOFF_EXPONENT);
  return Math.min(RETRY_MIN_AGE_MS * 2 ** exponent, RETRY_BACKOFF_CAP_MS);
}

export type RetryView = {
  status: string;
  updatedAt: Date | string | number;
  confirmAttempts: number;
  lastConfirmAt?: Date | string | number | null;
  createdAt?: Date | string | number | null;
};

const ATTEMPT_PACED_STATUSES: readonly string[] = ['captured', 'confirm_failed', 'capture_pending', 'capture_unknown'];

function ageSince(value: Date | string | number, now: number): number {
  return now - new Date(value).getTime();
}

/** capture_pending is exempt from the attempt cap, so its gap depends on age (PayPal holds can last days). */
function pendingGapMs(p: RetryView, now: number): number {
  const young = p.createdAt == null || ageSince(p.createdAt, now) < PENDING_GRACE_MS;
  return young ? RETRY_MIN_AGE_MS : PENDING_RETRY_GAP_MS;
}

function retryGapFor(p: RetryView, now: number): number {
  return p.status === 'capture_pending' ? pendingGapMs(p, now) : retryGapMs(p.confirmAttempts);
}

function isDueNow(p: RetryView, now: number): boolean {
  if (!ATTEMPT_PACED_STATUSES.includes(p.status)) {
    return ageSince(p.updatedAt, now) >= RETRY_MIN_AGE_MS;
  }
  return ageSince(p.lastConfirmAt ?? p.updatedAt, now) >= retryGapFor(p, now);
}

function actionForStatus(status: string, age: number, manual: boolean): RetryAction {
  switch (status) {
    case 'captured':
    case 'confirm_failed':
      return 'confirm';
    case 'capture_pending':
    case 'capture_unknown':
      return 'check_paypal';
    case 'capturing':
      return age >= CAPTURING_STALE_MS ? 'check_paypal' : 'skip';
    case 'amount_mismatch':
      return manual ? 'confirm' : 'skip';
    default:
      return 'skip';
  }
}

/**
 * Manual retries (an admin's click) ignore the attempt cap and the gaps.
 * Automatic retries stop at MAX_CONFIRM_ATTEMPTS, except capture_pending, and
 * wait retryGapMs(attempts) between sweeps (see isDueNow).
 */
export function retryPlan(p: RetryView, now: number, opts: { manual?: boolean } = {}): RetryAction {
  if (opts.manual) return actionForStatus(p.status, ageSince(p.updatedAt, now), true);
  if (p.confirmAttempts >= MAX_CONFIRM_ATTEMPTS && p.status !== 'capture_pending') return 'skip';
  if (!isDueNow(p, now)) return 'skip';
  return actionForStatus(p.status, ageSince(p.updatedAt, now), false);
}

/** Latest Date value; used for payments the automatic sweep never acts on. */
const NEVER_DUE_MS = 8.64e15;

/**
 * Earliest time the automatic sweep would act on this row (a lower bound kept in
 * StorePayment.nextRetryAt so the sweep can query due rows directly).
 */
export function nextRetryDueMs(p: RetryView, now: number): number {
  const updated = new Date(p.updatedAt).getTime();
  if (p.status === 'capturing') return updated + CAPTURING_STALE_MS;
  if (!ATTEMPT_PACED_STATUSES.includes(p.status)) return NEVER_DUE_MS;
  if (p.confirmAttempts >= MAX_CONFIRM_ATTEMPTS && p.status !== 'capture_pending') return NEVER_DUE_MS;
  const base = new Date(p.lastConfirmAt ?? p.updatedAt).getTime();
  return base + retryGapFor(p, now);
}

export function afterPayPalCheck(order: PayPalOrderLike | null): PayPalCheckResult {
  if (!order) return { action: 'unknown' };

  const unit = captureUnit(order);
  if (!unit) return order.status === 'VOIDED' ? { action: 'failed' } : { action: 'unknown' };

  if (unit.status === 'DECLINED' || unit.status === 'FAILED') return { action: 'failed' };
  if (unit.status !== 'COMPLETED' && unit.status !== 'PENDING') return { action: 'unknown' };

  const capture: CaptureRecord = {
    captureId: unit.id ?? '',
    capturedAmount: Number(unit.amount?.value) || 0,
    captureStatus: unit.status,
    payerEmail: order.payer?.email_address ?? '',
    currency: unit.amount?.currency_code ?? '',
  };
  return { action: unit.status === 'COMPLETED' ? 'confirm' : 'pending', capture };
}

const CHECKOUT_REPLACED: ClientReply = {
  httpStatus: 409,
  error: 'This checkout was replaced or expired — please try again. You have not been charged.',
  code: 'checkout_replaced',
};

export function clientReply(status: string): ClientReply {
  switch (status) {
    case 'confirmed':
      return { httpStatus: 200 };
    case 'capture_pending':
      return {
        httpStatus: 202,
        error: "Your payment is pending with PayPal — we'll email you once it clears.",
        code: 'payment_pending',
      };
    case 'capturing':
      return {
        httpStatus: 202,
        error: "We're checking your payment with PayPal — you'll get an email once it's confirmed.",
        code: 'finalising',
      };
    case 'captured':
    case 'confirm_failed':
      return {
        httpStatus: 202,
        error: "Payment received — we're finalising your order. It will appear in My Orders shortly.",
        code: 'finalising',
      };
    case 'amount_mismatch':
      return { httpStatus: 409, error: "Payment amount mismatch — we'll contact you.", code: 'amount_mismatch' };
    case 'needs_refund':
    case 'refunded':
      return {
        httpStatus: 409,
        error: "We received your payment but couldn't place the order. We'll refund you — please contact us if you have questions.",
        code: 'needs_refund',
      };
    case 'failed':
      return {
        httpStatus: 402,
        error: 'Your payment was declined — please try another payment method.',
        code: 'payment_declined',
      };
    case 'capture_unknown':
    case 'needs_cancel':
      return {
        httpStatus: 502,
        error: "Payment couldn't be confirmed — please contact us before trying again.",
        code: 'payment_unconfirmed',
      };
    default:
      return CHECKOUT_REPLACED;
  }
}
