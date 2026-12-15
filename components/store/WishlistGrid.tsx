'use client';

import { useEffect, useState } from 'react';
import type { CSSProperties } from 'react';
import Link from 'next/link';
import { cardSubtitle, colorImageFor, formatPrice, sizeLabel } from '@/lib/store/catalogUtils';
import {
  WISHLIST_CHANGE_EVENT,
  chunk,
  pruneMissing,
  readWishlist,
  removeItem,
  writeWishlist,
} from '@/lib/store/storage';
import type { WishlistItem } from '@/lib/store/storage';
import type { ListMeta, StoreProduct } from '@/lib/store/types';

type ProductsResponse = { success: boolean; data?: StoreProduct[]; meta?: ListMeta };
type FetchedChunk = { slugs: string[]; products: StoreProduct[] };

const IMAGE_STYLE: CSSProperties = { display: 'block', width: '100%', aspectRatio: '9 / 10', objectFit: 'cover' };
const REMOVE_BUTTON_STYLE: CSSProperties = {
  position: 'absolute', top: 10, right: 10, zIndex: 2, border: 0, background: '#fff',
  borderRadius: '50%', width: 36, height: 36, color: '#d62828',
};
const WRAPPER_STYLE: CSSProperties = { position: 'relative' };
const FALLBACK_IMAGE = '/assets/images/product1.jpg';

function bagHref(item: WishlistItem): string {
  const params = new URLSearchParams();
  if (item.size) params.set('size', item.size);
  if (item.color) params.set('color', item.color);
  const qs = params.toString();
  return `/store/${item.slug}${qs ? `?${qs}` : ''}`;
}

function WishlistCard({ item, product }: { item: WishlistItem; product: StoreProduct }) {
  const image = (item.color ? colorImageFor(product, item.color) : product.images[0]) || FALLBACK_IMAGE;
  return (
    <div className="col-md-6 col-lg-4">
      <div className="wishlist-item" style={WRAPPER_STYLE}>
        <button
          type="button"
          aria-label={`Remove ${product.name} from wishlist`}
          onClick={() => writeWishlist(removeItem(readWishlist(), item.slug, item.size, item.color))}
          style={REMOVE_BUTTON_STYLE}
        >
          <i className="fa-solid fa-heart"></i>
        </button>
        <div className="image-area">
          {/* eslint-disable-next-line @next/next/no-img-element */}
          <img src={image} alt={product.name} style={IMAGE_STYLE} />
        </div>
        <div className="content-area">
          <h4>{product.name}</h4>
          <p>{cardSubtitle(product) || ' '}</p>
          {item.size && <p>Size: <span>{sizeLabel(item.size)}</span></p>}
          <h6>{formatPrice(product.price)}</h6>
        </div>
        <Link href={bagHref(item)} className="btn btn-primary">add to bag</Link>
      </div>
    </div>
  );
}

/** Fetches one chunk of products; null when the request fails so those slugs are left untouched. */
async function fetchChunk(slugs: string[], signal: AbortSignal): Promise<FetchedChunk | null> {
  try {
    const res = await fetch(`/api/store/products?slugs=${encodeURIComponent(slugs.join(','))}`, { signal });
    const body = (await res.json()) as ProductsResponse;
    if (!res.ok || !body.success || !Array.isArray(body.data)) return null;
    return { slugs, products: body.data };
  } catch {
    return null; // Offline or aborted: leave these slugs untouched.
  }
}

const isFetched = (value: FetchedChunk | null): value is FetchedChunk => value !== null;

export default function WishlistGrid() {
  const [items, setItems] = useState<WishlistItem[] | null>(null);
  const [products, setProducts] = useState<Record<string, StoreProduct>>({});

  useEffect(() => {
    const sync = () => setItems(readWishlist());
    sync();
    window.addEventListener(WISHLIST_CHANGE_EVENT, sync);
    return () => window.removeEventListener(WISHLIST_CHANGE_EVENT, sync);
  }, []);

  const slugKey = items ? [...new Set(items.map((i) => i.slug))].sort().join(',') : null;

  useEffect(() => {
    if (!slugKey) return undefined;
    const controller = new AbortController();
    (async () => {
      const chunks = chunk(slugKey.split(','));
      const results = (await Promise.all(chunks.map((slugs) => fetchChunk(slugs, controller.signal)))).filter(isFetched);
      if (controller.signal.aborted || results.length === 0) return;
      const returned = results.flatMap((r) => r.products);
      setProducts((prev) => ({ ...prev, ...Object.fromEntries(returned.map((p) => [p.slug, p])) }));
      const current = readWishlist();
      const kept = pruneMissing(current, results.flatMap((r) => r.slugs), returned.map((p) => p.slug));
      if (kept.length !== current.length) writeWishlist(kept);
    })();
    return () => controller.abort();
  }, [slugKey]);

  if (items === null) return null;
  if (items.length === 0) {
    return (
      <div className="text-center py-5">
        <h4>Your wishlist is empty.</h4>
        <Link href="/store" className="btn btn-primary mt-3">Browse the store</Link>
      </div>
    );
  }
  const visible = items.filter((i) => products[i.slug]);
  return (
    <div className="row g-4">
      {visible.map((item) => (
        <WishlistCard key={`${item.slug}|${item.size}|${item.color}`} item={item} product={products[item.slug]} />
      ))}
    </div>
  );
}
