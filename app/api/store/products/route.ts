import { NextRequest, NextResponse } from 'next/server';
import { getStoreProductsBySlugs, type StoreResult } from '@/lib/flagmagStore';
import { checkRateLimit, getClientIp } from '@/lib/rateLimit';
import { toBuyerFailure } from '@/lib/store/buyerErrors';

const RATE_LIMIT = { max: 60, windowMs: 60_000 };
const MAX_SLUGS = 50;
const SLUG_RE = /^[a-z0-9-]{1,90}$/;
const GENERIC_ERROR = 'Something went wrong';

function storeFailure(r: Extract<StoreResult<unknown>, { ok: false }>): NextResponse {
  const buyer = toBuyerFailure(r);
  if (buyer.code !== r.code) console.error('[store] FlagMag call failed', r.status, r.code);
  return NextResponse.json(
    { success: false, error: buyer.error, code: buyer.code, ...buyer.extra },
    { status: buyer.status },
  );
}

function invalidInput(error: string): NextResponse {
  return NextResponse.json({ success: false, error, code: 'invalid_input' }, { status: 400 });
}

/**
 * Parses `?slugs=a,b` into a list of well-formed slugs. Malformed entries are
 * dropped rather than failing the whole request, so one bad slug cannot blank
 * an entire wishlist chunk. Returns an error message only when nothing valid remains.
 */
function parseSlugs(raw: string | null): string[] | string {
  const slugs = (raw ?? '')
    .split(',')
    .map((slug) => slug.trim())
    .filter((slug) => slug.length > 0);
  if (slugs.length === 0) return 'Provide one or more product slugs';
  if (slugs.length > MAX_SLUGS) return `Request at most ${MAX_SLUGS} slugs`;
  const valid = slugs.filter((slug) => SLUG_RE.test(slug));
  if (valid.length === 0) return 'Invalid product slug';
  return valid;
}

export async function GET(request: NextRequest) {
  try {
    const limit = checkRateLimit(`products:${getClientIp(request)}`, RATE_LIMIT);
    if (!limit.allowed) {
      return NextResponse.json(
        { success: false, error: 'Too many requests. Try again shortly.', code: 'rate_limited' },
        { status: 429, headers: { 'Retry-After': String(limit.retryAfterSeconds) } },
      );
    }

    const slugs = parseSlugs(request.nextUrl.searchParams.get('slugs'));
    if (typeof slugs === 'string') return invalidInput(slugs);

    const r = await getStoreProductsBySlugs(slugs);
    if (!r.ok) return storeFailure(r);
    return NextResponse.json({ success: true, data: r.data });
  } catch (err) {
    console.error('[store/products]', err);
    return NextResponse.json({ success: false, error: GENERIC_ERROR, code: 'server_error' }, { status: 500 });
  }
}
