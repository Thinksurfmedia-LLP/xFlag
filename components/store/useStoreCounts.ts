'use client';

import { useEffect, useState } from 'react';
import {
  readCart,
  lineCount,
  CART_CHANGE_EVENT,
  CART_STORAGE_KEY,
} from '@/lib/store/storage';
import {
  readWishlist,
  WISHLIST_CHANGE_EVENT,
  WISHLIST_STORAGE_KEY,
} from '@/lib/store/storage';

/**
 * Count that starts at 0 (server + first paint), reads localStorage after mount and
 * stays in sync with same-tab change events and cross-tab `storage` events.
 */
function useStoredCount(read: () => number, changeEvent: string, storageKey: string): number {
  const [count, setCount] = useState(0);

  useEffect(() => {
    const sync = () => setCount(read());
    // `storage` fires for every key; only ours matters (null key = storage cleared).
    const onStorage = (e: StorageEvent) => {
      if (e.key === null || e.key === storageKey) sync();
    };
    sync();
    window.addEventListener(changeEvent, sync);
    window.addEventListener('storage', onStorage);
    return () => {
      window.removeEventListener(changeEvent, sync);
      window.removeEventListener('storage', onStorage);
    };
  }, [read, changeEvent, storageKey]);

  return count;
}

const readCartCount = (): number => lineCount(readCart());
const readWishlistCount = (): number => readWishlist().length;

export const useCartCount = (): number =>
  useStoredCount(readCartCount, CART_CHANGE_EVENT, CART_STORAGE_KEY);
export const useWishlistCount = (): number =>
  useStoredCount(readWishlistCount, WISHLIST_CHANGE_EVENT, WISHLIST_STORAGE_KEY);
