import { NextRequest, NextResponse } from 'next/server';
import { getSettlement, type StoreResult } from '@/lib/flagmagStore';
import { isAdmin, jsonError } from '@/lib/news/newsAdmin';
import { isJsonRequest } from '@/lib/customerAuth';
import {
  listPaymentsNeedingAttention,
  markRefunded,
  paymentStatusesByOrderId,
  refundedOrderIds,
  retryPendingConfirmations,
} from '@/lib/store/storePayments';
import type { LedgerRow } from '@/lib/store/types';

const GENERIC_ERROR = 'Something went wrong';
const NOTE_MAX = 500;
const ID_MAX = 64;

/** Upper bound on FlagMag pages read for refunds (50 rows per page). */
const REFUND_PAGE_CAP = 20;
const REFUNDS_CAP_NOTICE =
  `Showing the first ${REFUND_PAGE_CAP * 50} cancelled orders. Older refunds may be missing from this list.`;

type RefundsResult = { refunds: LedgerRow[]; refundsError?: string; refundsNotice?: string };
type RefundFailure = Extract<StoreResult<unknown>, { ok: false }>;
type RefundPages = { rows: LedgerRow[]; truncated: boolean } | { failure: RefundFailure };

function pageCountOf(extra: Record<string, unknown>): number {
  const meta = extra.meta as { pageCount?: unknown } | undefined;
  const count = Number(meta?.pageCount);
  return Number.isInteger(count) && count > 0 ? count : 1;
}

/** Reads FlagMag's refunds list page by page, up to REFUND_PAGE_CAP pages. */
async function fetchRefundPages(): Promise<RefundPages> {
  let rows: LedgerRow[] = [];
  let page = 1;
  let pageCount = 1;
  do {
    const r = await getSettlement(new URLSearchParams({ status: 'refunds', page: String(page) }));
    if (!r.ok) return { failure: r };
    rows = [...rows, ...r.data];
    pageCount = pageCountOf(r.extra);
    page += 1;
  } while (page <= Math.min(pageCount, REFUND_PAGE_CAP));
  return { rows, truncated: pageCount > REFUND_PAGE_CAP };
}

/**
 * FlagMag cancelled storefront orders with a capture, minus those already refunded locally.
 * Filtering happens after every page is collected so already-refunded rows cannot hide older ones.
 */
async function loadRefunds(): Promise<RefundsResult> {
  const fetched = await fetchRefundPages();
  if ('failure' in fetched) {
    console.error('[admin/store/payments] refunds list failed', fetched.failure.code);
    return { refunds: [], refundsError: fetched.failure.error };
  }
  const refunded = new Set(await refundedOrderIds(fetched.rows.map((row) => row.orderId)));
  const refunds = fetched.rows.filter((row) => !refunded.has(row.orderId));
  return fetched.truncated ? { refunds, refundsNotice: REFUNDS_CAP_NOTICE } : { refunds };
}

function readText(source: Record<string, unknown>, key: string, max: number): string | null {
  const value = source[key];
  if (value === undefined || value === null) return '';
  if (typeof value !== 'string' || value.length > max) return null;
  return value.trim();
}

async function handleRefund(body: Record<string, unknown>): Promise<NextResponse> {
  const paymentId = readText(body, 'paymentId', ID_MAX);
  const flagmagOrderId = readText(body, 'flagmagOrderId', ID_MAX);
  const note = readText(body, 'note', NOTE_MAX);
  if (paymentId === null || flagmagOrderId === null || note === null) {
    return jsonError('Invalid refund details', 400);
  }
  if (!paymentId && !flagmagOrderId) return jsonError('Provide paymentId or flagmagOrderId', 400);

  const done = await markRefunded({ paymentId, flagmagOrderId, note });
  if (!done) return jsonError('No refundable payment matched', 404);
  return NextResponse.json({ success: true, data: { refunded: true } });
}

async function handleAction(body: Record<string, unknown>): Promise<NextResponse> {
  if (body.action === 'retry') {
    const retried = await retryPendingConfirmations({ limit: 20, manual: true });
    return NextResponse.json({ success: true, data: { retried } });
  }
  if (body.action === 'mark_refunded') return handleRefund(body);
  return jsonError('Unknown action', 400);
}

export async function GET(request: NextRequest) {
  if (!(await isAdmin(request))) return jsonError('Unauthorized', 401);
  try {
    const attention = await listPaymentsNeedingAttention();
    const { refunds, refundsError, refundsNotice } = await loadRefunds();
    const refundPaymentStatuses = await paymentStatusesByOrderId(refunds.map((row) => row.orderId));
    return NextResponse.json({
      success: true,
      data: {
        attention,
        refunds,
        refundPaymentStatuses,
        ...(refundsError ? { refundsError } : {}),
        ...(refundsNotice ? { refundsNotice } : {}),
      },
    });
  } catch (err) {
    console.error('[admin/store/payments GET]', err);
    return jsonError(GENERIC_ERROR, 500);
  }
}

export async function POST(request: NextRequest) {
  if (!(await isAdmin(request))) return jsonError('Unauthorized', 401);
  try {
    if (!isJsonRequest(request)) return jsonError('Content-Type must be application/json', 415);

    let body: unknown;
    try {
      body = await request.json();
    } catch {
      return jsonError('Invalid JSON body', 400);
    }
    if (typeof body !== 'object' || body === null || Array.isArray(body)) {
      return jsonError('Expected a JSON object', 400);
    }
    return await handleAction(body as Record<string, unknown>);
  } catch (err) {
    console.error('[admin/store/payments POST]', err);
    return jsonError(GENERIC_ERROR, 500);
  }
}
