import { test } from 'node:test';
import assert from 'node:assert/strict';
import {
  ALERT_STATUSES,
  ATTENTION_STATUSES,
  CAPTURING_STALE_MS,
  MAX_CONFIRM_ATTEMPTS,
  RETRYABLE_STATUSES,
  RETRY_MIN_AGE_MS,
  TERMINAL_CONFIRM_CODES,
  afterPayPalCheck,
  captureProblem,
  captureUnit,
  checkoutHash,
  clientReply,
  isPayPalDecline,
  normalizeCartItems,
  normalizeCheckoutBody,
  normalizeQuoteBody,
  PENDING_GRACE_MS,
  PENDING_RETRY_GAP_MS,
  RETRY_BACKOFF_CAP_MS,
  retryGapMs,
  nextRetryDueMs,
  retryPlan,
  statusAfterConfirm,
  toCents,
} from '../lib/store/checkoutRules.ts';

const PRODUCT_A = '64b000000000000000000001';
const PRODUCT_B = '64b000000000000000000002';
const VARIANT_A = '64c00000000000000000000A';
const VARIANT_B = '64c00000000000000000000b';
const NOW = Date.parse('2026-12-09T12:00:00Z');

const ADDRESS = {
  fullAddress: '1 Main St, Springfield',
  houseNo: '1',
  street: 'Main St',
  city: 'Springfield',
  state: 'IL',
  zip: '62701',
};

const shipCheckout = (overrides = {}) => ({
  items: [
    { productId: PRODUCT_A, variantId: VARIANT_A, qty: 2 },
    { productId: PRODUCT_B, variantId: VARIANT_B, qty: 1 },
  ],
  contact: { name: 'Ada', phone: '555', email: 'ada@example.com' },
  shippingMethodId: 'std',
  giftWrap: false,
  address: ADDRESS,
  ...overrides,
});

const completedUnit = (value = '12.50', currency = 'USD') => ({
  id: 'CAP1',
  status: 'COMPLETED',
  amount: { value, currency_code: currency },
});
const captureResp = (unit, status = 'COMPLETED') => ({
  status,
  purchase_units: [{ payments: { captures: [unit] } }],
});

test('toCents rounds numbers and numeric strings to cents', () => {
  assert.equal(toCents(12.5), 1250);
  assert.equal(toCents('12.34'), 1234);
  assert.equal(toCents('0.29'), 29);
  assert.equal(toCents(0), 0);
});

test('normalizeCartItems accepts valid items and lowercases ids', () => {
  const items = normalizeCartItems([{ productId: PRODUCT_A.toUpperCase(), variantId: VARIANT_A, qty: 3 }]);
  assert.deepEqual(items, [{ productId: PRODUCT_A, variantId: VARIANT_A.toLowerCase(), qty: 3 }]);
});

test('normalizeCartItems rejects non-arrays, empty and oversized arrays', () => {
  assert.equal(normalizeCartItems('nope'), null);
  assert.equal(normalizeCartItems([]), null);
  const fifty = Array.from({ length: 50 }, () => ({ productId: PRODUCT_A, variantId: VARIANT_A, qty: 1 }));
  assert.equal(normalizeCartItems(fifty).length, 50);
  assert.equal(normalizeCartItems([...fifty, fifty[0]]), null);
});

test('normalizeCartItems rejects bad ids, quantities and item shapes', () => {
  assert.equal(normalizeCartItems([{ productId: 'abc', variantId: VARIANT_A, qty: 1 }]), null);
  assert.equal(normalizeCartItems([{ productId: PRODUCT_A, variantId: 'zz', qty: 1 }]), null);
  assert.equal(normalizeCartItems([{ productId: PRODUCT_A, variantId: VARIANT_A, qty: 0 }]), null);
  assert.equal(normalizeCartItems([{ productId: PRODUCT_A, variantId: VARIANT_A, qty: 100 }]), null);
  assert.equal(normalizeCartItems([{ productId: PRODUCT_A, variantId: VARIANT_A, qty: 1.5 }]), null);
  assert.equal(normalizeCartItems([{ productId: PRODUCT_A, variantId: VARIANT_A, qty: '2' }]), null);
  assert.equal(normalizeCartItems([null]), null);
  assert.equal(normalizeCartItems(['x']), null);
});

test('normalizeQuoteBody accepts a minimal body and defaults giftWrap to false', () => {
  const result = normalizeQuoteBody({ items: [{ productId: PRODUCT_A, variantId: VARIANT_A, qty: 1 }] });
  assert.equal(result.ok, true);
  assert.equal(result.value.giftWrap, false);
  assert.equal('couponCode' in result.value, false);
});

test('normalizeQuoteBody keeps optional strings and treats giftWrap only when true', () => {
  const result = normalizeQuoteBody({
    items: [{ productId: PRODUCT_A, variantId: VARIANT_A, qty: 1 }],
    couponCode: 'SAVE',
    shippingMethodId: 'std',
    taxState: 'IL',
    giftWrap: 'yes',
  });
  assert.equal(result.ok, true);
  assert.equal(result.value.couponCode, 'SAVE');
  assert.equal(result.value.shippingMethodId, 'std');
  assert.equal(result.value.taxState, 'IL');
  assert.equal(result.value.giftWrap, false);
});

test('normalizeQuoteBody rejects bad bodies, bad items and overlong strings', () => {
  const items = [{ productId: PRODUCT_A, variantId: VARIANT_A, qty: 1 }];
  assert.deepEqual(normalizeQuoteBody(null), { ok: false, error: 'Invalid request body.' });
  assert.equal(normalizeQuoteBody({ items: [] }).ok, false);
  assert.equal(normalizeQuoteBody({ items, couponCode: 'x'.repeat(101) }).ok, false);
  assert.equal(normalizeQuoteBody({ items, shippingMethodId: 5 }).ok, false);
  assert.equal(normalizeQuoteBody({ items, taxState: 'y'.repeat(101) }).ok, false);
});

test('normalizeCheckoutBody accepts a delivery checkout and trims contact and address', () => {
  const result = normalizeCheckoutBody(
    shipCheckout({ contact: { name: ' Ada ', phone: '', email: ' a@b.co ' }, couponCode: ' ' })
  );
  assert.equal(result.ok, true);
  assert.equal(result.value.contact.name, 'Ada');
  assert.equal(result.value.contact.email, 'a@b.co');
  assert.deepEqual(result.value.address, ADDRESS);
  assert.equal('pickup' in result.value, false);
  assert.equal('couponCode' in result.value, false);
  assert.equal(result.value.giftWrap, false);
});

test('normalizeCheckoutBody accepts a pickup checkout and keeps only pickup keys', () => {
  const result = normalizeCheckoutBody(
    shipCheckout({ address: undefined, pickup: { state: 'IL', city: 'Chicago', extra: 'x' }, couponCode: 'C1' })
  );
  assert.equal(result.ok, true);
  assert.deepEqual(result.value.pickup, { state: 'IL', city: 'Chicago' });
  assert.equal(result.value.couponCode, 'C1');
  assert.equal('address' in result.value, false);
});

test('normalizeCheckoutBody requires exactly one of address or pickup', () => {
  assert.equal(normalizeCheckoutBody(shipCheckout({ address: undefined })).ok, false);
  assert.equal(normalizeCheckoutBody(shipCheckout({ pickup: { state: 'IL', city: 'X' } })).ok, false);
});

test('normalizeCheckoutBody rejects invalid contact, address, pickup, gift wrap and coupon values', () => {
  assert.equal(normalizeCheckoutBody(shipCheckout({ contact: 'ada' })).ok, false);
  assert.equal(normalizeCheckoutBody(shipCheckout({ contact: { name: 'x'.repeat(201) } })).ok, false);
  assert.equal(normalizeCheckoutBody(shipCheckout({ address: 'Main St' })).ok, false);
  assert.equal(normalizeCheckoutBody(shipCheckout({ address: { ...ADDRESS, zip: 1 } })).ok, false);
  assert.equal(normalizeCheckoutBody(shipCheckout({ address: undefined, pickup: { state: 'z'.repeat(101), city: 'X' } })).ok, false);
  assert.equal(normalizeCheckoutBody(shipCheckout({ giftWrap: 'true' })).ok, false);
  assert.equal(normalizeCheckoutBody(shipCheckout({ couponCode: 'c'.repeat(51) })).ok, false);
  assert.equal(normalizeCheckoutBody(shipCheckout({ shippingMethodId: 's'.repeat(101) })).ok, false);
  assert.equal(normalizeCheckoutBody(shipCheckout({ items: [] })).ok, false);
  assert.equal(normalizeCheckoutBody(null).ok, false);
});

test('checkoutHash is a stable sha256 hex digest', () => {
  const hash = checkoutHash(normalizeCheckoutBody(shipCheckout()).value);
  assert.match(hash, /^[a-f0-9]{64}$/);
  assert.equal(hash, checkoutHash(normalizeCheckoutBody(shipCheckout()).value));
});

test('checkoutHash ignores item order and address key order', () => {
  const base = normalizeCheckoutBody(shipCheckout()).value;
  const reordered = normalizeCheckoutBody(
    shipCheckout({
      items: [...shipCheckout().items].reverse(),
      address: { zip: ADDRESS.zip, state: ADDRESS.state, city: ADDRESS.city, street: ADDRESS.street, houseNo: ADDRESS.houseNo, fullAddress: ADDRESS.fullAddress },
    })
  ).value;
  assert.equal(checkoutHash(base), checkoutHash(reordered));
});

test('checkoutHash changes when the quantity, shipping, gift wrap, address or email changes', () => {
  const hash = (o) => checkoutHash(normalizeCheckoutBody(shipCheckout(o)).value);
  const base = hash({});
  assert.notEqual(base, hash({ items: [{ productId: PRODUCT_A, variantId: VARIANT_A, qty: 3 }] }));
  assert.notEqual(base, hash({ shippingMethodId: 'express' }));
  assert.notEqual(base, hash({ giftWrap: true }));
  assert.notEqual(base, hash({ address: { ...ADDRESS, zip: '00000' } }));
  assert.notEqual(base, hash({ contact: { name: 'Ada', phone: '', email: 'other@example.com' } }));
});

test('checkoutHash ignores name and phone and differs for pickup versus delivery', () => {
  const hash = (o) => checkoutHash(normalizeCheckoutBody(shipCheckout(o)).value);
  assert.equal(hash({}), hash({ contact: { name: 'Someone Else', phone: '999', email: 'ada@example.com' } }));
  assert.notEqual(hash({}), hash({ address: undefined, pickup: { state: 'IL', city: 'Springfield' } }));
});

test('captureUnit returns the first capture or null', () => {
  assert.deepEqual(captureUnit(captureResp(completedUnit())), completedUnit());
  assert.equal(captureUnit(null), null);
  assert.equal(captureUnit(undefined), null);
  assert.equal(captureUnit({ purchase_units: [] }), null);
  assert.equal(captureUnit({ purchase_units: [{ payments: { captures: [] } }] }), null);
});

test('captureProblem returns null for a completed capture of the exact total', () => {
  assert.equal(captureProblem(captureResp(completedUnit('12.50')), 12.5), null);
});

test('captureProblem reports amount_mismatch for wrong amount, currency or missing capture', () => {
  assert.equal(captureProblem(captureResp(completedUnit('12.49')), 12.5), 'amount_mismatch');
  assert.equal(captureProblem(captureResp(completedUnit('12.50', 'EUR')), 12.5), 'amount_mismatch');
  assert.equal(captureProblem(captureResp({ status: 'COMPLETED', amount: { value: 'abc', currency_code: 'USD' } }), 12.5), 'amount_mismatch');
  assert.equal(captureProblem({ status: 'COMPLETED', purchase_units: [] }, 12.5), 'amount_mismatch');
  assert.equal(captureProblem(captureResp({ ...completedUnit(), status: 'DECLINED' }), 0), 'amount_mismatch');
});

test('captureProblem reports payment_declined and payment_pending for right-amount captures', () => {
  assert.equal(captureProblem(captureResp({ ...completedUnit(), status: 'DECLINED' }), 12.5), 'payment_declined');
  assert.equal(captureProblem(captureResp({ ...completedUnit(), status: 'FAILED' }), 12.5), 'payment_declined');
  assert.equal(captureProblem(captureResp({ ...completedUnit(), status: 'PENDING' }, 'PENDING'), 12.5), 'payment_pending');
  assert.equal(captureProblem(captureResp({ ...completedUnit(), status: 'COMPLETED' }, 'PENDING'), 12.5), 'payment_pending');
});

test('statusAfterConfirm maps success, pending and amount mismatch', () => {
  assert.equal(statusAfterConfirm({ ok: true, status: 200 }), 'confirmed');
  assert.equal(statusAfterConfirm({ ok: false, status: 202 }), 'capture_pending');
  assert.equal(statusAfterConfirm({ ok: false, status: 409, code: 'payment_pending' }), 'capture_pending');
  assert.equal(statusAfterConfirm({ ok: false, status: 409, code: 'amount_mismatch' }), 'amount_mismatch');
});

test('statusAfterConfirm maps every terminal code to needs_refund', () => {
  assert.equal(TERMINAL_CONFIRM_CODES.length, 5);
  for (const code of TERMINAL_CONFIRM_CODES) {
    assert.equal(statusAfterConfirm({ ok: false, status: 409, code }), 'needs_refund', code);
  }
});

test('statusAfterConfirm treats transient and unknown failures as confirm_failed', () => {
  assert.equal(statusAfterConfirm({ ok: false, status: 0 }), 'confirm_failed');
  assert.equal(statusAfterConfirm({ ok: false, status: 500 }), 'confirm_failed');
  assert.equal(statusAfterConfirm({ ok: false, status: 429 }), 'confirm_failed');
  assert.equal(statusAfterConfirm({ ok: false, status: 401, code: 'unauthorized' }), 'confirm_failed');
});

test('retryPlan skips when attempts are exhausted, except for a manual retry', () => {
  const p = { status: 'captured', updatedAt: NOW - RETRY_MIN_AGE_MS * 10, confirmAttempts: MAX_CONFIRM_ATTEMPTS };
  assert.equal(retryPlan(p, NOW), 'skip');
  assert.equal(retryPlan(p, NOW, { manual: true }), 'confirm');
});

test('isPayPalDecline matches only a 422 instrument decline', () => {
  assert.equal(isPayPalDecline(422, '{"details":[{"issue":"INSTRUMENT_DECLINED"}]}'), true);
  assert.equal(isPayPalDecline(500, 'INSTRUMENT_DECLINED'), false);
  assert.equal(isPayPalDecline(422, '{"name":"UNPROCESSABLE_ENTITY"}'), false);
});

test('retryPlan skips records updated too recently unless manual', () => {
  const recent = new Date(NOW - RETRY_MIN_AGE_MS + 1);
  assert.equal(retryPlan({ status: 'captured', updatedAt: recent, confirmAttempts: 0 }, NOW), 'skip');
  assert.equal(retryPlan({ status: 'captured', updatedAt: recent, confirmAttempts: 0 }, NOW, { manual: true }), 'confirm');
});

test('retryPlan confirms captured and confirm_failed records', () => {
  const old = NOW - RETRY_MIN_AGE_MS * 2;
  assert.equal(retryPlan({ status: 'captured', updatedAt: old, confirmAttempts: 1 }, NOW), 'confirm');
  assert.equal(retryPlan({ status: 'confirm_failed', updatedAt: new Date(old), confirmAttempts: 1 }, NOW), 'confirm');
});

test('retryPlan checks PayPal for capture_pending and capture_unknown records', () => {
  const old = NOW - RETRY_MIN_AGE_MS * 2;
  assert.equal(retryPlan({ status: 'capture_pending', updatedAt: old, confirmAttempts: 0 }, NOW), 'check_paypal');
  assert.equal(retryPlan({ status: 'capture_unknown', updatedAt: new Date(old).toISOString(), confirmAttempts: 0 }, NOW), 'check_paypal');
});

test('retryPlan checks PayPal for capturing only once stale', () => {
  const fresh = NOW - (CAPTURING_STALE_MS - 1000);
  const stale = NOW - CAPTURING_STALE_MS;
  assert.equal(retryPlan({ status: 'capturing', updatedAt: stale, confirmAttempts: 0 }, NOW), 'check_paypal');
  assert.equal(retryPlan({ status: 'capturing', updatedAt: fresh, confirmAttempts: 0 }, NOW), 'skip');
  assert.equal(retryPlan({ status: 'capturing', updatedAt: fresh, confirmAttempts: 0 }, NOW, { manual: true }), 'skip');
});

test('retryPlan retries amount_mismatch only when manual', () => {
  const old = NOW - RETRY_MIN_AGE_MS * 2;
  assert.equal(retryPlan({ status: 'amount_mismatch', updatedAt: old, confirmAttempts: 0 }, NOW), 'skip');
  assert.equal(retryPlan({ status: 'amount_mismatch', updatedAt: old, confirmAttempts: 0 }, NOW, { manual: true }), 'confirm');
});

test('retryPlan skips every other status', () => {
  const old = NOW - RETRY_MIN_AGE_MS * 2;
  for (const status of ['reserving', 'created', 'confirmed', 'needs_refund', 'refunded', 'failed', 'abandoned']) {
    assert.equal(retryPlan({ status, updatedAt: old, confirmAttempts: 0 }, NOW, { manual: true }), 'skip', status);
  }
});

test('afterPayPalCheck returns unknown for a missing order', () => {
  assert.deepEqual(afterPayPalCheck(null), { action: 'unknown' });
});

test('afterPayPalCheck confirms a completed capture with its fields', () => {
  const order = {
    status: 'COMPLETED',
    payer: { email_address: 'buyer@example.com' },
    purchase_units: [{ payments: { captures: [{ id: 'CAP9', status: 'COMPLETED', amount: { value: '20.00', currency_code: 'USD' } }] } }],
  };
  assert.deepEqual(afterPayPalCheck(order), {
    action: 'confirm',
    capture: { captureId: 'CAP9', capturedAmount: 20, captureStatus: 'COMPLETED', payerEmail: 'buyer@example.com', currency: 'USD' },
  });
});

test('afterPayPalCheck keeps the capture currency so FlagMag can flag a non-USD capture', () => {
  const order = {
    status: 'COMPLETED',
    purchase_units: [{ payments: { captures: [{ id: 'CAP10', status: 'COMPLETED', amount: { value: '20.00', currency_code: 'EUR' } }] } }],
  };
  assert.equal(afterPayPalCheck(order).capture.currency, 'EUR');
});

test('afterPayPalCheck reports a pending capture with empty payer email when none is given', () => {
  const order = { status: 'PENDING', purchase_units: [{ payments: { captures: [{ id: 'CAP8', status: 'PENDING', amount: { value: '5.00' } }] } }] };
  assert.deepEqual(afterPayPalCheck(order), {
    action: 'pending',
    capture: { captureId: 'CAP8', capturedAmount: 5, captureStatus: 'PENDING', payerEmail: '', currency: '' },
  });
});

test('afterPayPalCheck fails declined or failed captures', () => {
  for (const status of ['DECLINED', 'FAILED']) {
    const order = { status, purchase_units: [{ payments: { captures: [{ id: 'C', status, amount: { value: '1.00' } }] } }] };
    assert.deepEqual(afterPayPalCheck(order), { action: 'failed' }, status);
  }
});

test('afterPayPalCheck fails a voided order without a capture and is unknown otherwise', () => {
  assert.deepEqual(afterPayPalCheck({ status: 'VOIDED', purchase_units: [] }), { action: 'failed' });
  assert.deepEqual(afterPayPalCheck({ status: 'APPROVED', purchase_units: [] }), { action: 'unknown' });
  assert.deepEqual(afterPayPalCheck({ status: 'COMPLETED' }), { action: 'unknown' });
  const refunded = { purchase_units: [{ payments: { captures: [{ id: 'C', status: 'REFUNDED', amount: { value: '1.00' } }] } }] };
  assert.deepEqual(afterPayPalCheck(refunded), { action: 'unknown' });
});

test('clientReply returns the PLAN table for every status', () => {
  assert.deepEqual(clientReply('confirmed'), { httpStatus: 200 });
  assert.deepEqual(clientReply('capture_pending'), {
    httpStatus: 202,
    error: "Your payment is pending with PayPal — we'll email you once it clears.",
    code: 'payment_pending',
  });
  for (const status of ['captured', 'confirm_failed']) {
    assert.deepEqual(clientReply(status), {
      httpStatus: 202,
      error: "Payment received — we're finalising your order. It will appear in My Orders shortly.",
      code: 'finalising',
    }, status);
  }
  assert.deepEqual(clientReply('capturing'), {
    httpStatus: 202,
    error: "We're checking your payment with PayPal — you'll get an email once it's confirmed.",
    code: 'finalising',
  });
  assert.equal(clientReply('amount_mismatch').httpStatus, 409);
  assert.equal(clientReply('amount_mismatch').code, 'amount_mismatch');
  for (const status of ['needs_refund', 'refunded']) {
    assert.equal(clientReply(status).httpStatus, 409, status);
    assert.equal(clientReply(status).code, 'needs_refund', status);
  }
  assert.deepEqual(clientReply('failed'), {
    httpStatus: 402,
    error: 'Your payment was declined — please try another payment method.',
    code: 'payment_declined',
  });
  assert.equal(clientReply('capture_unknown').httpStatus, 502);
  assert.equal(clientReply('capture_unknown').code, 'payment_unconfirmed');
});

test('clientReply falls back to checkout_replaced for abandoned, reserving and unknown statuses', () => {
  for (const status of ['abandoned', 'reserving', 'something_else']) {
    const reply = clientReply(status);
    assert.equal(reply.httpStatus, 409, status);
    assert.equal(reply.code, 'checkout_replaced', status);
    assert.match(reply.error, /You have not been charged/);
  }
});

test('constant lists match the PLAN', () => {
  assert.deepEqual(RETRYABLE_STATUSES, ['captured', 'confirm_failed', 'capture_pending', 'capture_unknown', 'capturing']);
  assert.deepEqual(ATTENTION_STATUSES, [...RETRYABLE_STATUSES, 'amount_mismatch', 'needs_refund', 'needs_cancel']);
  assert.deepEqual(ALERT_STATUSES, ['confirm_failed', 'needs_refund', 'amount_mismatch', 'capture_unknown']);
  assert.equal(MAX_CONFIRM_ATTEMPTS, 50);
  assert.equal(RETRY_MIN_AGE_MS, 30000);
  assert.equal(CAPTURING_STALE_MS, 120000);
});

test('retryGapMs doubles per attempt and is capped at six hours', () => {
  assert.equal(retryGapMs(0), RETRY_MIN_AGE_MS);
  assert.equal(retryGapMs(1), RETRY_MIN_AGE_MS * 2);
  assert.equal(retryGapMs(3), RETRY_MIN_AGE_MS * 8);
  assert.equal(retryGapMs(MAX_CONFIRM_ATTEMPTS), RETRY_BACKOFF_CAP_MS);
});

test('retryPlan waits the backoff gap between automatic confirm sweeps', () => {
  const recent = new Date(NOW - retryGapMs(3) + 1);
  assert.equal(retryPlan({ status: 'confirm_failed', updatedAt: recent, confirmAttempts: 3 }, NOW), 'skip');
  const due = new Date(NOW - retryGapMs(3));
  assert.equal(retryPlan({ status: 'confirm_failed', updatedAt: due, confirmAttempts: 3 }, NOW), 'confirm');
});

test('retryPlan keeps checking capture_pending after the attempt cap', () => {
  const old = new Date(NOW - PENDING_RETRY_GAP_MS * 2);
  const created = new Date(NOW - PENDING_GRACE_MS * 24);
  const row = { status: 'capture_pending', updatedAt: old, lastConfirmAt: old, createdAt: created, confirmAttempts: MAX_CONFIRM_ATTEMPTS };
  assert.equal(retryPlan(row, NOW), 'check_paypal');
});

test('retryPlan paces capture_pending checks at 15 minutes once older than an hour', () => {
  const created = new Date(NOW - PENDING_GRACE_MS - 1000);
  const lastCheck = new Date(NOW - PENDING_RETRY_GAP_MS + 1);
  assert.equal(
    retryPlan({ status: 'capture_pending', updatedAt: lastCheck, lastConfirmAt: lastCheck, createdAt: created, confirmAttempts: 0 }, NOW),
    'skip',
  );
});

test('nextRetryDueMs gives the time the sweep becomes due, or never for rows it does not act on', () => {
  const base = { updatedAt: new Date(0), lastConfirmAt: new Date(0), createdAt: new Date(0) };
  // confirm_failed after one attempt waits retryGapMs(1) = 60 seconds.
  assert.equal(nextRetryDueMs({ ...base, status: 'confirm_failed', confirmAttempts: 1 }, 0), 60000);
  assert.equal(nextRetryDueMs({ ...base, status: 'confirm_failed', confirmAttempts: 50 }, 0), 8.64e15);
  assert.equal(nextRetryDueMs({ ...base, status: 'needs_refund', confirmAttempts: 0 }, 0), 8.64e15);
  assert.equal(nextRetryDueMs({ ...base, status: 'capturing', confirmAttempts: 0 }, 0), 120000);
});

test('nextRetryDueMs after a counted attempt is the next backoff gap, and the row is not due before it', () => {
  // Mirrors what claimRetry and recordConfirmOutcome store: attempts already counted, lastConfirmAt = now.
  const attemptedAt = NOW;
  const afterAttempt = { status: 'confirm_failed', updatedAt: attemptedAt, lastConfirmAt: attemptedAt, createdAt: attemptedAt, confirmAttempts: 4 };
  const due = nextRetryDueMs(afterAttempt, attemptedAt);
  assert.equal(due, attemptedAt + retryGapMs(4));
  assert.equal(retryPlan(afterAttempt, due - 1), 'skip');
  assert.equal(retryPlan(afterAttempt, due), 'confirm');
});
