'use client';

import { useEffect, useRef, useState } from 'react';
import Script from 'next/script';
import type { CheckoutInput } from '@/lib/store/types';

const JSON_HEADERS = { 'Content-Type': 'application/json' };
const START_FAILED = 'Could not start the payment. Please try again.';
const CAPTURE_FAILED = "Payment couldn't be confirmed — please contact us";
const SDK_FAILED = "PayPal couldn't be loaded. Please check your connection or disable content blockers, then reload the page.";
const RENDER_FAILED = 'The PayPal buttons couldn\'t be shown. Please reload the page and try again.';
const DECLINED = 'Your payment was declined — please try another payment method.';
const UNCONFIRMED_LOCKED = "Payment couldn't be confirmed — check My Orders or contact us before trying again";
// Codes after which the buyer must not start or retry a payment (money may be taken or on its way).
const SHOW_LOCK_CODES: readonly string[] = [
  'amount_mismatch',
  'needs_refund',
  'payment_unconfirmed',
  'in_progress',
  'finalising',
  'payment_in_progress',
];

export type PaidResult = { orderId: string; pending: boolean; message: string };

export interface StorePayPalButtonsProps {
  getBody: () => CheckoutInput;
  onPaid: (result: PaidResult) => void;
  onError: (message: string) => void;
  onLocked: (message: string) => void;
}

type ApiJson = { success?: boolean; data?: { orderId: string; paypalOrderId: string }; error?: string; code?: string } | null;

type PayPalActions = { orderID: string };
type PayPalButtonsInstance = { render: (el: HTMLElement) => Promise<void>; close?: () => void };
type PayPalButtonsOptions = {
  style: { layout: string; color: string; shape: string; label: string };
  createOrder: () => Promise<string>;
  onApprove: (data: PayPalActions) => Promise<void>;
  onCancel: () => void;
  onError: () => void;
};
type PayPalNs = { Buttons: (options: PayPalButtonsOptions) => PayPalButtonsInstance };

interface PostResult {
  status: number;
  ok: boolean;
  json: ApiJson;
}

async function postJson(url: string, body: unknown): Promise<PostResult> {
  const res = await fetch(url, { method: 'POST', headers: JSON_HEADERS, body: JSON.stringify(body) });
  let json: ApiJson = null;
  try {
    json = (await res.json()) as ApiJson;
  } catch {
    json = null;
  }
  return { status: res.status, ok: res.ok, json };
}

/** Best effort: give back the stock hold for an order the buyer abandoned or that failed. */
function releaseOrderQuietly(orderId: string): void {
  if (!orderId) return;
  postJson(`/api/store/orders/${orderId}/release`, {}).catch(() => undefined);
}

function getPayPal(): PayPalNs | undefined {
  return (window as unknown as { paypal?: PayPalNs }).paypal;
}

/**
 * PayPal Buttons for the store order. Mounted by the parent only while the form is valid, so the
 * widget re-renders only when validity flips. Everything the buttons need at click time is read
 * through refs, so createOrder always posts the current form state.
 *
 * getBody() -> checkout request body; onPaid({ orderId, pending, message }); onError(message);
 * onLocked(message): the payment must not be retried (amount mismatch / needs refund / unconfirmed capture,
 * any 5xx or a failed capture request) — the parent hides the buttons.
 * A decline (402) or a sold-out or replaced checkout (409) goes to onError: the cart is kept and the buttons stay usable.
 */
export default function StorePayPalButtons({ getBody, onPaid, onError, onLocked }: StorePayPalButtonsProps) {
  const containerRef = useRef<HTMLDivElement | null>(null);
  const [sdkReady, setSdkReady] = useState(false);
  const clientId = process.env.NEXT_PUBLIC_PAYPAL_CLIENT_ID;

  const propsRef = useRef({ getBody, onPaid, onError, onLocked });
  useEffect(() => {
    propsRef.current = { getBody, onPaid, onError, onLocked };
  });
  const orderIdRef = useRef('');
  const reportedRef = useRef(false);

  useEffect(() => {
    const paypal = getPayPal();
    if (!sdkReady || !paypal || !containerRef.current) return undefined;
    const container = containerRef.current;
    container.innerHTML = '';

    const report = (message: string) => {
      reportedRef.current = true;
      propsRef.current.onError(message);
    };
    const lockPayment = (message: string) => {
      reportedRef.current = true;
      propsRef.current.onLocked(message);
    };

    const buttons = paypal.Buttons({
      style: { layout: 'vertical', color: 'gold', shape: 'pill', label: 'pay' },
      createOrder: async () => {
        reportedRef.current = false;
        orderIdRef.current = '';
        propsRef.current.onError('');
        const { ok, json } = await postJson('/api/store/checkout', propsRef.current.getBody());
        if (!ok || !json || !json.success || !json.data) {
          const message = (json && json.error) || START_FAILED;
          // Server refused a new checkout for this same cart (an earlier payment is still settling).
          // No money is taken by this refusal, so show the server's message and keep the buttons usable.
          report(message);
          throw new Error(message);
        }
        orderIdRef.current = json.data.orderId;
        return json.data.paypalOrderId;
      },
      onApprove: async (data: PayPalActions) => {
        const orderId = orderIdRef.current;
        try {
          const { status, ok, json } = await postJson(`/api/store/orders/${orderId}/capture`, { paypalOrderId: data.orderID });
          if (ok || status === 202) {
            // 200 = placed; 202 = paid but still being finalised (the parent clears the cart either way).
            propsRef.current.onPaid({ orderId, pending: status === 202, message: status === 202 ? (json?.error || '') : '' });
            return;
          }
          const message = (json && json.error) || (status === 402 ? DECLINED : CAPTURE_FAILED);
          const code = json?.code;
          // 5xx or payment_unconfirmed: money may have been taken, so the buttons must not offer a second payment.
          if (status >= 500 || (code && SHOW_LOCK_CODES.includes(code))) {
            const isKnownLock = code === 'amount_mismatch' || code === 'needs_refund';
            lockPayment(isKnownLock ? message : UNCONFIRMED_LOCKED);
            return;
          }
          // 402 (declined), 409 (sold out / replaced / in progress) and other 4xx: show why;
          // the cart stays and the buyer can try again.
          report(message);
        } catch {
          // The capture request failed in transit, so the result is unknown: lock rather than allow a retry.
          lockPayment(UNCONFIRMED_LOCKED);
        }
      },
      onCancel: () => {
        releaseOrderQuietly(orderIdRef.current);
      },
      onError: () => {
        // createOrder/onApprove already showed a specific message; don't overwrite it.
        releaseOrderQuietly(orderIdRef.current);
        if (!reportedRef.current) report('PayPal ran into a problem. Please try again.');
      },
    });

    let closed = false;
    // render() returns a promise that rejects (or may throw) when the buttons can't be shown.
    (async () => buttons.render(container))().catch(() => {
      if (!closed) report(RENDER_FAILED);
    });
    return () => {
      closed = true;
      buttons.close?.();
    };
  }, [sdkReady]);

  if (!clientId) {
    return <p role="alert" style={{ color: '#d62828', fontSize: 14 }}>Payments aren&apos;t configured yet. Please contact us.</p>;
  }

  return (
    <div>
      <Script
        src={`https://www.paypal.com/sdk/js?client-id=${encodeURIComponent(clientId)}&currency=USD`}
        strategy="afterInteractive"
        // onReady (unlike onLoad) also fires on a remount after the SDK is already on the page.
        onReady={() => setSdkReady(true)}
        // Without this a blocked or failed SDK leaves the buyer with no pay button and no message.
        onError={() => propsRef.current.onError(SDK_FAILED)}
      />
      <div ref={containerRef} />
    </div>
  );
}
