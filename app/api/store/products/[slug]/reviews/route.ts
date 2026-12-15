import { NextRequest, NextResponse } from 'next/server';
import { getStoreReviews, type StoreResult } from '@/lib/flagmagStore';
import { requireCustomer } from '@/lib/customerAuth';
import { checkRateLimit, getClientIp } from '@/lib/rateLimit';
import { toBuyerFailure } from '@/lib/store/buyerErrors';

const RATE_LIMIT = { max: 120, windowMs: 60_000 };
const SLUG_RE = /^[a-z0-9-]{1,90}$/;
const REVIEW_PARAMS = ['star', 'topic', 'sort', 'page'] as const;
const GENERIC_ERROR = 'Something went wrong';

type RouteContext = { params: Promise<{ slug: string }> };

function storeFailure(r: Extract<StoreResult<unknown>, { ok: false }>): NextResponse {
  const buyer = toBuyerFailure(r);
  if (buyer.code !== r.code) console.error('[store] FlagMag call failed', r.status, r.code);
  return NextResponse.json(
    { success: false, error: buyer.error, code: buyer.code, ...buyer.extra },
    { status: buyer.status },
  );
}

export async function GET(request: NextRequest, { params }: RouteContext) {
  try {
    const limit = checkRateLimit(`reviews:${getClientIp(request)}`, RATE_LIMIT);
    if (!limit.allowed) {
      return NextResponse.json(
        { success: false, error: 'Too many requests. Try again shortly.', code: 'rate_limited' },
        { status: 429, headers: { 'Retry-After': String(limit.retryAfterSeconds) } },
      );
    }

    const { slug } = await params;
    if (!SLUG_RE.test(slug)) {
      return NextResponse.json({ success: false, error: 'Product not found', code: 'not_found' }, { status: 404 });
    }

    const forwarded = new URLSearchParams();
    for (const key of REVIEW_PARAMS) {
      const value = request.nextUrl.searchParams.get(key);
      if (value !== null) forwarded.set(key, value);
    }

    const customer = await requireCustomer(request);
    const r = await getStoreReviews(slug, forwarded);
    if (!r.ok) return storeFailure(r);

    return NextResponse.json({
      success: true,
      data: {
        ...r.data,
        viewer: {
          loggedIn: Boolean(customer),
          eligible: false,
          alreadyReviewed: false,
          isAdmin: false,
          displayName: customer?.name || '',
        },
      },
      meta: r.extra.meta,
    });
  } catch (err) {
    console.error('[store/reviews]', err);
    return NextResponse.json({ success: false, error: GENERIC_ERROR, code: 'server_error' }, { status: 500 });
  }
}
