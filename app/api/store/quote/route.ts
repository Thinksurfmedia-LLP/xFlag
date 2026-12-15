import { NextRequest, NextResponse } from 'next/server';
import { getQuote, type StoreResult } from '@/lib/flagmagStore';
import { isJsonRequest } from '@/lib/customerAuth';
import { normalizeQuoteBody } from '@/lib/store/checkoutRules';
import { checkRateLimit, getClientIp } from '@/lib/rateLimit';
import { toBuyerFailure } from '@/lib/store/buyerErrors';

const PER_IP_LIMIT = { max: 60, windowMs: 60_000 };
const GLOBAL_LIMIT = { max: 1200, windowMs: 60_000 };
const GENERIC_ERROR = 'Something went wrong';

function storeFailure(r: Extract<StoreResult<unknown>, { ok: false }>): NextResponse {
  const buyer = toBuyerFailure(r);
  if (buyer.code !== r.code) console.error('[store] FlagMag call failed', r.status, r.code);
  return NextResponse.json(
    { success: false, error: buyer.error, code: buyer.code, ...buyer.extra },
    { status: buyer.status },
  );
}

export async function POST(request: NextRequest) {
  try {
    const ipLimit = checkRateLimit(`quote:${getClientIp(request)}`, PER_IP_LIMIT);
    const allLimit = ipLimit.allowed ? checkRateLimit('quote:all', GLOBAL_LIMIT) : ipLimit;
    if (!allLimit.allowed) {
      return NextResponse.json(
        { success: false, error: 'Too many requests. Try again shortly.', code: 'rate_limited' },
        { status: 429, headers: { 'Retry-After': String(allLimit.retryAfterSeconds) } },
      );
    }

    if (!isJsonRequest(request)) {
      return NextResponse.json(
        { success: false, error: 'Content-Type must be application/json', code: 'unsupported_media_type' },
        { status: 415 },
      );
    }

    let body: unknown;
    try {
      body = await request.json();
    } catch {
      return NextResponse.json({ success: false, error: 'Invalid JSON body', code: 'invalid_input' }, { status: 400 });
    }

    const normalized = normalizeQuoteBody(body);
    if (!normalized.ok) {
      return NextResponse.json({ success: false, error: normalized.error, code: 'invalid_input' }, { status: 400 });
    }

    const r = await getQuote(normalized.value);
    if (!r.ok) return storeFailure(r);
    return NextResponse.json({ success: true, data: r.data });
  } catch (err) {
    console.error('[store/quote]', err);
    return NextResponse.json({ success: false, error: GENERIC_ERROR, code: 'server_error' }, { status: 500 });
  }
}
