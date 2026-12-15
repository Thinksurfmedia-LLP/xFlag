import mongoose, { Document, Model } from 'mongoose';

export interface CustomerDoc extends Document {
  email: string;
  passwordHash: string;
  name: string;
  phone: string;
  lastLoginAt: Date | null;
}

const CustomerSchema = new mongoose.Schema<CustomerDoc>(
  {
    email: { type: String, required: true, unique: true, lowercase: true, trim: true, maxlength: 254 },
    passwordHash: { type: String, required: true },
    name: { type: String, required: true, trim: true, maxlength: 100 },
    phone: { type: String, default: '', maxlength: 30 },
    lastLoginAt: { type: Date, default: null },
  },
  { timestamps: true }
);

// Prevent re-compilation of model in dev
export const Customer: Model<CustomerDoc> =
  mongoose.models.Customer || mongoose.model<CustomerDoc>('Customer', CustomerSchema);
