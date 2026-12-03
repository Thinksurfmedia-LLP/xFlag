import Link from 'next/link';
import type { BannerSection } from '@/lib/cms/pageTypes';
import { scopeHref, type YouthScope } from '@/lib/youth';

interface InnerPageBannerProps {
  banner: BannerSection;
  // Set on the youth site so the breadcrumb Home link goes to the youth home.
  scope?: YouthScope;
  // Extra crumbs between Home and the current page, e.g. News on an article.
  trail?: { label: string; href: string }[];
}

// Breadcrumb + title banner shared by every CMS-driven inner page.
// The breadcrumb always renders; the image banner can be hidden in the CMS.
export default function InnerPageBanner({ banner, scope, trail = [] }: InnerPageBannerProps) {
  return (
    <>
      <div className="breadcrumb-section">
        <div className="container">
          <ul>
            <li><Link href={scopeHref('/', scope)}>Home</Link></li>
            {trail.map(crumb => (
              <li key={crumb.href}><Link href={scopeHref(crumb.href, scope)}>{crumb.label}</Link></li>
            ))}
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
