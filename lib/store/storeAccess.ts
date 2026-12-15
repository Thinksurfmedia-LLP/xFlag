// Pre-launch gate for the public store pages. Until NEXT_PUBLIC_STORE_PUBLIC
// is "true", /store and friends answer 404 for the public. The client opens
// the store at PREVIEW_PATH instead: it renders the store right there (no
// redirect) and sets a cookie so the store's own links (/store/<slug>, cart,
// checkout, account) keep working for that browser.

const GATED_PREFIXES = ['/store', '/wishlist', '/cart', '/checkout', '/account'];
export const PREVIEW_PATH = '/store-preview';
export const ACCESS_COOKIE = 'store_preview';
export const ACCESS_COOKIE_VALUE = 'granted';
export const ACCESS_COOKIE_MAX_AGE = 60 * 60 * 24 * 30;

type Env = Record<string, string | undefined>;
export type StoreGateDecision =
  | { action: 'next' }
  | { action: 'notFound' }
  | { action: 'preview'; rewriteTo: string };

export function isStorePublic(env: Env): boolean {
  return env.NEXT_PUBLIC_STORE_PUBLIC === 'true';
}

const isUnder = (pathname: string, prefix: string) =>
  pathname === prefix || pathname.startsWith(`${prefix}/`);

export function isStoreGatedPath(pathname: string): boolean {
  return GATED_PREFIXES.some(p => isUnder(pathname, p));
}

// "/store-preview" -> "/store", "/store-preview/x" -> "/store/x", else null.
export function previewRewriteTarget(pathname: string): string | null {
  if (!isUnder(pathname, PREVIEW_PATH)) return null;
  return `/store${pathname.slice(PREVIEW_PATH.length)}`;
}

export function storeGateDecision(input: {
  pathname: string;
  cookie: string | undefined;
  env: Env;
}): StoreGateDecision {
  const { pathname, cookie, env } = input;
  if (isStorePublic(env)) return { action: 'next' };

  const target = previewRewriteTarget(pathname);
  if (target !== null) return { action: 'preview', rewriteTo: target };

  if (!isStoreGatedPath(pathname)) return { action: 'next' };
  return cookie === ACCESS_COOKIE_VALUE ? { action: 'next' } : { action: 'notFound' };
}
