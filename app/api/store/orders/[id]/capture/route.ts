import { after, NextRequest, NextResponse } from 'next/server';
import { isJsonRequest, requireCustomer } from '@/lib/customerAuth';
import { checkRateLimit } from '@/lib/rateLimit';
import { captureCheckout, retryPendingConfirmations } from '@/lib/store/storePayments';

const RATE_LIMIT = { max: 20, windowMs: 60_000 };
const HEX_ID_RE = /^[a-f0-9]{24}$/i;
const PAYPAL_ORDER_ID_RE = /^[A-Za-z0-9-]{6,64}$/;
const GENERIC_ERROR = 'Something went wrong';

type RouteContext = { params: Promise<{ id: string }> };

function jsonFail(error: string, code: string, status: number): NextResponse {
  return NextResponse.json({ success: false, error, code }, { status });
}

export async function POST(request: NextRequest, { params }: RouteContext) {
  try {
    if (!isJsonRequest(request)) {
      return jsonFail('Content-Type must be application/json', 'unsupported_media_type', 415);
    }

    const customer = await requireCustomer(request);
    if (!customer) return jsonFail('Please log in to check out', 'unauthorized', 401);

    const { id } = await params;
    if (!HEX_ID_RE.test(id)) return jsonFail('Order not found', 'not_found', 404);

    let body: unknown;
    try {
      body = await request.json();
    } catch {
      return jsonFail('Invalid JSON body', 'invalid_input', 400);
    }
    const paypalOrderId = (body as { paypalOrderId?: unknown } | null)?.paypalOrderId;
    if (typeof paypalOrderId !== 'string' || !PAYPAL_ORDER_ID_RE.test(paypalOrderId)) {
      return jsonFail('Invalid PayPal order id', 'invalid_input', 400);
    }

    const limit = checkRateLimit(`capture:${customer.id}`, RATE_LIMIT);
    if (!limit.allowed) {
      return NextResponse.json(
        { success: false, error: 'Too many requests. Try again shortly.', code: 'rate_limited' },
        { status: 429, headers: { 'Retry-After': String(limit.retryAfterSeconds) } },
      );
    }

    const r = await captureCheckout(customer, id, paypalOrderId);
    after(() => retryPendingConfirmations({ limit: 3 }));
    return NextResponse.json(r.body, { status: r.status });
  } catch (err) {
    console.error('[store/capture]', err);
    return jsonFail(GENERIC_ERROR, 'server_error', 500);
  }
}
