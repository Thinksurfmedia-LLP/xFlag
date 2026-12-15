/**
 * Maps a failed FlagMag storefront call to what a buyer may see.
 *
 * Buyer-correctable 4xx answers (bad input, out of stock, too many checkouts…)
 * pass through. Anything that reveals xFlag's own setup (an invalid or rotated
 * storefront key), a FlagMag outage or a network failure becomes a neutral
 * 503 "store unavailable", so buyers never see "Invalid storefront key" or a
 * fake login error. Admin routes keep the raw answer and do not use this.
 *
 * Pure: no imports, so node --test can load it directly.
 */

export type StoreFailure = {
  status: number;
  error: string;
  code: string;
  extra: Record<string, unknown>;
};

export type BuyerFailure = {
  status: number;
  error: string;
  code: string;
  extra: Record<string, unknown>;
};

export const STORE_UNAVAILABLE_CODE = 'store_unavailable';
export const STORE_UNAVAILABLE_ERROR = 'The store is temporarily unavailable — please try again shortly.';

/** FlagMag statuses that describe xFlag's own credentials, not the buyer's request. */
const CONFIG_STATUSES = new Set([401, 403]);
const CONFIG_CODES = new Set(['invalid_key', 'missing_key', 'forbidden', 'unauthorized']);

export function isBuyerCorrectable(failure: Pick<StoreFailure, 'status' | 'code'>): boolean {
  if (failure.status < 400 || failure.status >= 500) return false;
  if (CONFIG_STATUSES.has(failure.status)) return false;
  return !CONFIG_CODES.has(failure.code);
}

export function toBuyerFailure(failure: StoreFailure): BuyerFailure {
  if (isBuyerCorrectable(failure)) {
    return { status: failure.status, error: failure.error, code: failure.code, extra: failure.extra };
  }
  return { status: 503, error: STORE_UNAVAILABLE_ERROR, code: STORE_UNAVAILABLE_CODE, extra: {} };
}
