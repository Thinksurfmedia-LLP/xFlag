/**
 * Which buyer-facing notice fits an unconfirmed payment. Pure: no runtime imports.
 * - refund: FlagMag could not place the order; we will refund the buyer.
 * - reply: the payment needs a checkout-style message (clientReply copy), not "finalising".
 * - finalising: PayPal has captured the money (captured, confirm_failed) and FlagMag is about to confirm the order.
 */
export type PaymentNoticeKind = 'refund' | 'reply' | 'finalising';

// capturing and capture_unknown: PayPal may not have charged yet, so never say 'payment received'.
const REPLY_STATUSES: readonly string[] = ['capture_pending', 'amount_mismatch', 'capturing', 'capture_unknown'];

export function paymentNoticeKind(status: string): PaymentNoticeKind {
  if (status === 'needs_refund') return 'refund';
  if (REPLY_STATUSES.includes(status)) return 'reply';
  return 'finalising';
}
