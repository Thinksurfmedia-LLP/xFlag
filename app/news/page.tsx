import type { Metadata } from 'next';
import Link from 'next/link';
import Header from '@/components/Header';
import Footer from '@/components/Footer';
import InnerPageBanner from '@/components/InnerPageBanner';
import PageIntro from '@/components/PageIntro';
import NewsCard from '@/components/news/NewsCard';
import { readPageData } from '@/lib/cms/pageStore';
import { newsPage } from '@/lib/news/newsStore';

const PER_PAGE = 12;

export async function generateMetadata(): Promise<Metadata> {
  const { seo } = await readPageData('news');
  return { title: seo.metaTitle, description: seo.metaDescription };
}

function pageHref(page: number): string {
  return page <= 1 ? '/news' : `/news?page=${page}`;
}

const PAGE_WINDOW = 2; // page links shown either side of the current page

// First, last and a window around the current page; null marks a gap ("…").
function visiblePages(page: number, totalPages: number): (number | null)[] {
  const out: (number | null)[] = [];
  for (let n = 1; n <= totalPages; n++) {
    const near = Math.abs(n - page) <= PAGE_WINDOW;
    if (n === 1 || n === totalPages || near) out.push(n);
    else if (out[out.length - 1] !== null) out.push(null);
  }
  return out;
}

function Pagination({ page, totalPages }: { page: number; totalPages: number }) {
  if (totalPages <= 1) return null;
  const pages = visiblePages(page, totalPages);
  return (
    <nav className="pagination-area news-pagination" aria-label="News pages">
      <ul className="pagination">
        <li className={`page-item${page === 1 ? ' disabled' : ''}`}>
          {page === 1
            ? <span className="page-link" aria-hidden="true"><i className="fa-solid fa-angles-left" /></span>
            : <Link className="page-link" href={pageHref(page - 1)} aria-label="Newer articles"><i className="fa-solid fa-angles-left" aria-hidden="true" /></Link>}
        </li>
        {pages.map((n, i) =>
          n === null ? (
            <li key={`gap-${i}`} className="page-item disabled" aria-hidden="true"><span className="page-link">…</span></li>
          ) : (
            <li key={n} className={`page-item${n === page ? ' active' : ''}`}>
              <Link className="page-link" href={pageHref(n)} aria-current={n === page ? 'page' : undefined}>{n}</Link>
            </li>
          )
        )}
        <li className={`page-item${page === totalPages ? ' disabled' : ''}`}>
          {page === totalPages
            ? <span className="page-link" aria-hidden="true"><i className="fa-solid fa-angles-right" /></span>
            : <Link className="page-link" href={pageHref(page + 1)} aria-label="Older articles"><i className="fa-solid fa-angles-right" aria-hidden="true" /></Link>}
        </li>
      </ul>
    </nav>
  );
}

export default async function News({ searchParams }: { searchParams: Promise<{ page?: string | string[] }> }) {
  const { page: rawPage } = await searchParams;
  const requested = Number.parseInt(Array.isArray(rawPage) ? rawPage[0] : rawPage ?? '1', 10);
  const [{ banner, intro, emptyState }, { items, page, totalPages }] = await Promise.all([
    readPageData('news'),
    newsPage(Number.isFinite(requested) ? requested : 1, PER_PAGE),
  ]);

  return (
    <div className="wrapper">
      <Header />
      <InnerPageBanner banner={banner} />
      <PageIntro intro={intro} />

      <section className="newspage-section section-padding">
        <div className="container">
          {items.length === 0 ? (
            <p className="news-empty">{emptyState.text}</p>
          ) : (
            <div className="row g-4">
              {items.map(item => (
                <div key={item.id} className="col-sm-6 col-md-4 col-xl-3">
                  <NewsCard item={item} />
                </div>
              ))}
            </div>
          )}
          <Pagination page={page} totalPages={totalPages} />
        </div>
      </section>
      <Footer />
    </div>
  );
}
