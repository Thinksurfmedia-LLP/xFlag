import 'server-only';

import type {
  ConfirmRequest,
  ConfirmResult,
  CurationProduct,
  CustomerOrderDetail,
  CustomerOrderSummary,
  LedgerRow,
  PrepareCaptureResult,
  ProductPage,
  Quote,
  QuoteRequest,
  ReleaseReason,
  ReserveRequest,
  ReserveResult,
  ReviewsPage,
  SelectionData,
  SelectionSaveRequest,
  StoreMeta,
  StoreProduct,
} from '@/lib/store/types';

export type StoreResult<T> =
  | { ok: true; data: T; extra: Record<string, unknown> }
  | { ok: false; status: number; error: string; code: string; extra: Record<string, unknown> };

type HttpMethod = 'GET' | 'POST' | 'PUT';

type RequestOptions = {
  method?: HttpMethod;
  body?: unknown;
  revalidate?: number;
  timeoutMs?: number;
};

const API_PREFIX = '/api/storefront/v1';
const DEFAULT_TIMEOUT_MS = 15000;
const WRITE_TIMEOUT_MS = 20000;
const META_REVALIDATE_SECONDS = 60;
const PRODUCT_REVALIDATE_SECONDS = 30;
const CITIES_REVALIDATE_SECONDS = 86400;
const IMAGE_KEYS = new Set(['image', 'coverImage', 'sizeGuideImage']);
const BUILD_PHASE = 'phase-production-build';

let buildWarningLogged = false;

/** Origin of the FlagMag storefront API, or null when unset or not an allowed origin. */
export function storefrontBase(): string | null {
  const raw = process.env.FLAGMAG_STOREFRONT_URL || process.env.NEXT_PUBLIC_FLAGMAG_API_URL || '';
  if (!raw) return null;

  let url: URL;
  try {
    url = new URL(raw);
  } catch {
    return null;
  }

  const isLocalhost = url.hostname === 'localhost' || url.hostname === '127.0.0.1';
  if (url.protocol === 'https:' || (url.protocol === 'http:' && isLocalhost)) {
    return url.origin;
  }
  return null;
}

export function storefrontConfigured(): boolean {
  return Boolean(process.env.FLAGMAG_STOREFRONT_KEY) && storefrontBase() !== null;
}

function absolutizeString(base: string, value: string): string {
  if (!value.startsWith('/') || value.startsWith('//')) return value;
  return base + value;
}

function absolutizeWith(base: string, value: unknown): unknown {
  if (Array.isArray(value)) {
    return value.map((item) => absolutizeWith(base, item));
  }
  if (value === null || typeof value !== 'object') {
    return value;
  }

  const out: Record<string, unknown> = {};
  for (const [key, child] of Object.entries(value)) {
    if (IMAGE_KEYS.has(key) && typeof child === 'string') {
      out[key] = absolutizeString(base, child);
    } else if (key === 'images' && Array.isArray(child)) {
      out[key] = child.map((item) =>
        typeof item === 'string' ? absolutizeString(base, item) : absolutizeWith(base, item),
      );
    } else {
      out[key] = absolutizeWith(base, child);
    }
  }
  return out;
}

/**
 * Makes FlagMag-relative image paths absolute using the storefront origin.
 * Recursive and non-mutating: returns new objects and arrays.
 */
export function absolutizeImages(value: unknown): unknown {
  const base = storefrontBase();
  if (!base) return value;
  return absolutizeWith(base, value);
}

function isRecord(value: unknown): value is Record<string, unknown> {
  return value !== null && typeof value === 'object' && !Array.isArray(value);
}

function notConfigured<T>(): StoreResult<T> {
  return {
    ok: false,
    status: 503,
    error: 'Store is not configured',
    code: 'not_configured',
    extra: {},
  };
}

function badResponse<T>(status: number): StoreResult<T> {
  return {
    ok: false,
    status: status || 502,
    error: 'The store returned an unexpected response',
    code: 'bad_response',
    extra: {},
  };
}

function networkError<T>(): StoreResult<T> {
  return {
    ok: false,
    status: 0,
    error: 'The store is temporarily unavailable',
    code: 'network_error',
    extra: {},
  };
}

function logRequestFailure(method: HttpMethod, path: string, err: unknown): void {
  const message = err instanceof Error ? err.message : String(err);
  if (process.env.NEXT_PHASE === BUILD_PHASE) {
    if (buildWarningLogged) return;
    buildWarningLogged = true;
    console.warn('[flagmagStore] storefront unreachable during build; further failures suppressed', method, path, message);
    return;
  }
  console.error('[flagmagStore]', method, path, message);
}

function parseEnvelope<T>(text: string, status: number): StoreResult<T> {
  let json: unknown;
  try {
    json = JSON.parse(text);
  } catch {
    return badResponse(status);
  }
  if (!isRecord(json)) {
    return badResponse(status);
  }

  const { success, data, error, code, ...rest } = json;
  const extra = absolutizeImages(rest) as Record<string, unknown>;

  if (success === true) {
    return { ok: true, data: absolutizeImages(data) as T, extra };
  }
  return {
    ok: false,
    status,
    error: typeof error === 'string' ? error : 'FlagMag error',
    code: typeof code === 'string' ? code : 'error',
    extra,
  };
}

async function request<T>(path: string, options: RequestOptions = {}): Promise<StoreResult<T>> {
  const base = storefrontBase();
  const key = process.env.FLAGMAG_STOREFRONT_KEY;
  if (!base || !key) {
    return notConfigured<T>();
  }

  const { method = 'GET', body, revalidate, timeoutMs = DEFAULT_TIMEOUT_MS } = options;
  const hasBody = body !== undefined;
  const headers: Record<string, string> = {
    'x-storefront-key': key,
    accept: 'application/json',
  };
  if (hasBody) {
    headers['content-type'] = 'application/json';
  }

  let status: number;
  let text: string;
  try {
    const res = await fetch(`${base}${API_PREFIX}${path}`, {
      method,
      headers,
      body: hasBody ? JSON.stringify(body) : undefined,
      redirect: 'error',
      signal: AbortSignal.timeout(timeoutMs),
      ...(revalidate ? { next: { revalidate } } : { cache: 'no-store' as const }),
    });
    status = res.status;
    text = await res.text();
  } catch (err) {
    logRequestFailure(method, path, err);
    return networkError<T>();
  }

  return parseEnvelope<T>(text, status);
}

function withQuery(path: string, params: URLSearchParams): string {
  const qs = params.toString();
  return qs ? `${path}?${qs}` : path;
}

function seg(value: string): string {
  return encodeURIComponent(value);
}

export function getStoreMeta(): Promise<StoreResult<StoreMeta>> {
  return request<StoreMeta>('/meta', { revalidate: META_REVALIDATE_SECONDS });
}

export function listStoreProducts(params: URLSearchParams): Promise<StoreResult<StoreProduct[]>> {
  return request<StoreProduct[]>(withQuery('/products', params), {
    revalidate: PRODUCT_REVALIDATE_SECONDS,
  });
}

export function getStoreProductsBySlugs(slugs: string[]): Promise<StoreResult<StoreProduct[]>> {
  const params = new URLSearchParams({ slugs: slugs.join(',') });
  return request<StoreProduct[]>(withQuery('/products', params));
}

export function getStoreProduct(slug: string): Promise<StoreResult<ProductPage>> {
  return request<ProductPage>(`/products/${seg(slug)}`, { revalidate: PRODUCT_REVALIDATE_SECONDS });
}

export function getStoreReviews(
  slug: string,
  params: URLSearchParams,
): Promise<StoreResult<ReviewsPage>> {
  return request<ReviewsPage>(withQuery(`/products/${seg(slug)}/reviews`, params), {
    revalidate: PRODUCT_REVALIDATE_SECONDS,
  });
}

export function getUsCities(state: string): Promise<StoreResult<{ state: string; cities: string[] }>> {
  const params = new URLSearchParams({ state });
  return request<{ state: string; cities: string[] }>(withQuery('/us-cities', params), {
    revalidate: CITIES_REVALIDATE_SECONDS,
  });
}

export function getQuote(body: QuoteRequest): Promise<StoreResult<Quote>> {
  return request<Quote>('/quote', { method: 'POST', body });
}

export function reserveOrder(body: ReserveRequest): Promise<StoreResult<ReserveResult>> {
  return request<ReserveResult>('/orders/reserve', {
    method: 'POST',
    body,
    timeoutMs: WRITE_TIMEOUT_MS,
  });
}

export function prepareCapture(orderId: string): Promise<StoreResult<PrepareCaptureResult>> {
  return request<PrepareCaptureResult>(`/orders/${seg(orderId)}/prepare-capture`, {
    method: 'POST',
    body: {},
    timeoutMs: WRITE_TIMEOUT_MS,
  });
}

export function confirmOrder(orderId: string, body: ConfirmRequest): Promise<StoreResult<ConfirmResult>> {
  return request<ConfirmResult>(`/orders/${seg(orderId)}/confirm`, {
    method: 'POST',
    body,
    timeoutMs: WRITE_TIMEOUT_MS,
  });
}

export function releaseOrder(
  orderId: string,
  reason: ReleaseReason,
): Promise<StoreResult<{ released: boolean; status: string }>> {
  return request<{ released: boolean; status: string }>(`/orders/${seg(orderId)}/release`, {
    method: 'POST',
    body: { reason },
  });
}

export function listCustomerOrders(customerId: string): Promise<StoreResult<CustomerOrderSummary[]>> {
  return request<CustomerOrderSummary[]>(`/customers/${seg(customerId)}/orders`);
}

export function getCustomerOrder(
  customerId: string,
  orderId: string,
): Promise<StoreResult<CustomerOrderDetail>> {
  return request<CustomerOrderDetail>(`/customers/${seg(customerId)}/orders/${seg(orderId)}`);
}

export function getCurationCatalog(params: URLSearchParams): Promise<StoreResult<CurationProduct[]>> {
  return request<CurationProduct[]>(withQuery('/catalog', params));
}

export function getSelection(): Promise<StoreResult<SelectionData>> {
  return request<SelectionData>('/selection');
}

export function saveSelection(body: SelectionSaveRequest): Promise<StoreResult<SelectionData>> {
  return request<SelectionData>('/selection', { method: 'PUT', body });
}

export function getSettlement(params: URLSearchParams): Promise<StoreResult<LedgerRow[]>> {
  return request<LedgerRow[]>(withQuery('/settlement', params));
}
