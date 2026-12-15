import { NextRequest, NextResponse } from 'next/server';
import { getSelection, saveSelection, type StoreResult } from '@/lib/flagmagStore';
import { isAdmin, jsonError } from '@/lib/news/newsAdmin';
import { isJsonRequest } from '@/lib/customerAuth';
import type { SelectionSaveRequest } from '@/lib/store/types';

const NOT_CONFIGURED_MESSAGE = 'Set FLAGMAG_STOREFRONT_KEY and FLAGMAG_STOREFRONT_URL to connect the store';
const GENERIC_ERROR = 'Something went wrong';

function storeFailure(r: Extract<StoreResult<unknown>, { ok: false }>): NextResponse {
  if (r.code === 'not_configured') return jsonError(NOT_CONFIGURED_MESSAGE, 503);
  return NextResponse.json(
    { success: false, error: r.error, code: r.code, ...r.extra },
    { status: r.status || 502 },
  );
}

function isSaveBody(body: unknown): body is Record<string, unknown> & { items: unknown[] } {
  return (
    typeof body === 'object' &&
    body !== null &&
    !Array.isArray(body) &&
    Array.isArray((body as { items?: unknown }).items)
  );
}

export async function GET(request: NextRequest) {
  if (!(await isAdmin(request))) return jsonError('Unauthorized', 401);
  try {
    const r = await getSelection();
    if (!r.ok) return storeFailure(r);
    return NextResponse.json({ success: true, data: r.data });
  } catch (err) {
    console.error('[admin/store/selection GET]', err);
    return jsonError(GENERIC_ERROR, 500);
  }
}

export async function PUT(request: NextRequest) {
  if (!(await isAdmin(request))) return jsonError('Unauthorized', 401);
  try {
    if (!isJsonRequest(request)) {
      return jsonError('Content-Type must be application/json', 415);
    }

    let body: unknown;
    try {
      body = await request.json();
    } catch {
      return jsonError('Invalid JSON body', 400);
    }
    if (!isSaveBody(body)) return jsonError('Expected an items array', 400);

    const r = await saveSelection(body as unknown as SelectionSaveRequest);
    if (!r.ok) return storeFailure(r);
    return NextResponse.json({ success: true, data: r.data });
  } catch (err) {
    console.error('[admin/store/selection PUT]', err);
    return jsonError(GENERIC_ERROR, 500);
  }
}
