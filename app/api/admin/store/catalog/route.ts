import { NextRequest, NextResponse } from 'next/server';
import { getCurationCatalog, type StoreResult } from '@/lib/flagmagStore';
import { isAdmin, jsonError } from '@/lib/news/newsAdmin';

const NOT_CONFIGURED_MESSAGE = 'Set FLAGMAG_STOREFRONT_KEY and FLAGMAG_STOREFRONT_URL to connect the store';
const GENERIC_ERROR = 'Something went wrong';

function storeFailure(r: Extract<StoreResult<unknown>, { ok: false }>): NextResponse {
  if (r.code === 'not_configured') return jsonError(NOT_CONFIGURED_MESSAGE, 503);
  return NextResponse.json(
    { success: false, error: r.error, code: r.code, ...r.extra },
    { status: r.status || 502 },
  );
}

export async function GET(request: NextRequest) {
  if (!(await isAdmin(request))) return jsonError('Unauthorized', 401);
  try {
    const r = await getCurationCatalog(request.nextUrl.searchParams);
    if (!r.ok) return storeFailure(r);
    return NextResponse.json({
      success: true,
      data: r.data,
      meta: r.extra.meta,
      filters: r.extra.filters,
    });
  } catch (err) {
    console.error('[admin/store/catalog]', err);
    return jsonError(GENERIC_ERROR, 500);
  }
}
