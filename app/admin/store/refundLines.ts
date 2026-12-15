import type { LedgerRow } from '@/lib/store/types';

/** A StorePayment row that needs admin attention (FlagMag-side fields are not shown here). */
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

export type PaymentsData = {
  attention: AttentionPayment[];
  refunds: LedgerRow[];
  /** Local StorePayment status keyed by FlagMag order id, for the refund rows. */
  refundPaymentStatuses?: Record<string, string>;
  refundsError?: string;
  refundsNotice?: string;
};

/** One line in the "Refunds needed" list, from either FlagMag cancellations or xFlag needs_refund payments. */
export type RefundLine = {
  key: string;
  flagmagOrderId: string;
  paymentId: string | null;
  number: string;
  customerEmail: string;
  captureId: string;
  amount: number;
  reason: string;
  /** PayPal denied the capture, so no money is owed: the line is resolved, not refunded. */
  resolveOnly: boolean;
};

export const NO_REFUND_DUE_REASON = 'PayPal denied — no refund due, just mark resolved';

function fromFlagMagLine(data: PaymentsData, row: LedgerRow): RefundLine {
  const resolveOnly = data.refundPaymentStatuses?.[row.orderId] === 'needs_cancel';
  return {
    key: `fm-${row.orderId}`,
    flagmagOrderId: row.orderId,
    paymentId: null,
    number: row.number,
    customerEmail: row.customerEmail,
    captureId: row.captureId,
    amount: row.total,
    reason: resolveOnly ? NO_REFUND_DUE_REASON : `Cancelled in FlagMag (${row.orderStatus})`,
    resolveOnly,
  };
}

/**
 * Builds the "Refunds needed" list. An order can appear both as a FlagMag cancellation and as an
 * xFlag needs_refund payment (cancelled after the capture was recorded). In that case only the
 * xFlag line is kept, because it carries the paymentId needed to mark the refund.
 */
export function refundLinesFrom(data: PaymentsData): RefundLine[] {
  const needsRefund = data.attention.filter(payment => payment.status === 'needs_refund');
  const needsRefundOrderIds = new Set(needsRefund.map(payment => payment.flagmagOrderId));
  const fromFlagMag = data.refunds
    .filter(row => !needsRefundOrderIds.has(row.orderId))
    .map<RefundLine>(row => fromFlagMagLine(data, row));
  const fromPayments = needsRefund.map<RefundLine>(payment => ({
    key: `xf-${payment.id}`,
    flagmagOrderId: payment.flagmagOrderId,
    paymentId: payment.id,
    number: payment.number,
    customerEmail: payment.customerEmail,
    captureId: payment.paypalCaptureId,
    amount: payment.amount,
    reason: payment.lastConfirmError || payment.lastConfirmCode || 'Payment could not be confirmed in FlagMag',
    resolveOnly: false,
  }));
  return [...fromFlagMag, ...fromPayments];
}
