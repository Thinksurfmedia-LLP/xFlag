import type { Metadata } from 'next';
import { redirect } from 'next/navigation';
import Header from '@/components/Header';
import Footer from '@/components/Footer';
import CheckoutView from '@/components/store/CheckoutView';
import { getCurrentCustomer } from '@/lib/customerAuth';
import { getStoreMeta } from '@/lib/flagmagStore';
import { arrivalLabel } from '@/lib/store/catalogUtils';
import '@/app/store/store.css';

const UNAVAILABLE_MESSAGE = 'The store is temporarily unavailable. Please try again shortly.';

export const metadata: Metadata = { title: 'Checkout | XFlag Store' };
export const dynamic = 'force-dynamic';

function StoreBanner({ crumb, title }: { crumb: string; title: string }) {
  return (
    <section className="innerpage-section">
      {/* eslint-disable-next-line @next/next/no-img-element */}
      <div className="banner-area"><img src="/assets/images/store-banner1.jpg" alt="" /></div>
      <div className="container">
        <div className="breadcrumb-area">
          <h5>Home // {crumb}</h5>
          <h1>{title}</h1>
        </div>
      </div>
    </section>
  );
}

export default async function CheckoutPage() {
  const customer = await getCurrentCustomer();
  if (!customer) redirect('/account/login?next=/checkout');

  const meta = await getStoreMeta();
  const now = new Date();

  return (
    <div className="wrapper">
      <Header />
      <StoreBanner crumb="Checkout" title="Checkout" />
      {meta.ok ? (
        <CheckoutView
          customer={customer}
          methods={meta.data.settings.shippingMethods.map((method) => ({
            ...method,
            arrival: arrivalLabel(method, now),
          }))}
          giftWrap={meta.data.settings.giftWrap}
        />
      ) : (
        <section className="store-list-section section-padding">
          <div className="container">
            <div className="text-center py-5"><p>{UNAVAILABLE_MESSAGE}</p></div>
          </div>
        </section>
      )}
      <Footer />
    </div>
  );
}
