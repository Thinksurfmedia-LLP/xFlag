import type { Metadata } from 'next';
import Link from 'next/link';
import { redirect } from 'next/navigation';
import Header from '@/components/Header';
import Footer from '@/components/Footer';
import { formatPrice } from '@/lib/store/catalogUtils';
import { getCurrentCustomer } from '@/lib/customerAuth';
import { listCustomerOrders } from '@/lib/flagmagStore';
import { clientReply } from '@/lib/store/checkoutRules';
import { paymentNoticeKind } from '@/lib/store/paymentNotice';
import { listUnconfirmedPayments, retryWithin, type UnconfirmedPayment } from '@/lib/store/storePayments';
import type { CustomerOrderSummary, CustomerSession } from '@/lib/store/types';
import '@/app/store/store.css';

export const dynamic = 'force-dynamic';
export const metadata: Metadata = { title: 'My Orders | XFlag' };

const RETRY_LIMIT = 5;

const dateFormat = new Intl.DateTimeFormat('en-US', {
  dateStyle: 'medium',
  timeZone: 'America/New_York',
});

type OrderRow = {
  id: string;
  number: string;
  date: string;
  items: number;
  total: string;
  status: string;
};

function toRow(order: CustomerOrderSummary): OrderRow {
  return {
    id: order.id,
    number: order.number,
    date: dateFormat.format(new Date(order.createdAt)),
    items: order.itemCount,
    total: formatPrice(order.total),
    status: order.statusLabel,
  };
}

function unconfirmedNotice(payment: UnconfirmedPayment): string {
  const amount = formatPrice(payment.amount);
  switch (paymentNoticeKind(payment.status)) {
    case 'refund':
      return `Payment received for ${payment.number} (${amount}) — we couldn't place this order and will refund you.`;
    case 'reply':
      return `Order ${payment.number} (${amount}). ${clientReply(payment.status).error ?? ''}`;
    case 'finalising':
      return `Payment received for ${payment.number} (${amount}) — we're finalising your order.`;
  }
}

/** Unconfirmed payments are a nice-to-have on this page; a DB hiccup must not break it. */
async function loadUnconfirmed(customerId: string): Promise<UnconfirmedPayment[]> {
  try {
    return await listUnconfirmedPayments(customerId);
  } catch (err) {
    console.error('[store-orders] listUnconfirmedPayments failed', err);
    return [];
  }
}

function OrdersTable({ orders }: { orders: OrderRow[] }) {
  return (
    <table className="my-orders-table">
      <thead>
        <tr>
          <th>Order</th>
          <th>Date</th>
          <th>Items</th>
          <th>Total</th>
          <th>Status</th>
          <th><span className="visually-hidden">Actions</span></th>
        </tr>
      </thead>
      <tbody>
        {orders.map((o) => (
          <tr key={o.id}>
            <td><Link href={`/store/order/${o.id}`} className="my-orders-link my-orders-number">{o.number}</Link></td>
            <td>{o.date}</td>
            <td>{o.items}</td>
            <td>{o.total}</td>
            <td>{o.status}</td>
            <td><Link href={`/store/order/${o.id}`} className="my-orders-link">View</Link></td>
          </tr>
        ))}
      </tbody>
    </table>
  );
}

function OrderCards({ orders }: { orders: OrderRow[] }) {
  return (
    <div className="my-orders-cards">
      {orders.map((o) => (
        <div key={o.id} className="my-orders-card">
          <div className="my-orders-cardRow">
            <Link href={`/store/order/${o.id}`} className="my-orders-link my-orders-number">{o.number}</Link>
            <span>{o.date}</span>
          </div>
          <div className="my-orders-cardRow"><span className="my-orders-cardLabel">Items</span><span>{o.items}</span></div>
          <div className="my-orders-cardRow"><span className="my-orders-cardLabel">Total</span><span>{o.total}</span></div>
          <div className="my-orders-cardRow"><span className="my-orders-cardLabel">Status</span><span>{o.status}</span></div>
          <div className="my-orders-cardRow"><Link href={`/store/order/${o.id}`} className="my-orders-link">View</Link></div>
        </div>
      ))}
    </div>
  );
}

function OrdersBody({ orders }: { orders: OrderRow[] }) {
  if (orders.length === 0) {
    return (
      <div className="my-orders-empty">
        <p>You haven&apos;t placed any orders yet.</p>
        <Link href="/store" className="btn btn-primary">Visit the store</Link>
      </div>
    );
  }
  return (
    <>
      <OrdersTable orders={orders} />
      <OrderCards orders={orders} />
    </>
  );
}

async function loadPage(customer: CustomerSession) {
  await retryWithin({ customerId: customer.id, limit: RETRY_LIMIT });
  const [ordersResult, unconfirmed] = await Promise.all([
    listCustomerOrders(customer.id),
    loadUnconfirmed(customer.id),
  ]);
  return { ordersResult, unconfirmed };
}

export default async function MyOrdersPage() {
  const customer = await getCurrentCustomer();
  if (!customer) redirect('/account/login?next=/store/orders');

  const { ordersResult, unconfirmed } = await loadPage(customer);

  return (
    <div className="wrapper">
      <Header />
      <section className="wishlist-section section-padding">
        <div className="container">
          <div className="heading-part">
            <h2>My Orders</h2>
            <p>Your XFlag store orders.</p>
          </div>
          {unconfirmed.map((payment) => (
            <div key={payment.flagmagOrderId} className="alert alert-info" role="status">
              {unconfirmedNotice(payment)}
            </div>
          ))}
          {ordersResult.ok ? (
            <OrdersBody orders={ordersResult.data.map(toRow)} />
          ) : (
            <div className="my-orders-empty">
              <p>We couldn&apos;t load your orders right now. Please refresh in a moment.</p>
            </div>
          )}
        </div>
      </section>
      <Footer />
    </div>
  );
}
