'use client';

import { useEffect, useRef, useState } from 'react';
import type { CSSProperties, KeyboardEvent } from 'react';
import Link from 'next/link';
import { formatPrice } from '@/lib/store/catalogUtils';
import {
  CART_CHANGE_EVENT,
  CART_MAX_QTY,
  addItem,
  hasItem,
  lineCount,
  readCart,
  readWishlist,
  removeLine,
  setCoupon,
  setQty,
  writeCart,
  writeWishlist,
} from '@/lib/store/storage';
import type { CartLine, StoredCart } from '@/lib/store/storage';
import type { Quote, QuoteLine, QuoteRequest } from '@/lib/store/types';

type QuoteResponse = { success: boolean; error?: string; data?: Quote };
type CachedQuote = { data: Quote; key: string };
type QuoteKeyParts = [CartLine[], string];

const REQUOTE_DELAY_MS = 300;
const FALLBACK_IMAGE = '/assets/images/product1.jpg';
const ERROR_STYLE: CSSProperties = { color: '#d62828', fontSize: 13, margin: '6px 0 0' };
const NOTE_STYLE: CSSProperties = { fontSize: 13, margin: '6px 0 0' };
const SAVE_FAILED = "Couldn't save this item for later";
const CELL_STYLE: CSSProperties = { borderBottom: 0, paddingTop: 0 };
const QUOTE_FAILED = 'We could not refresh your cart. Please try again.';

function activateOnKey(e: KeyboardEvent, action: () => void): void {
  if (e.key !== 'Enter' && e.key !== ' ') return;
  e.preventDefault();
  action();
}

function QtyInput({ qty, onCommit }: { qty: number; onCommit: (next: number) => void }) {
  const [draft, setDraft] = useState(String(qty));
  const [seenQty, setSeenQty] = useState(qty);
  if (seenQty !== qty) {
    setSeenQty(qty);
    setDraft(String(qty));
  }
  const commit = (value: number | string) => {
    const next = Math.min(Math.max(Number.parseInt(String(value), 10) || 1, 1), CART_MAX_QTY);
    setDraft(String(next));
    if (next !== qty) onCommit(next);
  };
  return (
    <div className="number-spinner qty">
      <span className="ns-btn">
        <a role="button" tabIndex={0} aria-label="Decrease quantity" onClick={() => commit(qty - 1)} onKeyDown={(e) => activateOnKey(e, () => commit(qty - 1))}><i className="fa-solid fa-minus"></i></a>
      </span>
      <input
        type="text"
        className="pl-ns-value"
        inputMode="numeric"
        maxLength={2}
        value={draft}
        aria-label="Quantity"
        onChange={(e) => setDraft(e.target.value.replace(/\D/g, ''))}
        onBlur={() => commit(draft)}
        onKeyDown={(e) => { if (e.key === 'Enter') commit(draft); }}
      />
      <span className="ns-btn">
        <a role="button" tabIndex={0} aria-label="Increase quantity" onClick={() => commit(qty + 1)} onKeyDown={(e) => activateOnKey(e, () => commit(qty + 1))}><i className="fa-solid fa-plus"></i></a>
      </span>
    </div>
  );
}

type CartRowProps = {
  item: CartLine;
  line: QuoteLine | undefined;
  saveError: string;
  onQty: (variantId: string, qty: number) => void;
  onRemove: (variantId: string) => void;
  onSaveForLater: (line: QuoteLine) => void;
};

function CartRow({ item, line, saveError, onQty, onRemove, onSaveForLater }: CartRowProps) {
  const id = `later-${item.variantId}`;
  const canSave = Boolean(line && line.slug);
  const errorText = (line && line.error) || saveError || '';
  const backorder = Boolean(line && !line.error && line.backorderQty > 0);
  return (
    <>
      <tr>
        <td>
          <div className="image-area">
            {/* eslint-disable-next-line @next/next/no-img-element */}
            <img src={(line && line.image) || FALLBACK_IMAGE} alt={(line && line.name) || ''} />
          </div>
          <div className="cnt-area">
            <h4>{line ? line.name || 'Unavailable item' : 'Loading…'}</h4>
            <h6>{line ? line.subtitle : ''}</h6>
            <div className="form-check">
              <input type="checkbox" name="later" id={id} checked={false} disabled={!canSave}
                onChange={() => { if (line) onSaveForLater(line); }} />
              <label htmlFor={id} className="ship">
                <i className="fa-solid fa-heart"></i>
                <span>Save For Later</span>
              </label>
            </div>
          </div>
        </td>
        <td>{line ? line.color : ''}</td>
        <td>{line ? line.size : ''}</td>
        <td><QtyInput qty={item.qty} onCommit={(q) => onQty(item.variantId, q)} /></td>
        <td>{line && !line.error ? formatPrice(line.unitPrice * item.qty) : ''}</td>
        <td className="trash">
          <a href="#" aria-label="Remove item" onClick={(e) => { e.preventDefault(); onRemove(item.variantId); }}><i className="fa-solid fa-trash"></i></a>
        </td>
      </tr>
      {(errorText || backorder) && (
        <tr>
          <td colSpan={6} style={CELL_STYLE}>
            {errorText && <p role="alert" style={ERROR_STYLE}>{errorText}</p>}
            {backorder && <p style={NOTE_STYLE}>Back-order — ships when restocked</p>}
          </td>
        </tr>
      )}
    </>
  );
}

function EmptyCart() {
  return (
    <section className="cart-section section-padding">
      <div className="container">
        <div className="cart-item-area text-center">
          <h2>Your cart is empty</h2>
          <Link href="/store" className="btn btn-primary">Continue shopping</Link>
        </div>
      </div>
    </section>
  );
}

/** Reads the stored cart, keeping it in sync with other tabs and cart writes. */
function useCartState(): StoredCart | null {
  const [cart, setCart] = useState<StoredCart | null>(null);
  useEffect(() => {
    const sync = () => setCart(readCart());
    sync();
    window.addEventListener(CART_CHANGE_EVENT, sync);
    window.addEventListener('storage', sync);
    return () => {
      window.removeEventListener(CART_CHANGE_EVENT, sync);
      window.removeEventListener('storage', sync);
    };
  }, []);
  return cart;
}

export default function CartView() {
  const cart = useCartState();
  const [quote, setQuote] = useState<CachedQuote | null>(null);
  const [quoteFailed, setQuoteFailed] = useState(false);
  const [couponInput, setCouponInput] = useState('');
  const [couponRejected, setCouponRejected] = useState('');
  const [saveFailedFor, setSaveFailedFor] = useState('');
  const couponSeeded = useRef(false);

  useEffect(() => {
    if (cart && !couponSeeded.current) {
      couponSeeded.current = true;
      setCouponInput(cart.couponCode);
    }
  }, [cart]);

  const quoteKey = cart ? JSON.stringify([cart.items, cart.couponCode]) : null;
  useEffect(() => {
    if (!quoteKey) return undefined;
    const [items, couponCode] = JSON.parse(quoteKey) as QuoteKeyParts;
    // An empty cart renders EmptyCart and never reads the quote, so there is nothing to fetch.
    if (items.length === 0) return undefined;
    const controller = new AbortController();
    const timer = setTimeout(async () => {
      try {
        const body: QuoteRequest = { items, couponCode };
        const res = await fetch('/api/store/quote', {
          method: 'POST',
          headers: { 'Content-Type': 'application/json' },
          body: JSON.stringify(body),
          signal: controller.signal,
        });
        const json = (await res.json()) as QuoteResponse;
        if (!res.ok || !json.success || !json.data) throw new Error(json.error || 'Quote failed');
        const data = json.data;
        setQuote({ data, key: quoteKey });
        const rejected = data.coupon;
        if (rejected && !rejected.ok) {
          setCouponRejected(rejected.message);
          if (readCart().couponCode === rejected.code) writeCart(setCoupon(readCart(), ''));
        }
        setQuoteFailed(false);
      } catch (err: unknown) {
        if (!(err instanceof Error && err.name === 'AbortError')) setQuoteFailed(true);
      }
    }, REQUOTE_DELAY_MS);
    return () => {
      clearTimeout(timer);
      controller.abort();
    };
  }, [quoteKey]);

  if (!cart) return <section className="cart-section section-padding"><div className="container" /></section>;
  if (cart.items.length === 0) return <EmptyCart />;

  const quoteData = quote ? quote.data : null;
  const lineFor = (variantId: string): QuoteLine | undefined =>
    quoteData ? quoteData.lines.find((l) => l.variantId === variantId) : undefined;
  const onQty = (variantId: string, qty: number) => writeCart(setQty(readCart(), variantId, qty));
  const onRemove = (variantId: string) => writeCart(removeLine(readCart(), variantId));
  const onSaveForLater = (line: QuoteLine) => {
    writeWishlist(addItem(readWishlist(), { slug: line.slug, size: line.size, color: line.color }));
    if (!hasItem(readWishlist(), line.slug)) {
      setSaveFailedFor(line.variantId);
      return;
    }
    setSaveFailedFor('');
    onRemove(line.variantId);
  };
  const applyCoupon = () => {
    setCouponRejected('');
    writeCart(setCoupon(readCart(), couponInput));
  };

  const totals = quoteData ? quoteData.totals : null;
  const grossTotal = totals ? totals.subtotal - totals.discount : 0;
  const coupon = quoteData ? quoteData.coupon : null;
  const isPending = !quote || quote.key !== quoteKey;
  const canCheckout = Boolean(quoteData && !quoteData.hasErrors && !quoteFailed && !isPending);
  const count = lineCount(cart);

  return (
    <section className="cart-section section-padding">
      <div className="container">
        <div className="row">
          <div className="col-xl-8 col-xxl-8">
            <div className="cart-item-area">
              <h2>Shopping cart items <span>({count} {count === 1 ? 'Item' : 'Items'})</span></h2>
              {quoteFailed && <p role="alert" style={ERROR_STYLE}>{QUOTE_FAILED}</p>}
              <table className="table">
                <thead>
                  <tr>
                    <th>Product Name</th>
                    <th>color</th>
                    <th>Size</th>
                    <th>Quantity</th>
                    <th>Price</th>
                  </tr>
                </thead>
                <tbody>
                  {cart.items.map((item) => (
                    <CartRow
                      key={item.variantId}
                      item={item}
                      line={lineFor(item.variantId)}
                      saveError={saveFailedFor === item.variantId ? SAVE_FAILED : ''}
                      onQty={onQty}
                      onRemove={onRemove}
                      onSaveForLater={onSaveForLater}
                    />
                  ))}
                </tbody>
              </table>
            </div>
          </div>
          <div className="col-xl-4 col-xxl-4">
            <div className="order-summary">
              <h4>Order Summary</h4>
              <ul>
                <li><span>Subtotal</span><span>{totals ? formatPrice(totals.subtotal) : '—'}</span></li>
                {totals && totals.discount > 0 && (
                  <li><span>Discount{coupon ? ` (${coupon.code})` : ''}</span><span>-{formatPrice(totals.discount)}</span></li>
                )}
                <li><span>Shipping</span><span>Calculated at checkout</span></li>
                <li><span>Tax</span><span>Calculated at checkout</span></li>
                <li><hr /></li>
                <li className="total"><span>Gross Total</span><span>{totals ? formatPrice(grossTotal) : '—'}</span></li>
                <li><hr /></li>
                <li>
                  <div className="form-group">
                    <label htmlFor="coupon">Have a coupon?</label>
                    <div className="input-group">
                      <input
                        type="text"
                        className="form-control"
                        id="coupon"
                        placeholder="Enter coupon code"
                        value={couponInput}
                        onChange={(e) => setCouponInput(e.target.value)}
                        onKeyDown={(e) => { if (e.key === 'Enter') applyCoupon(); }}
                      />
                      <button className="btn btn-secondary" type="button" onClick={applyCoupon}>Apply</button>
                    </div>
                    {(couponRejected || (coupon && coupon.ok)) && (
                      <p role="status" style={{ ...NOTE_STYLE, color: couponRejected ? '#d62828' : '#2a7a3b' }}>
                        {couponRejected || `Coupon ${coupon?.code ?? ''} applied`}
                      </p>
                    )}
                  </div>
                </li>
                <li><hr /></li>
                <li className="total"><span>Net Total</span><span>{totals ? formatPrice(grossTotal) : '—'}</span></li>
              </ul>

              {canCheckout ? (
                <Link href="/checkout" className="btn btn-primary w-100">Proceed to Checkout</Link>
              ) : (
                <a className="btn btn-primary w-100 disabled" role="link" aria-disabled="true" tabIndex={-1}>Proceed to Checkout</a>
              )}
            </div>
          </div>
        </div>
      </div>
    </section>
  );
}
