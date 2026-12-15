import { test } from 'node:test';
import assert from 'node:assert/strict';
import { refundLinesFrom } from '../app/admin/store/refundLines.ts';

function ledgerRow(orderId, overrides = {}) {
  return {
    orderId,
    number: `XF-${orderId}`,
    paidAt: null,
    orderStatus: 'cancelled',
    total: 1000,
    amountOwed: 0,
    commissionPercent: 0,
    settlementStatus: 'none',
    settledAt: null,
    reference: '',
    batchId: null,
    customerEmail: 'buyer@example.com',
    customerName: 'Buyer',
    captureId: 'CAP-1',
    cancelledAfterSettlement: false,
    ...overrides,
  };
}

function payment(id, flagmagOrderId, overrides = {}) {
  return {
    id,
    flagmagOrderId,
    number: `XF-${flagmagOrderId}`,
    customerEmail: 'buyer@example.com',
    amount: 1000,
    status: 'needs_refund',
    confirmAttempts: 1,
    lastConfirmError: 'order cancelled',
    lastConfirmCode: 'order_cancelled',
    paypalOrderId: 'PP-1',
    paypalCaptureId: 'CAP-1',
    updatedAt: '2026-12-01T00:00:00.000Z',
    ...overrides,
  };
}

test('keeps only the xFlag line when a FlagMag cancellation is also a needs_refund payment', () => {
  // Arrange
  const data = {
    attention: [payment('p1', 'o1')],
    refunds: [ledgerRow('o1')],
  };

  // Act
  const lines = refundLinesFrom(data);

  // Assert
  assert.equal(lines.length, 1);
  assert.equal(lines[0].key, 'xf-p1');
  assert.equal(lines[0].paymentId, 'p1');
});

test('keeps FlagMag lines for orders without a needs_refund payment', () => {
  // Arrange
  const data = {
    attention: [payment('p1', 'o1')],
    refunds: [ledgerRow('o1'), ledgerRow('o2')],
  };

  // Act
  const keys = refundLinesFrom(data).map(line => line.key);

  // Assert
  assert.deepEqual(keys, ['fm-o2', 'xf-p1']);
});

test('ignores attention payments that are not needs_refund', () => {
  // Arrange
  const data = {
    attention: [payment('p1', 'o1', { status: 'declined' })],
    refunds: [ledgerRow('o1')],
  };

  // Act
  const keys = refundLinesFrom(data).map(line => line.key);

  // Assert
  assert.deepEqual(keys, ['fm-o1']);
});

test('marks FlagMag lines resolve-only when the local payment needs cancel', () => {
  // Arrange
  const data = {
    attention: [],
    refunds: [ledgerRow('o1')],
    refundPaymentStatuses: { o1: 'needs_cancel' },
  };

  // Act
  const [line] = refundLinesFrom(data);

  // Assert
  assert.equal(line.resolveOnly, true);
  assert.match(line.reason, /no refund due/);
});
