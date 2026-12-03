import type { Metadata } from 'next';
import Link from 'next/link';
import Header from '@/components/Header';
import Footer from '@/components/Footer';
import InnerPageBanner from '@/components/InnerPageBanner';
import PageIntro from '@/components/PageIntro';
import NewsCarousel from '@/components/news/NewsCarousel';
import { readPageData } from '@/lib/cms/pageStore';
import { latestNews } from '@/lib/news/newsStore';
import { safeHref, safeImageSrc } from '@/lib/cms/safeUrl';
import type { TournamentFlyer } from '@/lib/cms/pageTypes';
import './national-tournaments.css';

// Saves revalidate instantly; this only bounds how long a DB-outage
// fallback render can stay cached.
export const revalidate = 300;

const LATEST_NEWS_COUNT = 8;

export async function generateMetadata(): Promise<Metadata> {
  const { seo } = await readPageData('national-tournaments');
  return { title: seo.metaTitle, description: seo.metaDescription };
}

function FlyerCard({ flyer, eager }: { flyer: TournamentFlyer; eager: boolean }) {
  return (
    <article className="nt-flyer">
      {flyer.image && (
        // Opens the full-size flyer in the site's Fancybox lightbox.
        <a
          className="nt-flyer-image"
          href={flyer.image}
          data-fancybox="tournament-flyers"
          data-caption={flyer.title}
          aria-label={flyer.title ? `View ${flyer.title} flyer full size` : 'View flyer full size'}
        >
          <img src={flyer.image} alt={flyer.title ? `${flyer.title} flyer` : 'Tournament flyer'} width={670} height={711} loading={eager ? 'eager' : 'lazy'} />
        </a>
      )}
      {flyer.title && <h2 className="nt-flyer-title">{flyer.title}</h2>}
      {flyer.buttonLabel && (
        <Link href={safeHref(flyer.buttonLink)} className="btn btn-primary nt-flyer-btn">
          {flyer.buttonLabel}
        </Link>
      )}
    </article>
  );
}

export default async function NationalTournaments() {
  const { banner, intro, flyers, news } = await readPageData('national-tournaments');
  const visibleFlyers = flyers.enabled
    ? flyers.flyers.map(f => ({ ...f, image: safeImageSrc(f.image) })).filter(f => f.image || f.title)
    : [];
  const latest = news.enabled ? await latestNews(LATEST_NEWS_COUNT) : [];

  return (
    <div className="wrapper">
      <Header />
      <InnerPageBanner banner={banner} />
      <PageIntro intro={intro} />

      {visibleFlyers.length > 0 && (
        <section className="nt-flyers-section section-padding" aria-label="Tournament flyers">
          <div className="container">
            <div className="row g-5 justify-content-center">
              {visibleFlyers.map((flyer, i) => (
                <div key={flyer.id} className="col-md-6">
                  <FlyerCard flyer={flyer} eager={i < 2} />
                </div>
              ))}
            </div>
          </div>
        </section>
      )}

      {latest.length > 0 && (
        <NewsCarousel
          heading={news.heading}
          seeMoreLabel={news.seeMoreLabel}
          seeMoreLink={safeHref(news.seeMoreLink)}
          items={latest}
        />
      )}
      <Footer />
    </div>
  );
}
