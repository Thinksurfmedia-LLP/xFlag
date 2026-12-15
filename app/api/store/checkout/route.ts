import { after, NextRequest, NextResponse } from 'next/server';
import { isJsonRequest, requireCustomer } from '@/lib/customerAuth';
import { checkRateLimit } from '@/lib/rateLimit';
import { retryPendingConfirmations, startCheckout } from '@/lib/store/storePayments';

const RATE_LIMIT = { max: 10, windowMs: 10 * 60_000 };
const GENERIC_ERROR = 'Something went wrong';

export async function POST(request: NextRequest) {
  try {
    if (!isJsonRequest(request)) {
      return NextResponse.json(
        { success: false, error: 'Content-Type must be application/json', code: 'unsupported_media_type' },
        { status: 415 },
      );
    }

    const customer = await requireCustomer(request);
    if (!customer) {
      return NextResponse.json(
        { success: false, error: 'Please log in to check out', code: 'unauthorized' },
        { status: 401 },
      );
    }

    const limit = checkRateLimit(`checkout:${customer.id}`, RATE_LIMIT);
    if (!limit.allowed) {
      return NextResponse.json(
        { success: false, error: 'Too many checkout attempts. Try again shortly.', code: 'rate_limited' },
        { status: 429, headers: { 'Retry-After': String(limit.retryAfterSeconds) } },
      );
    }

    let body: unknown;
    try {
      body = await request.json();
    } catch {
      body = undefined;
    }

    const r = await startCheckout(customer, body);
    after(() => retryPendingConfirmations({ limit: 3 }));
    return NextResponse.json(r.body, { status: r.status });
  } catch (err) {
    console.error('[store/checkout]', err);
    return NextResponse.json({ success: false, error: GENERIC_ERROR, code: 'server_error' }, { status: 500 });
  }
}
