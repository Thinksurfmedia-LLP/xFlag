// Cart and wishlist cores (pure, unit-tested) plus guarded localStorage adapters.
// Ported 1:1 from FlagMag's src/lib/store/cart.js and wishlist.js. No runtime imports.
// The cart only stores ids and quantities; prices always come from the server quote.

export const CART_STORAGE_KEY = 'xflag.cart.v1';
export const CART_CHANGE_EVENT = 'cart:change';
export const WISHLIST_STORAGE_KEY = 'xflag.wishlist.v1';
export const WISHLIST_CHANGE_EVENT = 'wishlist:change';

export const MAX_LINES = 50;
/** Per-line quantity cap. Equal to catalogUtils MAX_QTY. */
export const CART_MAX_QTY = 99;
export const MAX_ITEMS = 100;

const API_SLUG_LIMIT = 50;
const MAX_SLUG_LENGTH = 90;
const HEX_ID_RE = /^[a-f0-9]{24}$/i;
const SLUG_RE = new RegExp(`^[a-z0-9-]{1,${MAX_SLUG_LENGTH}}$`);

export type Fulfilment = 'ship' | 'pickup';
export type CartLine = { productId: string; variantId: string; qty: number };
export type StoredCart = {
  items: CartLine[];
  couponCode: string;
  preferredFulfilment: Fulfilment | '';
};
export type WishlistItem = { slug: string; size: string; color: string; addedAt: number };

export const EMPTY_CART: StoredCart = Object.freeze({
  items: [],
  couponCode: '',
  preferredFulfilment: '',
});

const FULFILMENTS: readonly string[] = ['ship', 'pickup'];

const emptyCart = (): StoredCart => ({ items: [], couponCode: '', preferredFulfilment: '' });
const clampQty = (qty: unknown): number => Math.min(Math.max(Math.floor(Number(qty) || 0), 0), CART_MAX_QTY);
const itemsOf = (cart: StoredCart): CartLine[] => (Array.isArray(cart.items) ? cart.items : []);
const couponOf = (cart: StoredCart): string => (typeof cart.couponCode === 'string' ? cart.couponCode : '');
const fulfilmentOf = (cart: StoredCart): Fulfilment | '' =>
  FULFILMENTS.includes(cart.preferredFulfilment) ? (cart.preferredFulfilment as Fulfilment) : '';
const isHexId = (value: unknown): value is string => typeof value === 'string' && HEX_ID_RE.test(value);

function withItems(cart: StoredCart, items: CartLine[]): StoredCart {
  return { items, couponCode: couponOf(cart), preferredFulfilment: fulfilmentOf(cart) };
}

/** Adds qty to an existing variant line, or appends a new line (capped at MAX_LINES). Never mutates. */
export function addLine(
  cart: StoredCart,
  input: { productId?: unknown; variantId?: unknown; qty?: unknown } = {},
): StoredCart {
  const items = itemsOf(cart);
  const amount = clampQty(input.qty);
  if (!isHexId(input.productId) || !isHexId(input.variantId) || amount < 1) {
    return withItems(cart, [...items]);
  }
  const variantId = input.variantId;
  const existing = items.find((line) => line.variantId === variantId);
  if (existing) {
    return withItems(
      cart,
      items.map((line) => (line === existing ? { ...line, qty: clampQty(line.qty + amount) } : line)),
    );
  }
  if (items.length >= MAX_LINES) return withItems(cart, [...items]);
  return withItems(cart, [...items, { productId: input.productId, variantId, qty: amount }]);
}

/** Sets a line's quantity (clamped). A quantity below 1 removes the line. */
export function setQty(cart: StoredCart, variantId: string, qty: unknown): StoredCart {
  const amount = clampQty(qty);
  const items = itemsOf(cart);
  return withItems(
    cart,
    amount < 1
      ? items.filter((line) => line.variantId !== variantId)
      : items.map((line) => (line.variantId === variantId ? { ...line, qty: amount } : line)),
  );
}

export function removeLine(cart: StoredCart, variantId: string): StoredCart {
  return withItems(cart, itemsOf(cart).filter((line) => line.variantId !== variantId));
}

/** Trims and uppercases the coupon code. */
export function setCoupon(cart: StoredCart, code: unknown): StoredCart {
  return {
    items: [...itemsOf(cart)],
    couponCode: typeof code === 'string' ? code.trim().toUpperCase() : '',
    preferredFulfilment: fulfilmentOf(cart),
  };
}

/** Accepts only "ship", "pickup" or ""; anything else keeps the current value. */
export function setPreferredFulfilment(cart: StoredCart, value: unknown): StoredCart {
  const next: Fulfilment | '' =
    value === '' ? '' : value === 'ship' || value === 'pickup' ? value : fulfilmentOf(cart);
  return { items: [...itemsOf(cart)], couponCode: couponOf(cart), preferredFulfilment: next };
}

/** Total units across all lines. */
export function lineCount(cart: StoredCart): number {
  return itemsOf(cart).reduce((sum, line) => sum + (Number(line.qty) || 0), 0);
}

/** Corrupt, wrong-shape or invalid input yields an empty cart; bad lines are dropped. */
export function parseStoredCart(raw: string | null): StoredCart {
  if (raw === null) return emptyCart();
  let data: unknown;
  try {
    data = JSON.parse(raw);
  } catch {
    return emptyCart();
  }
  if (!data || typeof data !== 'object' || !Array.isArray((data as { items?: unknown }).items)) {
    return emptyCart();
  }
  const parsed = data as { items: unknown[]; couponCode?: unknown; preferredFulfilment?: unknown };
  let cart = emptyCart();
  for (const entry of parsed.items) {
    if (entry && typeof entry === 'object') {
      cart = addLine(cart, entry as { productId?: unknown; variantId?: unknown; qty?: unknown });
    }
  }
  return setPreferredFulfilment(setCoupon(cart, parsed.couponCode), parsed.preferredFulfilment);
}

export function readCart(): StoredCart {
  if (typeof window === 'undefined') return emptyCart();
  try {
    return parseStoredCart(window.localStorage.getItem(CART_STORAGE_KEY));
  } catch {
    return emptyCart();
  }
}

export function writeCart(cart: StoredCart): void {
  if (typeof window === 'undefined') return;
  try {
    window.localStorage.setItem(CART_STORAGE_KEY, JSON.stringify(cart));
  } catch {
    // Storage unavailable (private mode / quota): the in-memory UI still updates below.
  }
  window.dispatchEvent(new CustomEvent(CART_CHANGE_EVENT, { detail: cart }));
}

// ---------------------------------------------------------------------------
// Wishlist
// ---------------------------------------------------------------------------

const text = (value: unknown): string => (typeof value === 'string' ? value.trim() : '');
const lower = (value: unknown): string => text(value).toLowerCase();
const sameVariant = (item: WishlistItem, slug: string, size: string, color: string): boolean =>
  item.slug === slug && lower(item.size) === lower(size) && lower(item.color) === lower(color);

/** Appends a wishlist entry (deduped by slug, size and colour; caps at MAX_ITEMS). Never mutates. */
export function addItem(
  list: readonly WishlistItem[] | null | undefined,
  item: { slug?: unknown; size?: unknown; color?: unknown } | null | undefined,
  now: number = Date.now(),
): WishlistItem[] {
  const current = Array.isArray(list) ? list : [];
  const slug = typeof item?.slug === 'string' ? item.slug : '';
  if (!SLUG_RE.test(slug)) return [...current];
  const size = text(item?.size);
  const color = text(item?.color);
  if (current.some((entry) => sameVariant(entry, slug, size, color))) return [...current];
  return [...current, { slug, size, color, addedAt: now }].slice(-MAX_ITEMS);
}

/** Removes the exact slug+size+colour entry (size and colour compared case-insensitively). */
export function removeItem(
  list: readonly WishlistItem[] | null | undefined,
  slug: string,
  size = '',
  color = '',
): WishlistItem[] {
  return (Array.isArray(list) ? list : []).filter((entry) => !sameVariant(entry, slug, size, color));
}

export function hasItem(list: readonly WishlistItem[] | null | undefined, slug: string): boolean {
  return Array.isArray(list) && list.some((entry) => entry.slug === slug);
}

/** Corrupt, non-array or invalid input yields []. Keeps the newest MAX_ITEMS. */
export function parseStoredWishlist(raw: string | null): WishlistItem[] {
  if (raw === null) return [];
  let data: unknown;
  try {
    data = JSON.parse(raw);
  } catch {
    return [];
  }
  if (!Array.isArray(data)) return [];
  const entries: unknown[] = data;
  let out: WishlistItem[] = [];
  for (const entry of entries) {
    if (!entry || typeof entry !== 'object') continue;
    const record = entry as { slug?: unknown; size?: unknown; color?: unknown; addedAt?: unknown };
    const addedAt = typeof record.addedAt === 'number' && Number.isFinite(record.addedAt) ? record.addedAt : 0;
    out = addItem(out, record, addedAt);
  }
  return out;
}

/** Splits into arrays of at most `size` (the API accepts at most 50 slugs per request). */
export function chunk<T>(values: readonly T[], size: number = API_SLUG_LIMIT): T[][] {
  const out: T[][] = [];
  for (let i = 0; i < values.length; i += size) out.push(values.slice(i, i + size));
  return out;
}

/**
 * Drops only items whose slug was requested but not returned. Slugs never requested
 * (e.g. added in another tab mid-fetch) are kept.
 */
export function pruneMissing(current: readonly WishlistItem[], requested: readonly string[], returned: readonly string[]): WishlistItem[] {
  const asked = new Set(requested);
  const found = new Set(returned);
  return (Array.isArray(current) ? current : []).filter((item) => !asked.has(item.slug) || found.has(item.slug));
}

export function readWishlist(): WishlistItem[] {
  if (typeof window === 'undefined') return [];
  try {
    return parseStoredWishlist(window.localStorage.getItem(WISHLIST_STORAGE_KEY));
  } catch {
    return [];
  }
}

export function writeWishlist(list: readonly WishlistItem[]): void {
  if (typeof window === 'undefined') return;
  try {
    window.localStorage.setItem(WISHLIST_STORAGE_KEY, JSON.stringify(list));
  } catch {
    // Storage unavailable (private mode / quota): the in-memory UI still updates below.
  }
  window.dispatchEvent(new CustomEvent(WISHLIST_CHANGE_EVENT, { detail: list }));
}
