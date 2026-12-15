import type { Metadata } from 'next';
import Header from '@/components/Header';
import Footer from '@/components/Footer';
import CartView from '@/components/store/CartView';
import '@/app/store/store.css';

export const metadata: Metadata = { title: 'Shopping Cart | XFlag Store' };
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

export default function CartPage() {
  return (
    <div className="wrapper">
      <Header />
      <StoreBanner crumb="Cart" title="Cart" />
      <CartView />
      <Footer />
    </div>
  );
}
