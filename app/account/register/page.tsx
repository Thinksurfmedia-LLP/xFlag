import type { Metadata } from 'next';
import { redirect } from 'next/navigation';
import Header from '@/components/Header';
import Footer from '@/components/Footer';
import InnerPageBanner from '@/components/InnerPageBanner';
import CustomerAuthForm from '@/components/store/CustomerAuthForm';
import type { BannerSection } from '@/lib/cms/pageTypes';
import { getCurrentCustomer } from '@/lib/customerAuth';
import { safeNextPath } from '@/lib/customerInput';
import '@/app/store/store.css';

export const dynamic = 'force-dynamic';
export const metadata: Metadata = { title: 'Create account | XFlag' };

const BANNER: BannerSection = {
  enabled: true,
  title: 'Create account',
  image: '',
  breadcrumbLabel: 'Create account',
};

type PageProps = {
  searchParams: Promise<Record<string, string | string[] | undefined>>;
};

export default async function RegisterPage({ searchParams }: PageProps) {
  const sp = await searchParams;
  const next = safeNextPath(sp.next);
  const customer = await getCurrentCustomer();
  if (customer && sp.switch !== '1') redirect(next);

  return (
    <div className="wrapper">
      <Header />
      <InnerPageBanner banner={BANNER} />
      <section className="checkout-section section-padding">
        <div className="container">
          <div className="row justify-content-center">
            <div className="col-lg-6">
              <CustomerAuthForm mode="register" next={next} />
            </div>
          </div>
        </div>
      </section>
      <Footer />
    </div>
  );
}
