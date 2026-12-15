'use client';

import Link from 'next/link';
import { useRouter } from 'next/navigation';
import { useEffect, useRef, useState, type KeyboardEvent } from 'react';
import CartLink from '@/components/store/CartLink';
import { useCartCount, useWishlistCount } from '@/components/store/useStoreCounts';
import type { CustomerSession } from '@/lib/store/types';
import styles from './StoreAccountMenu.module.css';

export type StoreAccountMenuProps = {
  variant?: 'desktop' | 'mobile';
};

type SessionReply = { success?: boolean; data?: { customer?: CustomerSession | null } };

const SESSION_URL = '/api/customer/session';
const withCount = (label: string, n: number): string => (n > 0 ? `${label} (${n})` : label);

async function fetchCustomer(): Promise<CustomerSession | null> {
  const res = await fetch(SESSION_URL, { cache: 'no-store' });
  const reply = (await res.json()) as SessionReply;
  return reply.data?.customer ?? null;
}

async function requestLogout(): Promise<boolean> {
  const res = await fetch(SESSION_URL, {
    method: 'DELETE',
    headers: { 'Content-Type': 'application/json' },
  });
  return res.ok;
}

function firstName(name: string): string {
  return name.trim().split(/\s+/)[0] ?? '';
}

/** Account entry in the store header: LOGIN + cart when signed out, name menu when signed in. */
export default function StoreAccountMenu({ variant = 'desktop' }: StoreAccountMenuProps) {
  const router = useRouter();
  const cartCount = useCartCount();
  const wishlistCount = useWishlistCount();
  const [customer, setCustomer] = useState<CustomerSession | null>(null);
  const [loaded, setLoaded] = useState(false);
  const [open, setOpen] = useState(false);
  const wrapRef = useRef<HTMLDivElement>(null);
  const buttonRef = useRef<HTMLButtonElement>(null);

  useEffect(() => {
    let active = true;
    fetchCustomer()
      .catch((err: unknown) => {
        console.error('[store-account] session lookup failed', err);
        return null;
      })
      .then((found) => {
        if (active) {
          setCustomer(found);
          setLoaded(true);
        }
      });
    return () => {
      active = false;
    };
  }, []);

  useEffect(() => {
    if (!open) return;
    const onPointerDown = (event: MouseEvent) => {
      if (wrapRef.current && !wrapRef.current.contains(event.target as Node)) setOpen(false);
    };
    document.addEventListener('mousedown', onPointerDown);
    return () => document.removeEventListener('mousedown', onPointerDown);
  }, [open]);

  const handleKeyDown = (event: KeyboardEvent<HTMLDivElement>) => {
    if (event.key === 'Escape' && open) {
      setOpen(false);
      buttonRef.current?.focus();
    }
  };

  const handleLogout = async () => {
    setOpen(false);
    try {
      if (await requestLogout()) setCustomer(null);
    } catch (err) {
      console.error('[store-account] logout failed', err);
    }
    router.refresh();
  };

  if (!loaded) {
    return <span className="btn btn-info-primary" style={{ opacity: 0.5 }}>...</span>;
  }

  if (!customer) {
    return (
      <>
        <Link href="/account/login" className="btn btn-info-primary">LOGIN</Link>
        <CartLink />
      </>
    );
  }

  const isStatic = variant === 'mobile';
  const panelClass = `${styles.panel} ${isStatic ? styles.panelStatic : ''}`.trim();

  return (
    <>
      <div ref={wrapRef} className={styles.wrap} onKeyDown={handleKeyDown}>
        <button
          ref={buttonRef}
          type="button"
          className="btn btn-info-primary"
          onClick={() => setOpen((v) => !v)}
          aria-haspopup="menu"
          aria-expanded={open}
          style={{ cursor: 'pointer' }}
        >
          <i className="fa-solid fa-user me-1"></i> {firstName(customer.name)}
          <i className={`fa-solid fa-chevron-down ms-2 ${styles.chevron} ${open ? styles.chevronOpen : ''}`.trim()}></i>
        </button>
        {open && (
          <div role="menu" aria-label="Account" className={panelClass}>
            <Link href="/wishlist" role="menuitem" className={styles.item} onClick={() => setOpen(false)}>
              <i className={`fa-solid fa-heart ${styles.icon}`}></i>
              {withCount('My Wishlist', wishlistCount)}
            </Link>
            <Link href="/cart" role="menuitem" className={styles.item} onClick={() => setOpen(false)}>
              <i className={`fa-solid fa-bag-shopping ${styles.icon}`}></i>
              {withCount('My Cart', cartCount)}
            </Link>
            <Link href="/store/orders" role="menuitem" className={styles.item} onClick={() => setOpen(false)}>
              <i className={`fa-solid fa-receipt ${styles.icon}`}></i>
              My Orders
            </Link>
          </div>
        )}
      </div>
      <button onClick={handleLogout} className="btn btn-primary btn-with-arrow">
        LOGOUT <span>
          {/* eslint-disable-next-line @next/next/no-img-element */}
          <img src="/assets/images/btn-arrow.png" alt="" />
        </span>
      </button>
    </>
  );
}
