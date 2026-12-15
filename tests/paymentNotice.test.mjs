import { test } from 'node:test';
import assert from 'node:assert/strict';
import { paymentNoticeKind } from '../lib/store/paymentNotice.ts';

test('needs_refund gets the refund notice', () => {
  assert.equal(paymentNoticeKind('needs_refund'), 'refund');
});

test('capture_pending and amount_mismatch get the checkout reply copy, not "finalising"', () => {
  assert.equal(paymentNoticeKind('capture_pending'), 'reply');
  assert.equal(paymentNoticeKind('amount_mismatch'), 'reply');
});

test('only captured and confirm_failed (money known to be taken) get the finalising notice', () => {
  for (const status of ['captured', 'confirm_failed']) {
    assert.equal(paymentNoticeKind(status), 'finalising', status);
  }
});

test('capturing and capture_unknown never say "payment received": PayPal may not have charged', () => {
  for (const status of ['capturing', 'capture_unknown']) {
    assert.equal(paymentNoticeKind(status), 'reply', status);
  }
});
