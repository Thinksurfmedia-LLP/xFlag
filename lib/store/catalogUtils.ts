// Pure storefront helpers ported 1:1 from FlagMag's src/lib/store/*.js: pricing, badges,
// star math, category stats, catalog query parsing, filter sync, price input, product
// selection, stock policy, review math, shipping dates and integer-cent money.
// No runtime imports: this module is unit-tested under `node --experimental-strip-types`.

// ---------------------------------------------------------------------------
// Shared constants
// ---------------------------------------------------------------------------

export const LOW_STOCK_THRESHOLD = 5;
export const NEW_BADGE_DAYS = 30;
export const STAR_COUNT = 5;
export const PAGE_SIZE = 12;
/** Per-line quantity cap for products and the cart. Equal to storage.ts CART_MAX_QTY. */
export const MAX_QTY = 99;
export const REVIEW_TOPICS: readonly string[] = [
  'Fit', 'Comfort', 'Satisfaction', 'Color', 'Fabric Weight', 'Material', 'Purchase', 'Quality', 'Wearing',
];

const DAY_MS = 24 * 60 * 60 * 1000;
const MAX_SLUG_LENGTH = 90;
const MAX_SEARCH_LENGTH = 100;
const MAX_PAGE = 500;
const MAX_LIST_ITEMS = 10;
const MAX_VALUE_LENGTH = 40;
const MAX_TAG_LENGTH = 30;
const MAX_IN_FLIGHT = 10;

// ---------------------------------------------------------------------------
// pricing
// ---------------------------------------------------------------------------

export type StockState = 'in_stock' | 'low' | 'out';
export type StockSummary = { state: StockState; total: number };

/** Percent off versus a compare-at price, rounded to a whole number; null unless compareAt > price. */
export function discountPercent(price: number, compareAt: number | null | undefined): number | null {
  if (compareAt === null || compareAt === undefined || compareAt <= price) {
    return null;
  }
  return Math.round(((compareAt - price) / compareAt) * 100);
}

/** USD display: "$45" for whole dollars, "$45.50" otherwise. */
export function formatPrice(amount: number): string {
  return Number.isInteger(amount) ? `$${amount}` : `$${amount.toFixed(2)}`;
}

/** Aggregate variant stock into a single display state. */
export function stockState(variants: readonly { stock: number }[]): StockSummary {
  const total = variants.reduce((sum, variant) => sum + variant.stock, 0);
  if (total === 0) {
    return { state: 'out', total };
  }
  if (total <= LOW_STOCK_THRESHOLD) {
    return { state: 'low', total };
  }
  return { state: 'in_stock', total };
}

// ---------------------------------------------------------------------------
// badges
// ---------------------------------------------------------------------------

const SIZE_LABELS: Readonly<Record<string, string>> = {
  XS: 'Extra Small',
  S: 'Small',
  M: 'Medium',
  L: 'Large',
  XL: 'Extra Large',
  XXL: '2X Large',
  '3XL': '3X Large',
};

export type BadgeProduct = {
  newBadge?: string | null;
  createdAt?: string | Date | null;
};

/**
 * Whether a product shows the NEW badge. `on`/`off` override; `auto` (default) is true
 * when the product is strictly fewer than NEW_BADGE_DAYS days old.
 */
export function isNewProduct(product: BadgeProduct | null | undefined, now: Date = new Date()): boolean {
  const mode = product?.newBadge;
  if (mode === 'on') return true;
  if (mode === 'off') return false;
  const created = product?.createdAt ? new Date(product.createdAt).getTime() : Number.NaN;
  if (Number.isNaN(created)) return false;
  return now.getTime() - created < NEW_BADGE_DAYS * DAY_MS;
}

/** Long label for a known size code (case-insensitive); other values pass through unchanged. */
export function sizeLabel(size: string): string {
  const key = size.trim().toUpperCase();
  return Object.hasOwn(SIZE_LABELS, key) ? SIZE_LABELS[key] : size;
}

export type ColorImageProduct = {
  images?: readonly string[] | null;
  colorImages?: readonly { color: string; image: string }[] | null;
};

/** Photo for a colour: its mapped image (case-insensitive), else the first image, else ''. */
export function colorImageFor(
  product: ColorImageProduct | null | undefined,
  color: string | null | undefined,
): string {
  const fallback = product?.images?.[0] ?? '';
  const key = typeof color === 'string' ? color.trim().toLowerCase() : '';
  if (!key) return fallback;
  const hit = (product?.colorImages ?? []).find((entry) => entry.color.trim().toLowerCase() === key);
  return hit?.image || fallback;
}

/** Card / wishlist / product-page sub-heading: the subtitle, else the short description, else ''. */
export function cardSubtitle(
  product: { subtitle?: string | null; shortDescription?: string | null } | null | undefined,
): string {
  return product?.subtitle || product?.shortDescription || '';
}

// ---------------------------------------------------------------------------
// starRating
// ---------------------------------------------------------------------------

export type StarFill = 'full' | 'half' | 'empty';

const FULL_FROM = 0.75;
const HALF_FROM = 0.25;

/** Five star fills for a 0-5 rating. Non-finite input is treated as 0. */
export function starFills(value: number): StarFill[] {
  const clamped = Number.isFinite(value) ? Math.min(STAR_COUNT, Math.max(0, value)) : 0;
  const whole = Math.floor(clamped);
  const fraction = clamped - whole;
  return Array.from({ length: STAR_COUNT }, (_, i): StarFill => {
    if (i < whole) return 'full';
    if (i > whole) return 'empty';
    if (fraction >= FULL_FROM) return 'full';
    return fraction >= HALF_FROM ? 'half' : 'empty';
  });
}

// ---------------------------------------------------------------------------
// categoryStats
// ---------------------------------------------------------------------------

/** Tile label: the discount is the best across the category, so it is an "Up to". */
export function bestDiscountLabel(percent: number | null | undefined): string {
  return percent === null || percent === undefined ? '' : `(Up to ${percent}% OFF)`;
}

// ---------------------------------------------------------------------------
// catalogQuery (+ searchRegex.normalize and slug length inlined)
// ---------------------------------------------------------------------------

export type CatalogSort = 'featured' | 'newest' | 'price-asc' | 'price-desc' | 'name';
export type SortOption = { value: CatalogSort; label: string };

export const SORT_OPTIONS: readonly SortOption[] = [
  { value: 'featured', label: 'Featured' },
  { value: 'newest', label: 'Newest' },
  { value: 'price-asc', label: 'Price: low to high' },
  { value: 'price-desc', label: 'Price: high to low' },
  { value: 'name', label: 'Name' },
];

export const DEFAULT_SORT: CatalogSort = 'featured';

/** A URL query as Next's searchParams or a parsed record (repeated keys become arrays). */
export type QueryParams = Record<string, string | string[] | undefined>;

export type CatalogQuery = {
  category: string | null;
  colors: string[];
  sizes: string[];
  minPrice: number | null;
  maxPrice: number | null;
  q: string | null;
  tag: string | null;
  sort: CatalogSort;
  page: number;
};

const CATEGORY_RE = new RegExp(`^[a-z0-9-]{1,${MAX_SLUG_LENGTH}}$`);
const SIZE_ORDER = ['XS', 'S', 'M', 'L', 'XL', 'XXL', '3XL'];

/** Trimmed, length-capped search text, or null when empty. */
function normalize(input: unknown): string | null {
  if (typeof input !== 'string') return null;
  const trimmed = input.trim().slice(0, MAX_SEARCH_LENGTH);
  return trimmed === '' ? null : trimmed;
}

function getAll(params: URLSearchParams | QueryParams, key: string): unknown[] {
  if (params instanceof URLSearchParams) return params.getAll(key);
  const value = params[key];
  if (value === undefined || value === null) return [];
  return Array.isArray(value) ? value : [value];
}

function getFirst(params: URLSearchParams | QueryParams, key: string): string | null {
  const first = getAll(params, key)[0];
  return typeof first === 'string' ? first : null;
}

function parseList(params: URLSearchParams | QueryParams, key: string): string[] {
  const seen = new Set<string>();
  for (const raw of getAll(params, key)) {
    if (typeof raw !== 'string') continue;
    const value = raw.trim();
    if (value === '' || value.length > MAX_VALUE_LENGTH) continue;
    seen.add(value);
    if (seen.size >= MAX_LIST_ITEMS) break;
  }
  return [...seen];
}

function parsePrice(raw: string | null): number | null {
  if (raw === null || raw.trim() === '') return null;
  const n = Number(raw);
  return Number.isFinite(n) && n >= 0 ? n : null;
}

function parsePage(raw: string | null): number {
  const n = Number(raw);
  if (raw === null || !Number.isInteger(n) || n < 1) return 1;
  return Math.min(n, MAX_PAGE);
}

function parseTag(raw: string | null): string | null {
  const tag = typeof raw === 'string' ? raw.trim() : '';
  return tag !== '' && tag.length <= MAX_TAG_LENGTH ? tag : null;
}

function isCatalogSort(value: string | null): value is CatalogSort {
  return SORT_OPTIONS.some((option) => option.value === value);
}

/** Parses the public storefront query string. Unknown or junk values fall back to safe defaults. */
export function parseCatalogQuery(params: URLSearchParams | QueryParams): CatalogQuery {
  const categoryRaw = getFirst(params, 'category');
  const sortRaw = getFirst(params, 'sort');
  let minPrice = parsePrice(getFirst(params, 'min'));
  let maxPrice = parsePrice(getFirst(params, 'max'));
  if (minPrice !== null && maxPrice !== null && minPrice > maxPrice) {
    [minPrice, maxPrice] = [maxPrice, minPrice];
  }
  return {
    category: categoryRaw !== null && CATEGORY_RE.test(categoryRaw) ? categoryRaw : null,
    colors: parseList(params, 'color'),
    sizes: parseList(params, 'size'),
    minPrice,
    maxPrice,
    q: normalize(getFirst(params, 'q')),
    tag: parseTag(getFirst(params, 'tag')),
    sort: isCatalogSort(sortRaw) ? sortRaw : DEFAULT_SORT,
    page: parsePage(getFirst(params, 'page')),
  };
}

/**
 * Builds a URLSearchParams from a record, appending every array value so repeated
 * keys (color, size) survive. Undefined values are skipped.
 */
export function toSearchParams(record: QueryParams): URLSearchParams {
  const out = new URLSearchParams();
  for (const [key, value] of Object.entries(record)) {
    if (value === undefined) continue;
    for (const item of Array.isArray(value) ? value : [value]) {
      out.append(key, item);
    }
  }
  return out;
}

/** Filter link back to the URL. Resets page unless overridden; omits sort when it is the default. */
export function toQueryString(query: CatalogQuery, overrides: Partial<CatalogQuery> = {}): string {
  const next: CatalogQuery = { ...query, ...overrides };
  if (!('page' in overrides)) next.page = 1;
  const out = new URLSearchParams();
  if (next.category) out.set('category', next.category);
  if (next.q) out.set('q', next.q);
  if (next.tag) out.set('tag', next.tag);
  for (const color of next.colors) out.append('color', color);
  for (const size of next.sizes) out.append('size', size);
  if (next.minPrice !== null && next.minPrice !== undefined) out.set('min', String(next.minPrice));
  if (next.maxPrice !== null && next.maxPrice !== undefined) out.set('max', String(next.maxPrice));
  if (next.sort && next.sort !== DEFAULT_SORT) out.set('sort', next.sort);
  if (next.page > 1) out.set('page', String(next.page));
  return out.toString();
}

/** Orders sizes XS to 3XL, unknown sizes last, ties alphabetical. */
export function sortSizes(sizes: readonly string[]): string[] {
  const rank = (size: string): number => {
    const index = SIZE_ORDER.indexOf(String(size).toUpperCase());
    return index === -1 ? SIZE_ORDER.length : index;
  };
  return [...sizes].sort((a, b) => rank(a) - rank(b) || String(a).localeCompare(String(b)));
}

// ---------------------------------------------------------------------------
// filterSync
// ---------------------------------------------------------------------------

export type FilterFields = Pick<CatalogQuery, 'category' | 'q' | 'tag' | 'colors' | 'sizes' | 'minPrice' | 'maxPrice'>;

/** Add `value` to `list`, or remove it when present. Returns a new array. */
export function toggleValue<T>(list: readonly T[], value: T): T[] {
  return list.includes(value) ? list.filter((item) => item !== value) : [...list, value];
}

/** True when any user-facing filter (not sort or page) is applied. */
export function hasActiveFilters(query: FilterFields): boolean {
  return Boolean(
    query.category
    || query.q
    || query.tag
    || query.colors.length > 0
    || query.sizes.length > 0
    || (query.minPrice !== null && query.minPrice !== undefined)
    || (query.maxPrice !== null && query.maxPrice !== undefined),
  );
}

/**
 * Remember a query string we just pushed. Skipped when nothing is in flight and the URL
 * already shows it, since no URL change will arrive to clear it.
 */
export function recordPush(inFlight: readonly string[], qs: string, currentQs: string): string[] {
  if (inFlight.length === 0 && qs === currentQs) return [...inFlight];
  return [...inFlight.filter((pending) => pending !== qs), qs].slice(-MAX_IN_FLIGHT);
}

/**
 * The URL changed to `urlQs`. A URL we pushed that is not the latest push is an intermediate
 * state: keep the working query. Anything else (the latest push, or back/forward/clear) is adopted.
 */
export function reconcileUrl(
  inFlight: readonly string[],
  urlQs: string,
): { adopt: boolean; inFlight: string[] } {
  const index = inFlight.indexOf(urlQs);
  if (index === -1) return { adopt: true, inFlight: [] };
  const rest = inFlight.slice(index + 1);
  return { adopt: rest.length === 0, inFlight: rest };
}

// ---------------------------------------------------------------------------
// priceFilter
// ---------------------------------------------------------------------------

export type PriceTexts = { min?: unknown; max?: unknown };

/** Parse a price input's text to a non-negative number, or null when empty or invalid. */
export function parsePriceText(text: unknown): number | null {
  const trimmed = String(text ?? '').trim();
  if (trimmed === '') return null;
  const n = Number(trimmed);
  return Number.isFinite(n) && n >= 0 ? n : null;
}

/** Fold the current (possibly not yet applied) price texts into a query. Returns a new object. */
export function mergePendingPrice<T extends { minPrice: number | null; maxPrice: number | null }>(
  query: T,
  texts: PriceTexts,
): T {
  return { ...query, minPrice: parsePriceText(texts.min), maxPrice: parsePriceText(texts.max) };
}

// ---------------------------------------------------------------------------
// productSelection
// ---------------------------------------------------------------------------

export type OptionVariant = { color: string; size: string; stock: number };
export type Selection = { color: string; size: string; qty: number };

const SELECT_A_SIZE = 'Select a size';
const SHIP_READY = 'Ships in 3–5 business days';
const PICK_READY = 'Pick up details at checkout';

const unique = (values: readonly string[]): string[] => [...new Set(values.filter(Boolean))];
const firstOf = (raw: unknown): unknown => (Array.isArray(raw) ? raw[0] : raw);
const inStock = (variant: OptionVariant | null | undefined): boolean => !!variant && variant.stock > 0;

/** Distinct colours in order, and distinct sizes in size order. */
export function optionsOf(variants: readonly OptionVariant[] | null | undefined): { colors: string[]; sizes: string[] } {
  const list = Array.isArray(variants) ? variants : [];
  return {
    colors: unique(list.map((v) => v.color)),
    sizes: sortSizes(unique(list.map((v) => v.size))),
  };
}

/** The option equal to `raw` (exact, then case-insensitive), else ''. */
export function matchOption(options: readonly string[], raw: unknown): string {
  const value = firstOf(raw);
  if (typeof value !== 'string') return '';
  const trimmed = value.trim();
  if (options.includes(trimmed)) return trimmed;
  const lower = trimmed.toLowerCase();
  return options.find((option) => option.toLowerCase() === lower) ?? '';
}

/** Whole number 1..max; anything else becomes 1. */
export function parseQty(raw: unknown, max: number = MAX_QTY): number {
  const value = firstOf(raw);
  const text = typeof value === 'string' ? value.trim() : '';
  if (!/^\d+$/.test(text)) return 1;
  return Math.min(Math.max(Number(text), 1), max);
}

/** The variant with this colour and size, or null. */
export function findVariant<V extends OptionVariant>(
  variants: readonly V[] | null | undefined,
  color: string,
  size: string,
): V | null {
  const list = Array.isArray(variants) ? variants : [];
  return list.find((v) => (v.color || '') === color && (v.size || '') === size) ?? null;
}

function pickColor(variants: readonly OptionVariant[], colors: readonly string[], size: string): string {
  const hasStock = (color: string): boolean =>
    size
      ? inStock(findVariant(variants, color, size))
      : variants.some((v) => v.color === color && inStock(v));
  return (
    colors.find(hasStock)
    ?? colors.find((color) => variants.some((v) => v.color === color && inStock(v)))
    ?? colors[0]
    ?? ''
  );
}

/**
 * Initial colour, size and qty for the product page from `?color=&size=&qty=`.
 * No size is chosen unless the query names one that is in stock.
 */
export function initialSelection(
  variants: readonly OptionVariant[] | null | undefined,
  params: { color?: unknown; size?: unknown; qty?: unknown } = {},
): Selection {
  const list = Array.isArray(variants) ? variants : [];
  const { colors, sizes } = optionsOf(list);
  let size = matchOption(sizes, params.size);
  let color = matchOption(colors, params.color);
  if (colors.length > 0 && !color) color = pickColor(list, colors, size);
  if (size && !inStock(findVariant(list, color, size))) size = '';
  return { color, size, qty: parseQty(params.qty) };
}

/** Ship / Pick Up copy: template text until a size is chosen. */
export function shipCopy(isSizeChosen: boolean): { ship: string; pick: string } {
  return isSizeChosen
    ? { ship: SHIP_READY, pick: PICK_READY }
    : { ship: SELECT_A_SIZE, pick: SELECT_A_SIZE };
}

// ---------------------------------------------------------------------------
// stockPolicy
// ---------------------------------------------------------------------------

export type LineAvailability =
  | { ok: true; backorderQty: number }
  | { ok: false; error: string };

const isBackorder = (policy: string | undefined): boolean => policy === 'backorder';
const onHand = (stock: number): number => Math.max(Number(stock) || 0, 0);

/** Whether a requested quantity can be fulfilled. Back-order policy records any shortfall. */
export function lineAvailability(input: { stock: number; policy?: string; qty: number }): LineAvailability {
  const available = onHand(input.stock);
  if (isBackorder(input.policy)) {
    return { ok: true, backorderQty: Math.max(0, input.qty - available) };
  }
  if (available === 0) return { ok: false, error: 'Sold out' };
  if (input.qty > available) return { ok: false, error: `Only ${available} left` };
  return { ok: true, backorderQty: 0 };
}

/** Stock label for a variant row. */
export function variantStockLine(input: { stock: number; policy?: string }): string {
  const available = onHand(input.stock);
  if (available > LOW_STOCK_THRESHOLD) return 'In stock';
  if (available > 0) return `Only ${available} left`;
  return isBackorder(input.policy) ? 'Back-order — ships when restocked' : 'Sold out';
}

/** Whether a variant can be chosen at all. */
export function isSelectable(input: { stock: number; policy?: string }): boolean {
  return isBackorder(input.policy) || onHand(input.stock) > 0;
}

/**
 * How many of `requested` may be added given what the cart already holds. Stop policy caps at
 * stock minus the cart; every policy caps at the per-line quantity limit.
 */
export function addableQty(input: {
  stock: number;
  policy?: string;
  inCart?: number;
  requested: number;
}): number {
  const held = Math.max(Number(input.inCart) || 0, 0);
  const lineRoom = Math.max(MAX_QTY - held, 0);
  const room = isBackorder(input.policy)
    ? lineRoom
    : Math.min(lineRoom, Math.max(onHand(input.stock) - held, 0));
  return Math.max(Math.min(Math.floor(Number(input.requested) || 0), room), 0);
}

// ---------------------------------------------------------------------------
// reviewSummary (marker helpers only) and reviewInput (topics only)
// ---------------------------------------------------------------------------

/** Position 0-100 on a three-point scale (1 -> 0, 2 -> 50, 3 -> 100); null stays null. */
export function markerPercent(avg1to3: number | null | undefined): number | null {
  if (avg1to3 === null || avg1to3 === undefined || Number.isNaN(avg1to3)) return null;
  return Math.min(100, Math.max(0, ((avg1to3 - 1) / 2) * 100));
}

/**
 * Pixel offset of an average on a scale whose three points sit at measured `centers`
 * (piecewise linear: 1 -> centers[0], 2 -> centers[1], 3 -> centers[2]); null when unknown.
 */
export function markerOffset(avg1to3: number | null | undefined, centers: readonly number[]): number | null {
  const percent = markerPercent(avg1to3);
  if (percent === null || centers.length !== 3 || !centers.every((c) => Number.isFinite(c))) return null;
  const position = percent / 50;
  const i = position >= 1 ? 1 : 0;
  return centers[i] + (centers[i + 1] - centers[i]) * (position - i);
}

// ---------------------------------------------------------------------------
// shippingDates
// ---------------------------------------------------------------------------

export type ArrivalMethod = { type: 'ship' | 'pickup'; minDays: number; maxDays: number };

const STORE_TIME_ZONE = 'America/New_York';
const WEEKDAYS = ['Sun', 'Mon', 'Tue', 'Wed', 'Thu', 'Fri', 'Sat'];
const PICKUP_LABEL = 'Pickup details will be emailed';

const storeDayFormat = new Intl.DateTimeFormat('en-CA', {
  timeZone: STORE_TIME_ZONE,
  year: 'numeric',
  month: '2-digit',
  day: '2-digit',
});

/** UTC-noon Date for a "YYYY-MM-DD" string (avoids DST drift). */
function parseYmd(ymd: string): Date {
  const [y, m, d] = ymd.split('-').map(Number);
  return new Date(Date.UTC(y, m - 1, d, 12));
}

function toYmd(date: Date): string {
  return date.toISOString().slice(0, 10);
}

/** Adds `n` Monday-to-Friday days to a "YYYY-MM-DD" date. */
export function addBusinessDays(ymd: string, n: number): string {
  const date = parseYmd(ymd);
  let remaining = n;
  while (remaining > 0) {
    date.setUTCDate(date.getUTCDate() + 1);
    const dow = date.getUTCDay();
    if (dow !== 0 && dow !== 6) remaining -= 1;
  }
  return toYmd(date);
}

/** Store-local (New York) calendar date for an instant, as "YYYY-MM-DD". */
export function todayInStore(now: Date): string {
  return storeDayFormat.format(now);
}

function shortLabel(ymd: string): string {
  const date = parseYmd(ymd);
  return `${WEEKDAYS[date.getUTCDay()]}, ${date.getUTCMonth() + 1}/${date.getUTCDate()}`;
}

/** "Arrives Mon, 11/23" or "Arrives Mon, 11/23 – Thu, 11/26"; pickup has its own copy. */
export function arrivalLabel(method: ArrivalMethod, now: Date): string {
  if (method.type === 'pickup') return PICKUP_LABEL;
  const today = todayInStore(now);
  const first = shortLabel(addBusinessDays(today, method.minDays));
  if (method.minDays === method.maxDays) return `Arrives ${first}`;
  return `Arrives ${first} – ${shortLabel(addBusinessDays(today, method.maxDays))}`;
}

// ---------------------------------------------------------------------------
// money
// ---------------------------------------------------------------------------

/** Dollars to integer cents, half-up (away from zero for negatives). Non-numeric input is 0. */
export function toCents(dollars: unknown): number {
  const n = Number(dollars);
  if (!Number.isFinite(n)) return 0;
  // toPrecision(15) strips binary float noise so 1.005 * 100 -> 100.5 -> 101
  const scaled = Number(Math.abs(n * 100).toPrecision(15));
  return (n < 0 ? -1 : 1) * Math.round(scaled);
}

/** Integer cents to dollars. */
export function fromCents(cents: unknown): number {
  return Math.round(Number(cents) || 0) / 100;
}
