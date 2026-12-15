import 'server-only';

import { Types } from 'mongoose';
import dbConnect from '@/lib/mongodb';
import { toBuyerFailure } from '@/lib/store/buyerErrors';
import {
  STORE_PAYMENT_STATUSES,
  StorePayment,
  type StorePaymentDoc,
  type StorePaymentStatus,
} from '@/models/StorePayment';
import {
  confirmOrder,
  prepareCapture,
  releaseOrder,
  reserveOrder,
  type StoreResult,
} from '@/lib/flagmagStore';
import {
  PayPalApiError,
  captureOrder,
  createOrder,
  getOrder as getPayPalOrder,
  type PayPalCaptureResult,
} from '@/lib/paypal';
import {
  ALERT_STATUSES,
  ATTENTION_STATUSES,
  MAX_CONFIRM_ATTEMPTS,
  RETRYABLE_STATUSES,
  afterPayPalCheck,
  captureUnit,
  checkoutHash,
  clientReply,
  isPayPalDecline,
  nextRetryDueMs,
  normalizeCheckoutBody,
  retryPlan,
  statusAfterConfirm,
  type CaptureRecord,
  type PayPalCheckResult,
  type RetryAction,
  type RetryView,
} from '@/lib/store/checkoutRules';
import type {
  CheckoutInput,
  ConfirmRequest,
  ConfirmResult,
  CustomerOrderDetail,
  CustomerSession,
  ReleaseReason,
  ReservationView,
} from '@/lib/store/types';
import { sendMail } from '@/lib/mailer';
import { storeAdminAlertEmail, storeOrderEmail } from '@/lib/emailTemplates';
import { resolveSiteOrigin } from '@/lib/store/siteOrigin';

export type CheckoutReply = {
  status: number;
  body: {
    success: boolean;
    data?: Record<string, unknown>;
    error?: string;
    code?: string;
    lines?: unknown;
  };
};

export type RetryOptions = {
  customerId?: string;
  flagmagOrderId?: string;
  limit?: number;
  manual?: boolean;
};

type PaymentRow = Pick<
  StorePaymentDoc,
  | 'customerId'
  | 'customerEmail'
  | 'flagmagOrderId'
  | 'flagmagOrderNumber'
  | 'amount'
  | 'paypalOrderId'
  | 'paypalCaptureId'
  | 'captureStatus'
  | 'captureCurrency'
  | 'capturedAmount'
  | 'payerEmail'
  | 'status'
  | 'confirmAttempts'
  | 'lastConfirmError'
  | 'lastConfirmCode'
  | 'lastConfirmAt'
  | 'createdAt'
  | 'updatedAt'
> & { _id: Types.ObjectId };

export type UnconfirmedPayment = {
  flagmagOrderId: string;
  number: string;
  amount: number;
  status: string;
  createdAt: string;
};

export type AttentionPayment = {
  id: string;
  flagmagOrderId: string;
  number: string;
  customerEmail: string;
  amount: number;
  status: string;
  confirmAttempts: number;
  lastConfirmError: string;
  lastConfirmCode: string;
  paypalOrderId: string;
  paypalCaptureId: string;
  updatedAt: string;
};

const OBJECT_ID_RE = /^[a-f0-9]{24}$/i;

function isPaymentStatus(value: string): value is StorePaymentStatus {
  return (STORE_PAYMENT_STATUSES as readonly string[]).includes(value);
}

/** Narrows a list of status names to the StorePayment enum (drops unknown names). */
function paymentStatuses(list: readonly string[]): StorePaymentStatus[] {
  return list.filter(isPaymentStatus);
}
const REUSE_MIN_LEFT_MS = 5 * 60 * 1000;
const CAPTURE_REQUEST_PREFIX = 'capture-';
const CURRENCY = 'USD';
const RETRY_VIEW_FIELDS = 'status updatedAt confirmAttempts lastConfirmAt createdAt';
const DEFAULT_RETRY_LIMIT = 5;
const RETRY_CANDIDATE_FACTOR = 3;
const RETRY_BUDGET_MS = 8000;
const ATTENTION_DEFAULT_LIMIT = 100;
const UNCONFIRMED_LIMIT = 50;
const REFUND_NOTE_MAX = 500;
const RETRY_ON_CAPTURE: readonly StorePaymentStatus[] = [
  'captured',
  'confirm_failed',
  'capture_pending',
  'capture_unknown',
];
const UNCONFIRMED_STATUSES: StorePaymentStatus[] = paymentStatuses([...RETRYABLE_STATUSES, 'needs_refund', 'amount_mismatch']);
// needs_cancel: PayPal denied a capture FlagMag recorded, so no money was taken. Marking it resolved
// is what drops its FlagMag cancellation from the "Refunds needed" list.
const REFUNDABLE_STATUSES: readonly StorePaymentStatus[] = [
  'needs_refund',
  'amount_mismatch',
  'confirmed',
  'capture_pending',
  'confirm_failed',
  'capture_unknown',
  'needs_cancel',
];
// A checkout that is still 'reserving' after this long never reached PayPal; sweep it.
const RESERVING_STALE_MS = 3 * 60 * 1000;
/** A PayPal capture still PENDING after this long gets one admin email (it may need action in PayPal). */
const PENDING_ALERT_MS = 72 * 60 * 60 * 1000;
const OUT_OF_STOCK_MESSAGE = 'An item sold out while you were paying. You have not been charged.';
const STORE_UNAVAILABLE_MESSAGE = "We couldn't reach the store. You have not been charged — please try again.";
const IN_PROGRESS_MESSAGE = 'Your payment is already being processed — check My Orders in a minute.';
const RESERVATION_EXPIRED_MESSAGE = 'Your reservation expired — please try again';
const PAYMENT_START_FAILED_MESSAGE = 'Could not start the payment. Please try again shortly.';
const PENDING_SAME_CART_MESSAGE = 'Your previous order for this cart is still being finalised — see My Orders.';
const PENDING_PAYPAL_SAME_CART_MESSAGE = 'Your previous payment for this cart is still pending with PayPal — we\'ll email you once it clears.';
// A payment in one of these states for the SAME cart may already have money taken (or on its way).
// Buying that cart again would risk a second charge, so it is refused until the earlier payment settles.
// Other carts are not blocked: a stuck or pending payment must not stop unrelated purchases.
// No time window: the earlier payment is not abandoned by age, so the block lasts until it settles or an admin resolves it.
const IN_FLIGHT_STATUSES: readonly StorePaymentStatus[] = [
  'capturing',
  'captured',
  'confirm_failed',
  'capture_pending',
  'capture_unknown',
];

function errorReply(status: number, error: string, code: string, lines?: unknown): CheckoutReply {
  return {
    status,
    body: { success: false, error, code, ...(lines === undefined ? {} : { lines }) },
  };
}

let warnedNoSiteOrigin = false;

/** Public site origin for email links, or null when none is configured (links are then omitted). */
function siteOrigin(): string | null {
  const origin = resolveSiteOrigin(process.env);
  if (!origin && !warnedNoSiteOrigin) {
    warnedNoSiteOrigin = true;
    console.warn('[storePayments] no absolute site URL configured; store email links are omitted');
  }
  return origin;
}

function captureFields(capture: CaptureRecord): Record<string, unknown> {
  return {
    paypalCaptureId: capture.captureId,
    capturedAmount: capture.capturedAmount,
    captureStatus: capture.captureStatus,
    captureCurrency: capture.currency,
    payerEmail: capture.payerEmail,
  };
}

/** Compare-and-swap a status change: applies only when the payment is still in `from`. */
async function transition(
  id: Types.ObjectId,
  from: StorePaymentStatus,
  to: StorePaymentStatus,
  extra: Record<string, unknown> = {},
): Promise<boolean> {
  const res = await StorePayment.updateOne({ _id: id, status: from }, { $set: { ...extra, status: to } });
  return res.matchedCount === 1;
}

async function currentStatus(id: Types.ObjectId): Promise<StorePaymentStatus | null> {
  const row = await StorePayment.findById(id).select('status').lean<{ status: StorePaymentStatus } | null>();
  return row?.status ?? null;
}

async function releaseBestEffort(flagmagOrderId: string, reason: ReleaseReason): Promise<boolean> {
  const r = await releaseOrder(flagmagOrderId, reason);
  if (!r.ok) {
    console.error('[storePayments] release failed', reason, r.code);
    return false;
  }
  return r.data.released;
}

/**
 * Releases a payment's hold. When FlagMag refuses a payment that already has a recorded
 * PayPal capture, an admin must cancel the order by hand, so alert once.
 */
async function releasePayment(payment: PaymentRow, reason: ReleaseReason): Promise<void> {
  const released = await releaseBestEffort(payment.flagmagOrderId, reason);
  if (!released && payment.paypalCaptureId !== '') {
    await alertAdminOnce(
      payment,
      'release_refused',
      'FlagMag refused to release an order that has a recorded PayPal capture. Cancel the flagged FlagMag order to release its stock.',
    );
  }
}

/** Moves a created payment to abandoned and releases its hold. Returns whether FlagMag released it. */
async function abandonCreated(
  id: Types.ObjectId,
  flagmagOrderId: string,
  reason: ReleaseReason,
): Promise<boolean> {
  const moved = await transition(id, 'created', 'abandoned');
  if (!moved) return false;
  return releaseBestEffort(flagmagOrderId, reason);
}

async function supersedeOpenPayments(customerId: string): Promise<void> {
  const open = await StorePayment.find({ customerId, status: 'created' })
    .select('_id flagmagOrderId')
    .lean<{ _id: Types.ObjectId; flagmagOrderId: string }[]>();
  for (const payment of open) {
    await abandonCreated(payment._id, payment.flagmagOrderId, 'superseded');
  }
  await abandonStaleReserving();
}

/** Rows stuck in 'reserving' (no FlagMag order id yet) are abandoned so they stop counting as open checkouts. */
async function abandonStaleReserving(): Promise<void> {
  await StorePayment.updateMany(
    { status: 'reserving', updatedAt: { $lt: new Date(Date.now() - RESERVING_STALE_MS) } },
    { $set: { status: 'abandoned' } },
  );
}

async function findReusablePayment(customerId: string, cartHash: string): Promise<PaymentRow | null> {
  return StorePayment.findOne({
    customerId,
    cartHash,
    status: 'created',
    reservationExpiresAt: { $gt: new Date(Date.now() + REUSE_MIN_LEFT_MS) },
  })
    .sort({ createdAt: -1 })
    .lean<PaymentRow | null>();
}

function checkoutCreatedReply(flagmagOrderId: string, paypalOrderId: string): CheckoutReply {
  return { status: 200, body: { success: true, data: { orderId: flagmagOrderId, paypalOrderId } } };
}

/**
 * Reserves with one retry on a non-4xx failure. The same idempotencyKey makes
 * FlagMag return the original order (reused: true) if the first call succeeded.
 */
async function reserveWithRetry(
  id: Types.ObjectId,
  customer: CustomerSession,
  input: CheckoutInput,
): ReturnType<typeof reserveOrder> {
  const request = {
    ...input,
    idempotencyKey: String(id),
    customer: { id: customer.id, email: customer.email, name: customer.name },
  };
  const first = await reserveOrder(request);
  if (first.ok || (first.status >= 400 && first.status < 500)) return first;
  console.error('[storePayments] reserve failed without a 4xx; retrying once with the same key', first.status, first.code);
  return reserveOrder(request);
}

async function abandonAfterReserveFailure(
  id: Types.ObjectId,
  r: { status: number; error: string; code: string; extra: Record<string, unknown> },
): Promise<CheckoutReply> {
  await transition(id, 'reserving', 'abandoned');
  if (r.status < 400 || r.status >= 500) {
    // FlagMag may still hold stock under this key; it expires on its own (reservationMinutes).
    console.error('[storePayments] reserve failed after retry; any hold expires on its own', r.status, r.code);
  }
  const buyer = toBuyerFailure(r);
  if (buyer.code !== r.code) console.error('[storePayments] reserve refused for a store-side reason', r.status, r.code);
  return errorReply(buyer.status, buyer.error, buyer.code, buyer.extra.lines);
}

async function createPayPalOrder(id: Types.ObjectId, order: ReservationView): Promise<CheckoutReply> {
  let paypalOrderId: string;
  try {
    const created = await createOrder({
      amount: order.totals.total,
      referenceId: String(id),
      customId: order.number,
      description: `XFlag Store order ${order.number}`,
    });
    paypalOrderId = created.id;
  } catch (err) {
    console.error('[storePayments] PayPal createOrder failed', err);
    await transition(id, 'reserving', 'failed');
    await releaseBestEffort(order.id, 'payment_failed');
    return errorReply(502, PAYMENT_START_FAILED_MESSAGE, 'payment_unavailable');
  }

  const moved = await transition(id, 'reserving', 'created', {
    flagmagOrderId: order.id,
    flagmagOrderNumber: order.number,
    amount: order.totals.total,
    reservationExpiresAt: order.reservation.expiresAt ? new Date(order.reservation.expiresAt) : null,
    paypalOrderId,
  });
  if (!moved) {
    console.error('[storePayments] payment left reserving before PayPal order was saved', String(id));
    return errorReply(409, clientReply('abandoned').error ?? '', 'checkout_replaced');
  }
  return checkoutCreatedReply(order.id, paypalOrderId);
}

async function reserveAndPay(
  id: Types.ObjectId,
  customer: CustomerSession,
  input: CheckoutInput,
): Promise<CheckoutReply> {
  const reserved = await reserveWithRetry(id, customer, input);
  if (!reserved.ok) return abandonAfterReserveFailure(id, reserved);

  const { order, reused } = reserved.data;
  if (reused && !order.reservation.active) {
    await transition(id, 'reserving', 'abandoned');
    return errorReply(409, RESERVATION_EXPIRED_MESSAGE, 'reservation_expired');
  }
  return createPayPalOrder(id, order);
}

/**
 * Reply when an earlier payment for this same cart may still charge the buyer (duplicate-charge guard), or null.
 * A pending PayPal capture gets its own message: the buyer was already told it is pending, not unconfirmed.
 */
async function sameCartInFlightReply(customerId: string, cartHash: string): Promise<CheckoutReply | null> {
  const row = await StorePayment.findOne({
    customerId,
    cartHash,
    status: { $in: IN_FLIGHT_STATUSES },
  })
    .select('status')
    .lean<{ status: StorePaymentStatus } | null>();
  if (!row) return null;
  if (row.status === 'capture_pending') {
    return errorReply(409, PENDING_PAYPAL_SAME_CART_MESSAGE, 'payment_pending');
  }
  return errorReply(409, PENDING_SAME_CART_MESSAGE, 'payment_in_progress');
}

/** Reserves stock in FlagMag and creates the PayPal order for a checkout. */
export async function startCheckout(customer: CustomerSession, body: unknown): Promise<CheckoutReply> {
  const normalized = normalizeCheckoutBody(body);
  if (!normalized.ok) return errorReply(400, normalized.error, 'invalid_input');

  await dbConnect();
  const cartHash = checkoutHash(normalized.value);
  const inFlight = await sameCartInFlightReply(customer.id, cartHash);
  if (inFlight) return inFlight;
  const reusable = await findReusablePayment(customer.id, cartHash);
  if (reusable?.paypalOrderId) {
    return checkoutCreatedReply(reusable.flagmagOrderId, reusable.paypalOrderId);
  }

  await supersedeOpenPayments(customer.id);
  // Re-check: an older 'created' payment for this cart may have moved to 'capturing' between the
  // first check and the supersede (its abandon CAS then fails silently). Starting a second payment
  // now could charge the same cart twice.
  const inFlightAfter = await sameCartInFlightReply(customer.id, cartHash);
  if (inFlightAfter) return inFlightAfter;
  const payment = await StorePayment.create({
    customerId: customer.id,
    customerEmail: customer.email,
    customerName: customer.name,
    cartHash,
    status: 'reserving',
  });
  return reserveAndPay(payment._id, customer, normalized.value);
}

/** Cancel by the buyer before approval: abandons the created payment and releases the hold. */
export async function cancelCheckout(
  customer: CustomerSession,
  flagmagOrderId: string,
): Promise<{ released: boolean }> {
  await dbConnect();
  const payment = await StorePayment.findOne({ customerId: customer.id, flagmagOrderId, status: 'created' })
    .select('_id')
    .lean<{ _id: Types.ObjectId } | null>();
  if (!payment) return { released: false };
  return { released: await abandonCreated(payment._id, flagmagOrderId, 'buyer_cancelled') };
}

function replyFor(payment: PaymentRow, status: string): CheckoutReply {
  const reply = clientReply(status);
  return {
    status: reply.httpStatus,
    body: {
      success: reply.httpStatus === 200,
      data: { orderId: payment.flagmagOrderId, number: payment.flagmagOrderNumber },
      ...(reply.error ? { error: reply.error } : {}),
      ...(reply.code ? { code: reply.code } : {}),
    },
  };
}

async function replyForExisting(payment: PaymentRow): Promise<CheckoutReply> {
  if (payment.status === 'capturing') {
    return errorReply(409, IN_PROGRESS_MESSAGE, 'in_progress');
  }
  if (RETRY_ON_CAPTURE.includes(payment.status)) {
    await retryPendingConfirmations({
      customerId: String(payment.customerId),
      flagmagOrderId: payment.flagmagOrderId,
      limit: 1,
    });
    const status = (await currentStatus(payment._id)) ?? payment.status;
    return replyFor(payment, status);
  }
  return replyFor(payment, payment.status);
}

function prepareFailureReply(payment: PaymentRow, r: { status: number; code: string; extra: Record<string, unknown> }): Promise<CheckoutReply> | CheckoutReply {
  if (r.status === 409) {
    return abandonOnPrepare409(payment, r);
  }
  return errorReply(503, STORE_UNAVAILABLE_MESSAGE, 'store_unavailable');
}

async function abandonOnPrepare409(
  payment: PaymentRow,
  r: { code: string; extra: Record<string, unknown> },
): Promise<CheckoutReply> {
  await transition(payment._id, 'created', 'failed');
  if (r.code === 'out_of_stock') {
    return errorReply(409, OUT_OF_STOCK_MESSAGE, 'out_of_stock', r.extra.lines);
  }
  const replaced = clientReply('abandoned');
  return errorReply(409, replaced.error ?? '', 'checkout_replaced');
}

type OrderLookup = { order: PayPalCaptureResult | null; gone: boolean };

/** Fetches the PayPal order. `gone` is true only when PayPal answers 404 (the order does not exist). */
async function lookupPayPalOrder(paypalOrderId: string): Promise<OrderLookup> {
  try {
    return { order: await getPayPalOrder(paypalOrderId), gone: false };
  } catch (err) {
    console.error('[storePayments] PayPal order lookup failed', err);
    return { order: null, gone: err instanceof PayPalApiError && err.status === 404 };
  }
}

/**
 * Reads PayPal after a capture attempt threw. Only a VOIDED order or a declined
 * capture counts as 'failed'; a network error, 5xx or APPROVED-without-capture is
 * 'unknown' because the capture may still land.
 */
async function checkAfterCaptureError(paypalOrderId: string): Promise<PayPalCheckResult> {
  const { order, gone } = await lookupPayPalOrder(paypalOrderId);
  if (gone) return { action: 'failed' };
  return afterPayPalCheck(order);
}

async function checkPayPalCapture(paypalOrderId: string): Promise<PayPalCheckResult> {
  try {
    const resp = await captureOrder(paypalOrderId, { requestId: CAPTURE_REQUEST_PREFIX + paypalOrderId });
    return afterPayPalCheck(resp);
  } catch (err) {
    console.error('[storePayments] PayPal capture threw', err);
    if (err instanceof PayPalApiError && isPayPalDecline(err.status, err.body)) {
      return { action: 'failed' };
    }
    return checkAfterCaptureError(paypalOrderId);
  }
}

async function settleWithoutCapture(payment: PaymentRow, action: 'failed' | 'unknown'): Promise<CheckoutReply> {
  if (action === 'failed') {
    await transition(payment._id, 'capturing', 'failed');
    await releasePayment(payment, 'payment_failed');
    return replyFor(payment, 'failed');
  }
  await transition(payment._id, 'capturing', 'capture_unknown');
  await alertAdminOnce(payment, 'capture_unknown', 'PayPal capture outcome could not be read.');
  return replyFor(payment, 'capture_unknown');
}

async function settleCapture(payment: PaymentRow, check: PayPalCheckResult): Promise<CheckoutReply> {
  if (!('capture' in check)) return settleWithoutCapture(payment, check.action);

  const isCaptured = check.action === 'confirm';
  const next: StorePaymentStatus = isCaptured ? 'captured' : 'capture_pending';
  const moved = await transition(payment._id, 'capturing', next, captureFields(check.capture));
  if (!moved) return replyFor(payment, (await currentStatus(payment._id)) ?? next);

  // Pending captures are confirmed too: FlagMag records them and keeps the stock hold.
  // The capture is already saved, so a failure here must not look like a failed payment to the buyer.
  try {
    const status = await confirmStorePayment(String(payment._id));
    return replyFor(payment, status);
  } catch (err) {
    console.error('[storePayments] confirm after capture threw; the retry sweep will finish it', err);
    return replyFor(payment, next);
  }
}

async function captureFromCreated(payment: PaymentRow): Promise<CheckoutReply> {
  const prepared = await prepareCapture(payment.flagmagOrderId);
  if (!prepared.ok) return prepareFailureReply(payment, prepared);

  const claimed = await transition(payment._id, 'created', 'capturing');
  if (!claimed) {
    // Lost the claim, usually to a concurrent capture (double submit or a retried onApprove).
    // Reply from the row as it is now, never from the stale 'created' copy: that would say
    // "you have not been charged" while the other request's charge is in flight.
    const fresh = await StorePayment.findById(payment._id).lean<PaymentRow | null>();
    if (!fresh) return replyFor(payment, 'abandoned');
    if (fresh.status === 'created') return errorReply(409, IN_PROGRESS_MESSAGE, 'in_progress');
    return replyForPaymentState(fresh);
  }

  const check = await checkPayPalCapture(payment.paypalOrderId ?? '');
  return settleCapture(payment, check);
}

/** Dispatches a capture request on the payment's current status. */
function replyForPaymentState(payment: PaymentRow): Promise<CheckoutReply> | CheckoutReply {
  if (payment.status === 'confirmed') return replyFor(payment, 'confirmed');
  if (payment.status === 'created') return captureFromCreated(payment);
  if (payment.status === 'abandoned' || payment.status === 'failed' || payment.status === 'reserving') {
    return replyFor(payment, 'abandoned');
  }
  return replyForExisting(payment);
}

/** Captures a PayPal order for a checkout after the buyer approves it. */
export async function captureCheckout(
  customer: CustomerSession,
  flagmagOrderId: string,
  paypalOrderId: string,
): Promise<CheckoutReply> {
  await dbConnect();
  const payment = await StorePayment.findOne({ customerId: customer.id, flagmagOrderId, paypalOrderId })
    .lean<PaymentRow | null>();
  if (!payment) return errorReply(404, 'Order not found', 'not_found');
  return replyForPaymentState(payment);
}

function buildConfirmRequest(payment: PaymentRow): ConfirmRequest {
  return {
    paypalOrderId: payment.paypalOrderId ?? '',
    captureId: payment.paypalCaptureId,
    capturedAmount: payment.capturedAmount,
    currency: payment.captureCurrency || CURRENCY,
    captureStatus: payment.captureStatus === 'PENDING' ? 'PENDING' : 'COMPLETED',
    ...(payment.payerEmail ? { payerEmail: payment.payerEmail } : {}),
  };
}

function confirmOutcome(r: StoreResult<ConfirmResult>): { ok: boolean; status: number; code?: string } {
  return r.ok ? { ok: true, status: 200 } : { ok: false, status: r.status, code: r.code };
}

/**
 * Records the confirm outcome. Returns the attempt count after this call when it
 * counted one, so the caller can alert on exhaustion; undefined otherwise.
 */
async function recordConfirmOutcome(
  payment: PaymentRow,
  next: StorePaymentStatus,
  r: StoreResult<ConfirmResult>,
  countedInSweep: boolean,
): Promise<number | undefined> {
  const now = new Date();
  const counter = countedInSweep ? {} : { $inc: { confirmAttempts: 1 } };
  const attemptsAfter = payment.confirmAttempts + (countedInSweep ? 0 : 1);
  const nextRetryAt = nextRetryAtAfter(
    { status: next, updatedAt: now, confirmAttempts: attemptsAfter, lastConfirmAt: now, createdAt: payment.createdAt },
    now,
  );
  const doc = await StorePayment.findOneAndUpdate(
    { _id: payment._id, status: payment.status },
    {
      $set: {
        status: next,
        lastConfirmAt: now,
        lastConfirmError: r.ok ? '' : r.error,
        lastConfirmCode: r.ok ? '' : r.code,
        nextRetryAt,
        ...(next === 'confirmed' ? { confirmedAt: now } : {}),
      },
      ...counter,
    },
    { returnDocument: 'after' },
  )
    .select('confirmAttempts')
    .lean<{ confirmAttempts: number } | null>();
  if (!doc) {
    console.error('[storePayments] confirm outcome not recorded; status changed concurrently', String(payment._id));
    return undefined;
  }
  return countedInSweep ? undefined : doc.confirmAttempts;
}

/**
 * Alerts the admin once when a payment has used its last automatic attempt and is still unresolved.
 * Runs after the attempt, so a 50th attempt that confirms or ends in a terminal state sends no alert.
 */
/**
 * capture_pending is exempt from the retry cap and is polled by age, possibly for days. If it is still
 * pending after PENDING_ALERT_MS, email the admin once: the capture may need manual action in PayPal.
 */
async function alertIfPendingTooLong(payment: PaymentRow): Promise<void> {
  const row = await StorePayment.findById(payment._id)
    .select('status createdAt')
    .lean<{ status: StorePaymentStatus; createdAt: Date } | null>();
  if (!row || row.status !== 'capture_pending') return;
  if (Date.now() - new Date(row.createdAt).getTime() < PENDING_ALERT_MS) return;
  await alertAdminOnce(
    payment,
    'pending_too_long',
    'The PayPal capture is still PENDING after 72 hours. Check the PayPal account: the capture may need to be accepted by hand.',
  );
}

async function alertIfExhausted(payment: PaymentRow): Promise<void> {
  const row = await StorePayment.findById(payment._id)
    .select('status confirmAttempts')
    .lean<{ status: StorePaymentStatus; confirmAttempts: number } | null>();
  if (!row || row.confirmAttempts < MAX_CONFIRM_ATTEMPTS) return;
  if (row.status === 'capture_pending' || !RETRYABLE_STATUSES.includes(row.status)) return;
  await alertAdminOnce(
    payment,
    'retries_exhausted',
    `Automatic retries stopped after ${MAX_CONFIRM_ATTEMPTS} attempts. Use Retry now in the admin attention table.`,
  );
}

/**
 * Confirms a captured payment with FlagMag and records the outcome.
 * `countedInSweep` is true when the retry sweep already counted this attempt.
 */
export async function confirmStorePayment(
  paymentId: string,
  opts: { countedInSweep?: boolean } = {},
): Promise<StorePaymentStatus> {
  await dbConnect();
  const payment = await StorePayment.findById(paymentId).lean<PaymentRow | null>();
  if (!payment) throw new Error(`StorePayment ${paymentId} not found`);

  const r = await confirmOrder(payment.flagmagOrderId, buildConfirmRequest(payment));
  const next = statusAfterConfirm(confirmOutcome(r)) as StorePaymentStatus;
  const attempts = await recordConfirmOutcome(payment, next, r, opts.countedInSweep === true);

  if (r.ok && next === 'confirmed') {
    await sendConfirmationOnce(payment, r.data.order);
  }
  if (ALERT_STATUSES.includes(next)) {
    await alertAdminOnce(payment, next, r.ok ? '' : r.error);
  }
  // Undefined when the sweep counted this attempt; the sweep checks exhaustion after its run.
  if (attempts !== undefined) await alertIfExhausted(payment);
  return next;
}

async function sendConfirmationOnce(payment: PaymentRow, order: CustomerOrderDetail): Promise<void> {
  if (!payment.customerEmail) return;
  const claimed = await StorePayment.updateOne(
    { _id: payment._id, emailSentAt: null },
    { $set: { emailSentAt: new Date() } },
  );
  if (claimed.matchedCount !== 1) return;
  try {
    const origin = siteOrigin();
    const orderUrl = origin ? `${origin}/store/order/${order.id}` : null;
    await sendMail({ to: payment.customerEmail, ...storeOrderEmail(order, orderUrl) });
  } catch (err) {
    console.error('[storePayments] order confirmation email failed', err);
  }
}

async function alertAdminOnce(payment: PaymentRow, status: string, detail: string): Promise<void> {
  const to = process.env.CONTACT_NOTIFY_EMAIL || process.env.GMAIL_USER;
  if (!to) {
    console.error('[storePayments] no admin address configured; payment alert skipped');
    return;
  }
  // One alert per kind: a payment can owe several kinds of alert over its life.
  const claimed = await StorePayment.updateOne(
    { _id: payment._id, alertsSent: { $ne: status } },
    { $addToSet: { alertsSent: status }, $set: { adminAlertedAt: new Date() } },
  );
  if (claimed.matchedCount !== 1) return;
  try {
    const origin = siteOrigin();
    const alert = storeAdminAlertEmail({
      number: payment.flagmagOrderNumber,
      amount: payment.amount,
      status,
      customerEmail: payment.customerEmail,
      paypalOrderId: payment.paypalOrderId ?? '',
      captureId: payment.paypalCaptureId,
      detail,
      adminUrl: origin ? `${origin}/admin/store` : null,
    });
    await sendMail({ to, ...alert });
  } catch (err) {
    console.error('[storePayments] admin alert email failed', err);
  }
}

/**
 * Whether this sweep counts as an attempt. Each sweep counts once (confirms run
 * inside the sweep do not count again). A capture_pending PayPal check is exempt:
 * PayPal holds can last days, so it is paced by age instead.
 */
function countsAttempt(payment: PaymentRow, plan: RetryAction): boolean {
  return !(plan === 'check_paypal' && payment.status === 'capture_pending');
}

/** Claims a payment for this sweep (CAS on updatedAt) and counts the sweep as one attempt. */
async function claimRetry(payment: PaymentRow, plan: RetryAction): Promise<boolean> {
  const now = new Date();
  const counts = countsAttempt(payment, plan);
  const nextRetryAt = nextRetryAtAfter(
    {
      status: payment.status,
      updatedAt: now,
      confirmAttempts: payment.confirmAttempts + (counts ? 1 : 0),
      lastConfirmAt: now,
      createdAt: payment.createdAt,
    },
    now,
  );
  const change = counts
    ? { $set: { lastConfirmAt: now, nextRetryAt }, $inc: { confirmAttempts: 1 } }
    : { $set: { lastConfirmAt: now, nextRetryAt } };
  const doc = await StorePayment.findOneAndUpdate({ _id: payment._id, updatedAt: payment.updatedAt }, change, {
    returnDocument: 'after',
  })
    .select('confirmAttempts')
    .lean<{ confirmAttempts: number } | null>();
  return doc !== null;
}

async function settleRetryWithoutCapture(payment: PaymentRow, action: 'failed' | 'unknown'): Promise<void> {
  if (action === 'failed') {
    if (payment.paypalCaptureId !== '') {
      // FlagMag already recorded this capture and refuses a plain release, so an admin must cancel the order.
      // 'needs_cancel' stays in ATTENTION_STATUSES so the admin table keeps showing it until resolved
      // (markRefunded moves it to 'failed'; the FlagMag cancellation then shows as cancel-only, no refund).
      await transition(payment._id, payment.status, 'needs_cancel');
      await alertAdminOnce(
        payment,
        'needs_cancel',
        'PayPal denied a capture that FlagMag recorded as pending. Cancel the flagged FlagMag order to release its stock, then mark it resolved in the xFlag admin (no refund is due).',
      );
      return;
    }
    await transition(payment._id, payment.status, 'failed');
    await releasePayment(payment, 'payment_failed');
    return;
  }
  await transition(payment._id, payment.status, 'capture_unknown');
  await alertAdminOnce(payment, 'capture_unknown', 'PayPal capture outcome could not be read on retry.');
}

/** Captured or pending on PayPal: record it and confirm it with FlagMag (pending confirms keep the hold). */
async function settleRetryCapture(payment: PaymentRow, check: PayPalCheckResult): Promise<void> {
  if (!('capture' in check)) {
    await settleRetryWithoutCapture(payment, check.action);
    return;
  }
  // FlagMag already recorded this pending capture; re-confirming would add nothing.
  if (check.action === 'pending' && payment.status === 'capture_pending') return;
  const next: StorePaymentStatus = check.action === 'confirm' ? 'captured' : 'capture_pending';
  const moved = await transition(payment._id, payment.status, next, captureFields(check.capture));
  if (!moved) return;
  await confirmStorePayment(String(payment._id), { countedInSweep: true });
}

function isApprovedUncaptured(order: PayPalCaptureResult): boolean {
  return order.status === 'APPROVED' && !captureUnit(order);
}

/**
 * Approved but never captured (the server died mid-capture). The grace hold has usually expired by now,
 * so FlagMag must re-confirm stock via prepare-capture before PayPal is charged. 409 means the stock is
 * gone or the FlagMag order is cancelled: fail the payment without capturing. Any other failure
 * (network, 5xx, 429) leaves it for the next sweep. The fixed PayPal-Request-Id keeps the capture repeatable.
 */
async function captureUncapturedOnRetry(payment: PaymentRow, paypalOrderId: string): Promise<void> {
  const prepared = await prepareCapture(payment.flagmagOrderId);
  if (!prepared.ok) {
    if (prepared.status === 409) await settleRetryWithoutCapture(payment, 'failed');
    return;
  }
  await settleRetryCapture(payment, await checkPayPalCapture(paypalOrderId));
}

async function checkPendingWithPayPal(payment: PaymentRow): Promise<void> {
  const paypalOrderId = payment.paypalOrderId ?? '';
  const { order, gone } = await lookupPayPalOrder(paypalOrderId);
  if (gone) {
    await settleRetryWithoutCapture(payment, 'failed');
    return;
  }
  // A failed lookup (not a 404) says nothing about the capture. Keep a recorded pending capture as it is.
  if (!order && payment.status === 'capture_pending') return;
  if (order && isApprovedUncaptured(order)) {
    await captureUncapturedOnRetry(payment, paypalOrderId);
    return;
  }
  await settleRetryCapture(payment, afterPayPalCheck(order));
}

async function runRetry(payment: PaymentRow, plan: RetryAction): Promise<void> {
  try {
    if (plan === 'confirm') {
      await confirmStorePayment(String(payment._id), { countedInSweep: true });
      return;
    }
    await checkPendingWithPayPal(payment);
  } catch (err) {
    console.error('[storePayments] retry failed', payment.flagmagOrderNumber, err);
  }
}

/** When the automatic sweep next acts on a payment in this state (the value stored in nextRetryAt). */
function nextRetryAtAfter(view: RetryView, now: Date): Date {
  return new Date(nextRetryDueMs(view, now.getTime()));
}

/**
 * Re-reads a payment and stores its nextRetryAt. Claim and confirm writes already set it; this covers
 * transitions that do not go through them (e.g. capture_pending, failed, needs_cancel).
 */
async function refreshNextRetry(id: Types.ObjectId): Promise<void> {
  const row = await StorePayment.findById(id).select(RETRY_VIEW_FIELDS).lean<RetryView | null>();
  if (!row) return;
  // timestamps: false keeps updatedAt (the claim CAS and the capturing clock) unchanged.
  await StorePayment.updateOne(
    { _id: id },
    { $set: { nextRetryAt: nextRetryAtAfter(row, new Date()) } },
    { timestamps: false },
  );
}

/** Retries FlagMag confirmation (and PayPal status checks) for payments that need it. Never throws. */
export async function retryPendingConfirmations(opts: RetryOptions = {}): Promise<number> {
  const { customerId, flagmagOrderId, limit = DEFAULT_RETRY_LIMIT, manual = false } = opts;
  try {
    await dbConnect();
    const statuses = paymentStatuses(manual ? [...RETRYABLE_STATUSES, 'amount_mismatch'] : [...RETRYABLE_STATUSES]);
    // Automatic sweeps only read rows that are due, so rows waiting on backoff cannot crowd out new failures.
    // Exhausted rows stay out of the automatic window; capture_pending is exempt from the cap (see retryPlan).
    const automaticClauses = [
      { $or: [{ confirmAttempts: { $lt: MAX_CONFIRM_ATTEMPTS } }, { status: 'capture_pending' as StorePaymentStatus }] },
      { $or: [{ nextRetryAt: null }, { nextRetryAt: { $lte: new Date() } }] },
    ];
    const filter = {
      status: { $in: statuses },
      ...(manual ? {} : { $and: automaticClauses }),
      ...(customerId ? { customerId } : {}),
      ...(flagmagOrderId ? { flagmagOrderId } : {}),
    };
    const candidates = await StorePayment.find(filter)
      .sort(manual ? { updatedAt: 1 } : { nextRetryAt: 1 })
      .limit(limit * RETRY_CANDIDATE_FACTOR)
      .lean<PaymentRow[]>();

    let processed = 0;
    for (const payment of candidates) {
      if (processed >= limit) break;
      const plan = retryPlan(payment, Date.now(), { manual });
      if (plan === 'skip') {
        await refreshNextRetry(payment._id);
        continue;
      }
      if (!(await claimRetry(payment, plan))) continue;
      processed += 1;
      await runRetry(payment, plan);
      await alertIfExhausted(payment);
      await alertIfPendingTooLong(payment);
      await refreshNextRetry(payment._id);
    }
    return processed;
  } catch (err) {
    console.error('[storePayments] retry sweep failed', err);
    return 0;
  }
}

/** Page-load retry with a time budget so the page never waits longer than `ms`. */
export function retryWithin(opts: RetryOptions, ms = RETRY_BUDGET_MS): Promise<void> {
  let timer: ReturnType<typeof setTimeout> | undefined;
  const budget = new Promise<void>((resolve) => {
    timer = setTimeout(resolve, ms);
  });
  const work = retryPendingConfirmations(opts).then(
    () => undefined,
    () => undefined,
  );
  return Promise.race([work, budget]).finally(() => clearTimeout(timer));
}

/** Payments a buyer should see as not yet finished (My Orders). */
export async function listUnconfirmedPayments(customerId: string): Promise<UnconfirmedPayment[]> {
  await dbConnect();
  const rows = await StorePayment.find({ customerId, status: { $in: UNCONFIRMED_STATUSES } })
    .sort({ createdAt: -1 })
    .limit(UNCONFIRMED_LIMIT)
    .lean<PaymentRow[]>();
  return rows.map((row) => ({
    flagmagOrderId: row.flagmagOrderId,
    number: row.flagmagOrderNumber,
    amount: row.amount,
    status: row.status,
    createdAt: new Date(row.createdAt).toISOString(),
  }));
}

/** Admin list of payments that need a human decision. */
export async function listPaymentsNeedingAttention(limit = ATTENTION_DEFAULT_LIMIT): Promise<AttentionPayment[]> {
  await dbConnect();
  const rows = await StorePayment.find({ status: { $in: paymentStatuses(ATTENTION_STATUSES) } })
    .sort({ updatedAt: -1 })
    .limit(limit)
    .lean<PaymentRow[]>();
  return rows.map((row) => ({
    id: String(row._id),
    flagmagOrderId: row.flagmagOrderId,
    number: row.flagmagOrderNumber,
    customerEmail: row.customerEmail,
    amount: row.amount,
    status: row.status,
    confirmAttempts: row.confirmAttempts,
    lastConfirmError: row.lastConfirmError,
    lastConfirmCode: row.lastConfirmCode,
    paypalOrderId: row.paypalOrderId ?? '',
    paypalCaptureId: row.paypalCaptureId,
    updatedAt: new Date(row.updatedAt).toISOString(),
  }));
}

/** Local StorePayment status for each of these FlagMag order ids (ids without a payment are omitted). */
export async function paymentStatusesByOrderId(flagmagOrderIds: string[]): Promise<Record<string, string>> {
  if (flagmagOrderIds.length === 0) return {};
  await dbConnect();
  const rows = await StorePayment.find({ flagmagOrderId: { $in: flagmagOrderIds } })
    .select('flagmagOrderId status')
    .lean<{ flagmagOrderId: string; status: string }[]>();
  return Object.fromEntries(rows.map((row) => [row.flagmagOrderId, row.status]));
}

/** Which of these FlagMag order ids already have a recorded refund locally. */
export async function refundedOrderIds(flagmagOrderIds: string[]): Promise<string[]> {
  if (flagmagOrderIds.length === 0) return [];
  await dbConnect();
  const rows = await StorePayment.find({
    flagmagOrderId: { $in: flagmagOrderIds },
    refundedAt: { $ne: null },
  })
    .select('flagmagOrderId')
    .lean<{ flagmagOrderId: string }[]>();
  return rows.map((row) => row.flagmagOrderId);
}

function paymentLookup(paymentId: string, flagmagOrderId: string): Record<string, unknown>[] {
  return [
    ...(OBJECT_ID_RE.test(paymentId) ? [{ _id: paymentId }] : []),
    ...(flagmagOrderId ? [{ flagmagOrderId }] : []),
  ];
}

/**
 * Records a manual refund done outside the system, or resolves a needs_cancel payment (PayPal denied the
 * capture, so nothing was taken and nothing is refunded). Resolution moves it to 'failed' and stamps
 * refundedAt, which is what hides the FlagMag cancellation from the "Refunds needed" list.
 * Returns false when no refundable payment matched.
 */
export async function markRefunded(input: {
  paymentId: string;
  flagmagOrderId: string;
  note: string;
}): Promise<boolean> {
  const clauses = paymentLookup(input.paymentId, input.flagmagOrderId);
  if (clauses.length === 0) return false;

  await dbConnect();
  const payment = await StorePayment.findOne({ $or: clauses, status: { $in: REFUNDABLE_STATUSES } })
    .select('_id status')
    .lean<{ _id: Types.ObjectId; status: StorePaymentStatus } | null>();
  if (!payment) return false;

  const res = await StorePayment.updateOne(
    { _id: payment._id, status: payment.status },
    {
      $set: {
        status: resolvedStatusFor(payment.status),
        refundedAt: new Date(),
        refundNote: input.note.slice(0, REFUND_NOTE_MAX),
      },
    },
  );
  return res.matchedCount === 1;
}

/** The status a manual refund/resolution moves a payment to: no money was taken for needs_cancel. */
export function resolvedStatusFor(status: StorePaymentStatus): StorePaymentStatus {
  return status === 'needs_cancel' ? 'failed' : 'refunded';
}
