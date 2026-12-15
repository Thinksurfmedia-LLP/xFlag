import mongoose, { Schema, Types, type Document, type Model } from 'mongoose';

export const STORE_PAYMENT_STATUSES = [
  'reserving',
  'created',
  'capturing',
  'captured',
  'capture_pending',
  'capture_unknown',
  'needs_cancel',
  'confirmed',
  'confirm_failed',
  'amount_mismatch',
  'needs_refund',
  'refunded',
  'failed',
  'abandoned',
] as const;

export type StorePaymentStatus = (typeof STORE_PAYMENT_STATUSES)[number];

export interface StorePaymentDoc extends Document {
  customerId: Types.ObjectId;
  customerEmail: string;
  customerName: string;
  cartHash: string;
  flagmagOrderId: string;
  flagmagOrderNumber: string;
  amount: number;
  reservationExpiresAt: Date | null;
  // Deliberately no default: a missing id must stay absent, never "", so the
  // partial unique index below only applies to payments that reached PayPal.
  paypalOrderId?: string;
  paypalCaptureId: string;
  captureStatus: string;
  capturedAmount: number;
  payerEmail: string;
  status: StorePaymentStatus;
  confirmAttempts: number;
  lastConfirmError: string;
  lastConfirmCode: string;
  lastConfirmAt: Date | null;
  confirmedAt: Date | null;
  emailSentAt: Date | null;
  adminAlertedAt: Date | null;
  alertsSent: string[];
  captureCurrency: string;
  nextRetryAt: Date | null;
  refundedAt: Date | null;
  refundNote: string;
  createdAt: Date;
  updatedAt: Date;
}

const StorePaymentSchema = new Schema<StorePaymentDoc>(
  {
    customerId: { type: Schema.Types.ObjectId, ref: 'Customer', required: true },
    customerEmail: { type: String, default: '', maxlength: 254 },
    customerName: { type: String, default: '', maxlength: 200 },
    cartHash: { type: String, default: '' },
    flagmagOrderId: { type: String, default: '' },
    flagmagOrderNumber: { type: String, default: '' },
    amount: { type: Number, default: 0 },
    reservationExpiresAt: { type: Date, default: null },
    paypalOrderId: { type: String },
    paypalCaptureId: { type: String, default: '' },
    captureStatus: { type: String, default: '' },
    capturedAmount: { type: Number, default: 0 },
    payerEmail: { type: String, default: '' },
    status: { type: String, enum: STORE_PAYMENT_STATUSES, default: 'reserving' },
    confirmAttempts: { type: Number, default: 0 },
    lastConfirmError: { type: String, default: '' },
    lastConfirmCode: { type: String, default: '' },
    lastConfirmAt: { type: Date, default: null },
    confirmedAt: { type: Date, default: null },
    emailSentAt: { type: Date, default: null },
    adminAlertedAt: { type: Date, default: null },
    alertsSent: { type: [String], default: [] },
    captureCurrency: { type: String, default: '' },
    nextRetryAt: { type: Date, default: null },
    refundedAt: { type: Date, default: null },
    refundNote: { type: String, default: '', maxlength: 500 },
  },
  { timestamps: true }
);

StorePaymentSchema.index(
  { paypalOrderId: 1 },
  { unique: true, partialFilterExpression: { paypalOrderId: { $type: 'string' } } }
);
StorePaymentSchema.index({ customerId: 1, status: 1, createdAt: -1 });
StorePaymentSchema.index({ status: 1, updatedAt: 1 });
// Automatic retry sweep: due rows by nextRetryAt (see retryPendingConfirmations).
StorePaymentSchema.index({ status: 1, nextRetryAt: 1 });
StorePaymentSchema.index({ flagmagOrderId: 1 });

// Prevent re-compilation of model in dev
export const StorePayment: Model<StorePaymentDoc> =
  mongoose.models.StorePayment || mongoose.model<StorePaymentDoc>('StorePayment', StorePaymentSchema);
