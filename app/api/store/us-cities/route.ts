import { NextRequest, NextResponse } from 'next/server';
import { getUsCities, type StoreResult } from '@/lib/flagmagStore';
import { checkRateLimit, getClientIp } from '@/lib/rateLimit';
import { toBuyerFailure } from '@/lib/store/buyerErrors';

const RATE_LIMIT = { max: 60, windowMs: 60_000 };
const STATE_RE = /^[A-Z]{2}$/;
const GENERIC_ERROR = 'Something went wrong';

function storeFailure(r: Extract<StoreResult<unknown>, { ok: false }>): NextResponse {
  const buyer = toBuyerFailure(r);
  if (buyer.code !== r.code) console.error('[store] FlagMag call failed', r.status, r.code);
  return NextResponse.json(
    { success: false, error: buyer.error, code: buyer.code, ...buyer.extra },
    { status: buyer.status },
  );
}

export async function GET(request: NextRequest) {
  try {
    const limit = checkRateLimit(`us-cities:${getClientIp(request)}`, RATE_LIMIT);
    if (!limit.allowed) {
      return NextResponse.json(
        { success: false, error: 'Too many requests. Try again shortly.', code: 'rate_limited' },
        { status: 429, headers: { 'Retry-After': String(limit.retryAfterSeconds) } },
      );
    }

    const state = request.nextUrl.searchParams.get('state') ?? '';
    if (!STATE_RE.test(state)) {
      return NextResponse.json({ success: false, error: 'Invalid state code', code: 'invalid_input' }, { status: 400 });
    }

    const r = await getUsCities(state);
    if (!r.ok) return storeFailure(r);
    return NextResponse.json({ success: true, data: r.data });
  } catch (err) {
    console.error('[store/us-cities]', err);
    return NextResponse.json({ success: false, error: GENERIC_ERROR, code: 'server_error' }, { status: 500 });
  }
}
