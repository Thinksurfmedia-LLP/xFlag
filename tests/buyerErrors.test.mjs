import { test } from 'node:test';
import assert from 'node:assert/strict';
import { toBuyerFailure, isBuyerCorrectable, STORE_UNAVAILABLE_CODE } from '../lib/store/buyerErrors.ts';

const fail = (status, code, extra = {}) => ({ status, code, error: `raw ${code}`, extra });

test('buyer-correctable 4xx answers pass through unchanged, extra included', () => {
  for (const code of ['invalid_input', 'quote_problem', 'out_of_stock', 'too_many_reservations', 'idempotency_conflict']) {
    const input = fail(code === 'too_many_reservations' ? 429 : 409, code, { lines: [1] });
    assert.deepEqual(toBuyerFailure(input), input);
  }
});

test('an invalid or rotated storefront key never reaches the buyer', () => {
  const out = toBuyerFailure(fail(401, 'invalid_key'));
  assert.equal(out.status, 503);
  assert.equal(out.code, STORE_UNAVAILABLE_CODE);
  assert.doesNotMatch(out.error, /key/i);
});

test('403 and key codes on other statuses are hidden too', () => {
  assert.equal(isBuyerCorrectable(fail(403, 'forbidden')), false);
  assert.equal(isBuyerCorrectable(fail(400, 'invalid_key')), false);
});

test('5xx and network failures (status 0) become store_unavailable', () => {
  for (const status of [0, 500, 502, 503]) {
    const out = toBuyerFailure(fail(status, 'boom', { lines: [1] }));
    assert.equal(out.status, 503);
    assert.equal(out.code, STORE_UNAVAILABLE_CODE);
    assert.deepEqual(out.extra, {});
  }
});
