export type ListMeta = { total: number; page: number; pageCount: number; pageSize?: number };
export type ApiError = { success: false; error: string; code: string; [extra: string]: unknown };

export type StoreVariant = { _id: string; sku: string; size: string; color: string; colorHex: string; stock: number };
export type StoreCategoryRef = { _id: string; name: string; slug: string };
export type StoreProduct = {
  _id: string; slug: string; name: string; subtitle: string; shortDescription: string;
  description: string; highlight: string; details: string; specsCare: string;
  price: number; compareAtPrice: number | null;
  images: string[]; colorImages: { color: string; image: string }[];
  variants: StoreVariant[]; soldOutPolicy: 'stop' | 'backorder'; newBadge: 'auto' | 'on' | 'off';
  tags: string[]; createdAt: string; ratingAvg: number; ratingCount: number;
  category: StoreCategoryRef | null;
  featured: boolean; sortOrder: number;
};
export type StoreCategory = {
  _id: string; name: string; slug: string; image: string; sortOrder: number;
  activeCount: number; minPrice: number | null; bestDiscountPercent: number | null;
  coverImage: string | null; ratingAvg: number;
};
export type StoreFacets = { colors: { name: string; hex: string }[]; sizes: string[]; maxPrice: number };
export type ShippingMethod = { id: string; name: string; type: 'ship' | 'pickup'; price: number; minDays: number; maxDays: number };
export type StoreSettings = {
  refundPolicy: string; sizeGuideText: string; sizeGuideImage: string;
  shippingMethods: ShippingMethod[];
  giftWrap: { enabled: boolean; price: number };
  couponsEnabled: boolean;
};
export type StoreMeta = { storefront: { name: string; slug: string }; categories: StoreCategory[]; facets: StoreFacets; settings: StoreSettings; selectedCount: number };
export type ProductPage = { product: StoreProduct; related: StoreProduct[] };

export type ReviewSummary = { count: number; avg: number; recommendPct: number; histogram: Record<string, number>; comfortAvg: number | null; fitAvg: number | null };
export type ReviewItem = { _id: string; title: string; body: string; authorName: string; reviewedAt: string; rating: number; verified: boolean;
  recommend?: boolean; comfort?: number; fit?: string; topics?: string[] };
export type ReviewsPage = { summary: ReviewSummary; items: ReviewItem[] };
export type ReviewViewer = { loggedIn: boolean; eligible: boolean; alreadyReviewed: boolean; isAdmin: boolean; displayName: string };

export type CartItem = { productId: string; variantId: string; qty: number };
export type QuoteRequest = { items: CartItem[]; couponCode?: string; shippingMethodId?: string; taxState?: string; giftWrap?: boolean };
export type QuoteLine = { productId: string; variantId: string; name: string; slug: string; image: string; subtitle: string;
  size: string; color: string; sku: string; unitPrice: number; qty: number; backorderQty: number; error: string };
export type Quote = {
  lines: QuoteLine[]; hasErrors: boolean;
  coupon: { code: string; ok: boolean; message: string; type: 'percent' | 'fixed' | null; value: number | null } | null;
  shippingMethod: { _id: string; name: string; type: 'ship' | 'pickup'; price: number; minDays: number; maxDays: number } | null;
  totals: { subtotal: number; discount: number; giftWrap: number; shipping: number; taxBase: number; tax: number; total: number };
  taxRatePercent: number; methodError?: string;
};

export type Contact = { name: string; phone: string; email: string };
export type Address = { fullAddress: string; houseNo: string; street: string; city: string; state: string; zip: string };
export type Pickup = { state: string; city: string };
export type CheckoutInput = { items: CartItem[]; contact: Contact; shippingMethodId: string; giftWrap: boolean; address?: Address; pickup?: Pickup; couponCode?: string };
export type ReserveRequest = CheckoutInput & { idempotencyKey: string; customer: { id: string; email: string; name: string } };

export type OrderItemView = { productId: string; variantId: string; name: string; slug: string; image: string; sku: string;
  size: string; color: string; unitPrice: number; qty: number; backorderedQty: number };
export type OrderTotals = { subtotal: number; discount: number; giftWrap: number; shipping: number; taxRate: number; tax: number; total: number };
export type ReservationView = {
  id: string; number: string; status: string; totals: OrderTotals; items: OrderItemView[];
  reservation: { expiresAt: string | null; active: boolean; releaseReason: string };
};
export type ReserveResult = { order: ReservationView; reused: boolean };
export type PrepareCaptureResult = { order: ReservationView; action: 'extended' | 'retaken' | 'already_captured' };
export type ReleaseReason = 'buyer_cancelled' | 'payment_failed' | 'superseded';
export type ConfirmRequest = { paypalOrderId: string; captureId: string; capturedAmount: number; currency: string;
  captureStatus: 'COMPLETED' | 'PENDING'; payerEmail?: string };
export type CustomerOrderSummary = { id: string; number: string; createdAt: string; paidAt: string | null;
  status: string; statusLabel: string; itemCount: number; total: number };
export type CustomerOrderDetail = CustomerOrderSummary & {
  needsReview: boolean;
  items: OrderItemView[];
  fulfillment: { type: 'ship' | 'pickup'; methodName: string; price: number;
    address: (Address & { country: string }) | null; pickup: Pickup | null;
    tracking: { carrier: string; number: string; url: string } | null };
  contact: Contact;
  giftWrap: { selected: boolean; price: number };
  totals: OrderTotals;
  payment: { paypalOrderId: string; captureId: string; capturedAmount: number };
};
export type ConfirmResult = { order: CustomerOrderDetail; alreadyConfirmed: boolean };

export type CurationProduct = { _id: string; name: string; slug: string; image: string; price: number; compareAtPrice: number | null;
  status: string; totalStock: number; organization: { _id: string; name: string; slug: string } | null;
  category: StoreCategoryRef | null; selected: boolean; featured: boolean; sortOrder: number | null };
export type CurationFilters = { organizations: { _id: string; name: string; slug: string; count: number }[];
  unassignedCount: number; categories: StoreCategoryRef[] };
export type SelectionItem = { productId: string; sortOrder: number; featured: boolean; addedAt: string;
  product: { name: string; slug: string; image: string; price: number; status: string } | null; sellable: boolean };
export type SelectionData = { version: number; max: number; items: SelectionItem[] };
export type SelectionSaveRequest = { version: number; items: { productId: string; sortOrder: number; featured: boolean }[] };

export type SettlementStatus = 'none' | 'unsettled' | 'settled' | 'void';
export type LedgerRow = { orderId: string; number: string; paidAt: string | null; orderStatus: string; total: number;
  amountOwed: number; commissionPercent: number; settlementStatus: SettlementStatus; settledAt: string | null;
  reference: string; batchId: string | null; customerEmail: string; customerName: string; captureId: string;
  cancelledAfterSettlement: boolean };
export type LedgerTotals = { unsettled: { count: number; amount: number }; settled: { count: number; amount: number };
  void: { count: number; amount: number }; cancelledAfterSettlement: number; refunds: number };

export type CustomerSession = { id: string; email: string; name: string; phone: string };
