import { NextRequest, NextResponse } from 'next/server';
import { isJsonRequest, requireCustomer } from '@/lib/customerAuth';
import { checkRateLimit } from '@/lib/rateLimit';
import { cancelCheckout } from '@/lib/store/storePayments';

const RATE_LIMIT = { max: 20, windowMs: 60_000 };
const HEX_ID_RE = /^[a-f0-9]{24}$/i;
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

    const limit = checkRateLimit(`release:${customer.id}`, RATE_LIMIT);
    if (!limit.allowed) {
      return NextResponse.json(
        { success: false, error: 'Too many requests. Try again shortly.', code: 'rate_limited' },
        { status: 429, headers: { 'Retry-After': String(limit.retryAfterSeconds) } },
      );
    }

    const data = await cancelCheckout(customer, id);
    return NextResponse.json({ success: true, data });
  } catch (err) {
    console.error('[store/release]', err);
    return jsonFail(GENERIC_ERROR, 'server_error', 500);
  }
}
