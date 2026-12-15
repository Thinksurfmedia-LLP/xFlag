import type { Metadata } from 'next';
import Link from 'next/link';
import { notFound, redirect } from 'next/navigation';
import Header from '@/components/Header';
import Footer from '@/components/Footer';
import { formatPrice } from '@/lib/store/catalogUtils';
import { getCurrentCustomer } from '@/lib/customerAuth';
import { getCustomerOrder } from '@/lib/flagmagStore';
import { clientReply } from '@/lib/store/checkoutRules';
import { paymentNoticeKind } from '@/lib/store/paymentNotice';
import { listUnconfirmedPayments, retryWithin, type UnconfirmedPayment } from '@/lib/store/storePayments';
import type { CustomerOrderDetail, CustomerSession, OrderItemView, OrderTotals } from '@/lib/store/types';
import '@/app/store/store.css';

export const dynamic = 'force-dynamic';
export const metadata: Metadata = { title: 'Your Order | XFlag' };

const HEX_ID_RE = /^[a-f0-9]{24}$/i;
const RETRY_LIMIT = 1;
const FALLBACK_IMAGE = '/assets/images/product1.jpg';
const NOTE_STYLE = { fontSize: 13, margin: '6px 0 0' };
const CELL_STYLE = { borderBottom: 0, paddingTop: 0 };
// style.css paints every link var(--bs-dark), which vanishes on the dark cart table.
const NAME_LINK_STYLE = { color: 'inherit' };
const BLOCK_STYLE = { marginTop: 24 };

const money = (n: number): string => `$${(Number.isFinite(n) ? n : 0).toFixed(2)}`;

type PageProps = {
  params: Promise<{ id: string }>;
};

function OrderLine({ line }: { line: OrderItemView }) {
  return (
    <>
      <tr>
        <td>
          <div className="image-area">
            {/* eslint-disable-next-line @next/next/no-img-element */}
            <img src={line.image || FALLBACK_IMAGE} alt={line.name} />
          </div>
          <div className="cnt-area">
            <h4>
              {line.slug ? (
                <Link href={`/store/${line.slug}`} style={NAME_LINK_STYLE}>{line.name}</Link>
              ) : (
                line.name
              )}
            </h4>
          </div>
        </td>
        <td>{line.color}</td>
        <td>{line.size}</td>
        <td>{line.qty}</td>
        <td>{money(line.unitPrice * line.qty)}</td>
      </tr>
      {line.backorderedQty > 0 && (
        <tr>
          <td colSpan={5} style={CELL_STYLE}>
            <p style={NOTE_STYLE}>{line.backorderedQty} on back-order — ships when restocked</p>
          </td>
        </tr>
      )}
    </>
  );
}

function Destination({ order }: { order: CustomerOrderDetail }) {
  const { fulfillment } = order;
  if (fulfillment.type === 'pickup' && fulfillment.pickup) {
    const { city, state } = fulfillment.pickup;
    return <p>Pickup in {city}, {state} — Pickup details will be emailed to you.</p>;
  }
  const a = fulfillment.address;
  if (!a) return null;
  const streetLine = [a.houseNo, a.street].filter(Boolean).join(' ');
  return (
    <p>
      {a.fullAddress}<br />
      {streetLine && <>{streetLine}<br /></>}
      {a.city}, {a.state} {a.zip}<br />
      {a.country || 'United States'}
    </p>
  );
}

function Totals({ totals }: { totals: OrderTotals }) {
  return (
    <ul>
      <li><span>Subtotal</span><span>{money(totals.subtotal)}</span></li>
      {totals.discount > 0 && <li><span>Discount</span><span>-{money(totals.discount)}</span></li>}
      {totals.giftWrap > 0 && <li><span>Gift wrap</span><span>{money(totals.giftWrap)}</span></li>}
      <li><span>Shipping</span><span>{money(totals.shipping)}</span></li>
      <li><span>Tax</span><span>{money(totals.tax)}</span></li>
      <li><hr /></li>
      <li className="total"><span>Total</span><span>{money(totals.total)}</span></li>
    </ul>
  );
}

function Tracking({ order }: { order: CustomerOrderDetail }) {
  const tracking = order.fulfillment.tracking;
  if (!tracking) return null;
  return (
    <div style={BLOCK_STYLE}>
      <h4>Tracking</h4>
      <p>
        {tracking.carrier && <>Carrier: {tracking.carrier}<br /></>}
        {tracking.number && <>Tracking number: {tracking.number}<br /></>}
        {tracking.url && (
          <a href={tracking.url} target="_blank" rel="noopener noreferrer">Track your package</a>
        )}
      </p>
    </div>
  );
}

function PaymentNote({ payment }: { payment: UnconfirmedPayment }) {
  const amount = formatPrice(payment.amount);
  switch (paymentNoticeKind(payment.status)) {
    case 'refund':
      return (
        <p>
          Payment received for {payment.number} ({amount}). We couldn&apos;t place this order and will refund you.
        </p>
      );
    case 'reply':
      return <p>Order {payment.number} ({amount}). {clientReply(payment.status).error ?? ''}</p>;
    case 'finalising':
      return (
        <p>
          Payment received for {payment.number} ({amount}). We&apos;re finalising your order and it will appear here shortly.
        </p>
      );
  }
}

function PaymentPendingPanel({ payment }: { payment: UnconfirmedPayment }) {
  return (
    <section className="cart-section section-padding">
      <div className="container">
        <div className="cart-item-area">
          <h2>Payment received — finalising</h2>
          <PaymentNote payment={payment} />
          <Link href="/store/orders" className="btn btn-primary">Back to my orders</Link>
        </div>
      </div>
    </section>
  );
}

type OrderPanelProps = {
  order: CustomerOrderDetail;
  /** Set when PayPal has taken the money but FlagMag has not yet confirmed the order. */
  payment: UnconfirmedPayment | null;
};

function OrderPanel({ order, payment }: OrderPanelProps) {
  const hasBackorder = order.items.some((l) => l.backorderedQty > 0);
  const { contact } = order;
  return (
    <section className="cart-section section-padding">
      <div className="container">
        <div className="row">
          <div className="col-xl-8 col-xxl-8">
            <div className="cart-item-area">
              <h2>Order {order.number} <span>({order.statusLabel})</span></h2>
              {order.status === 'pending_payment' && (payment
                ? <PaymentNote payment={payment} />
                : <p>We haven&apos;t received the payment for this order yet.</p>)}
              {hasBackorder && <p>Some items are on back-order and will ship when restocked.</p>}
              <table className="table">
                <thead>
                  <tr>
                    <th>Product Name</th>
                    <th>Color</th>
                    <th>Size</th>
                    <th>Quantity</th>
                    <th>Price</th>
                  </tr>
                </thead>
                <tbody>
                  {order.items.map((line) => (
                    <OrderLine key={line.variantId} line={line} />
                  ))}
                </tbody>
              </table>
              <div style={BLOCK_STYLE}>
                <h4>{order.fulfillment.type === 'pickup' ? 'Pickup' : 'Delivery address'}</h4>
                <p>Method: {order.fulfillment.methodName}</p>
                <Destination order={order} />
              </div>
              <Tracking order={order} />
              <div style={BLOCK_STYLE}>
                <h4>Contact</h4>
                <p>{contact.name}<br />{contact.phone}<br />{contact.email}</p>
              </div>
            </div>
          </div>
          <div className="col-xl-4 col-xxl-4">
            <div className="order-summary">
              <h4>Order Summary</h4>
              <Totals totals={order.totals} />
              <Link href="/store" className="btn btn-primary w-100">Continue shopping</Link>
            </div>
          </div>
        </div>
      </div>
    </section>
  );
}

function LoadErrorPanel() {
  return (
    <section className="cart-section section-padding">
      <div className="container">
        <div className="cart-item-area">
          <h2>We couldn&apos;t load this order</h2>
          <p>Please refresh the page in a moment.</p>
          <Link href="/store/orders" className="btn btn-primary">Back to my orders</Link>
        </div>
      </div>
    </section>
  );
}

/** Unconfirmed payments are used only to pick a panel; a DB hiccup should fall through to 404. */
async function findUnconfirmed(customerId: string, orderId: string): Promise<UnconfirmedPayment | null> {
  try {
    const rows = await listUnconfirmedPayments(customerId);
    return rows.find((row) => row.flagmagOrderId === orderId) ?? null;
  } catch (err) {
    console.error('[store-order] listUnconfirmedPayments failed', err);
    return null;
  }
}

async function renderOrder(customer: CustomerSession, id: string) {
  await retryWithin({ customerId: customer.id, flagmagOrderId: id, limit: RETRY_LIMIT });
  const result = await getCustomerOrder(customer.id, id);
  if (result.ok) {
    // A pending order can already be paid: FlagMag only confirms it after xFlag's confirm call lands.
    const payment = result.data.status === 'pending_payment' ? await findUnconfirmed(customer.id, id) : null;
    return <OrderPanel order={result.data} payment={payment} />;
  }
  if (result.status !== 404) return <LoadErrorPanel />;

  const pending = await findUnconfirmed(customer.id, id);
  if (pending) return <PaymentPendingPanel payment={pending} />;
  notFound();
}

export default async function OrderConfirmationPage({ params }: PageProps) {
  const { id } = await params;
  if (!HEX_ID_RE.test(id)) notFound();

  const customer = await getCurrentCustomer();
  if (!customer) redirect(`/account/login?next=/store/order/${id}`);

  const body = await renderOrder(customer, id);

  return (
    <div className="wrapper">
      <Header />
      {body}
      <Footer />
    </div>
  );
}
