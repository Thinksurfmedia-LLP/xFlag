import Link from 'next/link';
import type { BannerSection } from '@/lib/cms/pageTypes';
import { scopeHref, type YouthScope } from '@/lib/youth';

interface InnerPageBannerProps {
  banner: BannerSection;
  // Set on the youth site so the breadcrumb Home link goes to the youth home.
  scope?: YouthScope;
}

// Breadcrumb + title banner shared by every CMS-driven inner page.
// The breadcrumb always renders; the image banner can be hidden in the CMS.
export default function InnerPageBanner({ banner, scope }: InnerPageBannerProps) {
  return (
    <>
      <div className="breadcrumb-section">
        <div className="container">
          <ul>
            <li><Link href={scopeHref('/', scope)}>Home</Link></li>
            <li>{banner.breadcrumbLabel || banner.title}</li>
          </ul>
        </div>
      </div>

      {banner.enabled && (
        <section className="inner-banner-section">
          <div className="image-area">
            <img src={banner.image || '/assets/images/about-banner.jpg'} alt="" />
          </div>
          <div className="container">
            <h1>{banner.title}</h1>
          </div>
        </section>
      )}
    </>
  );
}
