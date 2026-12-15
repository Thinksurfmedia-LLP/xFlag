import type { Metadata } from 'next';
import Header from '@/components/Header';
import Footer from '@/components/Footer';
import WishlistGrid from '@/components/store/WishlistGrid';
import '@/app/store/store.css';

export const metadata: Metadata = { title: 'My Wishlist | XFlag Store' };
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

export default function WishlistPage() {
  return (
    <div className="wrapper">
      <Header />

      <StoreBanner crumb="My Wishlist" title="My Wishlist" />

      <section className="wishlist-section section-padding">
        <div className="container">
          <div className="heading-part">
            <h2>My Wishlist</h2>
            <p>Products you&apos;ve saved for later.</p>
          </div>
          <WishlistGrid />
        </div>
      </section>

      <Footer />
    </div>
  );
}
