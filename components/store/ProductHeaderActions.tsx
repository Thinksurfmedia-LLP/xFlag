'use client';

import { useEffect, useState, type CSSProperties, type MouseEvent } from 'react';
import WishlistHeart from '@/components/store/WishlistHeart';
import CartLink from '@/components/store/CartLink';

const STATUS_MS = 2500;
const toastStyle: CSSProperties = {
  position: 'fixed',
  left: '50%',
  bottom: 30,
  transform: 'translateX(-50%)',
  zIndex: 100000,
  background: '#1f2022',
  color: '#fff',
  border: '1px solid #4f4f51',
  borderRadius: 36,
  padding: '10px 22px',
  fontSize: 14,
  textTransform: 'none',
};

const isAbortError = (error: unknown): boolean =>
  typeof error === 'object' && error !== null && (error as { name?: unknown }).name === 'AbortError';

async function shareOrCopy(title: string, url: string): Promise<string> {
  if (typeof navigator.share === 'function') {
    try {
      await navigator.share({ title, url });
      return '';
    } catch (error) {
      if (isAbortError(error)) return '';
    }
  }
  try {
    await navigator.clipboard.writeText(url);
    return 'Link copied';
  } catch {
    return "Couldn't copy the link";
  }
}

export type ProductHeaderActionsProps = {
  slug: string;
  name: string;
  size?: string;
  color?: string;
};

/**
 * The template's `ul.social`: cart link + share (paper plane) + wishlist heart.
 */
export default function ProductHeaderActions({ slug, name, size = '', color = '' }: ProductHeaderActionsProps) {
  const [status, setStatus] = useState('');

  useEffect(() => {
    if (!status) return undefined;
    const timer = setTimeout(() => setStatus(''), STATUS_MS);
    return () => clearTimeout(timer);
  }, [status]);

  const share = async (event: MouseEvent<HTMLAnchorElement>) => {
    event.preventDefault();
    setStatus(await shareOrCopy(name, window.location.href.split('?')[0]));
  };

  return (
    <div className="d-flex align-items-center gap-3">
      <CartLink />
      <ul className="social">
        <li>
          <a href="#" role="button" aria-label="Share this product" onClick={share}>
            <i className="fa-regular fa-paper-plane"></i>
          </a>
        </li>
        <WishlistHeart slug={slug} size={size} color={color} />
      </ul>
      <span role="status" aria-live="polite" className={status ? undefined : 'visually-hidden'}
        style={status ? toastStyle : undefined}>{status}</span>
    </div>
  );
}
