import type { Metadata } from 'next';
import { notFound } from 'next/navigation';
import Header from '@/components/Header';
import Footer from '@/components/Footer';
import InnerPageBanner from '@/components/InnerPageBanner';
import NewsCarousel from '@/components/news/NewsCarousel';
import { readPageData } from '@/lib/cms/pageStore';
import { renderInline, toPlainText } from '@/lib/cms/inline';
import { safeImageSrc } from '@/lib/cms/safeUrl';
import { latestNews, newsBySlug } from '@/lib/news/newsStore';
import { splitParagraphs } from '@/lib/news/newsInput';
import '@/components/news/news.css';

// Saves revalidate instantly; this only bounds how long a DB-outage
// fallback render can stay cached.
export const revalidate = 300;

const RELATED_COUNT = 8;
const DESCRIPTION_LENGTH = 160;

type Params = { params: Promise<{ slug: string }> };

export async function generateMetadata({ params }: Params): Promise<Metadata> {
  const { slug } = await params;
  const article = await newsBySlug(slug);
  if (!article) return { title: 'News | XFlag Football' };
  const description = toPlainText(article.excerpt || splitParagraphs(article.content)[0] || '').slice(0, DESCRIPTION_LENGTH);
  const image = safeImageSrc(article.image);
  return {
    title: `${article.title} | XFlag Football`,
    description,
    openGraph: { title: article.title, description, type: 'article', ...(image ? { images: [image] } : {}) },
  };
}

export default async function NewsArticle({ params }: Params) {
  const { slug } = await params;
  const article = await newsBySlug(slug);
  if (!article) notFound();

  const [{ banner }, related] = await Promise.all([readPageData('news'), latestNews(RELATED_COUNT, article.slug)]);
  const image = safeImageSrc(article.image);
  const byline = [article.date, article.author && `by ${article.author}`].filter(Boolean).join(' | ');

  return (
    <div className="wrapper">
      <Header />
      <InnerPageBanner banner={{ ...banner, breadcrumbLabel: article.title }} trail={[{ label: banner.breadcrumbLabel || 'News', href: '/news' }]} />

      <article className="news-details-section">
        <div className="container">
          {image && (
            <div className="featured-image-area">
              <img src={image} alt="" />
            </div>
          )}
          <div className="content-area">
            {byline && <div className="date"><h6>{byline}</h6></div>}
            {/* The banner holds the page's h1; without it the title is the h1. */}
            {banner.enabled ? <h2>{article.title}</h2> : <h1 className="h2">{article.title}</h1>}
            {splitParagraphs(article.content).map((p, i) => <p key={i}>{renderInline(p)}</p>)}
          </div>
        </div>
      </article>

      {related.length > 0 && (
        <NewsCarousel heading="Latest News" seeMoreLabel="See More" seeMoreLink="/news" items={related} />
      )}
      <Footer />
    </div>
  );
}
