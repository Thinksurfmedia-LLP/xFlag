import type { Metadata } from 'next';
import Link from 'next/link';
import Header from '@/components/Header';
import Footer from '@/components/Footer';
import ActivityCarousel from '@/components/store/ActivityCarousel';
import ProductCard from '@/components/store/ProductCard';
import StoreFilters from '@/components/store/StoreFilters';
import StorePagination from '@/components/store/StorePagination';
import { getStoreMeta, listStoreProducts } from '@/lib/flagmagStore';
import { hasActiveFilters, parseCatalogQuery, toSearchParams, type QueryParams } from '@/lib/store/catalogUtils';
import type { ListMeta } from '@/lib/store/types';
import '@/app/store/store.css';

const UNAVAILABLE_MESSAGE = 'The store is temporarily unavailable. Please try again shortly.';
const FIRST_PAGE: ListMeta = { total: 0, page: 1, pageCount: 1 };

export const metadata: Metadata = { title: 'Store | XFlag Store' };
export const dynamic = 'force-dynamic';

type StorePageProps = { searchParams: Promise<QueryParams> };

function isListMeta(value: unknown): value is ListMeta {
  if (typeof value !== 'object' || value === null) return false;
  const candidate = value as Partial<Record<keyof ListMeta, unknown>>;
  return typeof candidate.total === 'number'
    && typeof candidate.page === 'number'
    && typeof candidate.pageCount === 'number';
}

function listMetaOf(extra: Record<string, unknown>): ListMeta {
  return isListMeta(extra.meta) ? extra.meta : FIRST_PAGE;
}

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

export default async function StorePage({ searchParams }: StorePageProps) {
  const rawParams = await searchParams;
  const query = parseCatalogQuery(rawParams);
  const [products, meta] = await Promise.all([
    listStoreProducts(toSearchParams(rawParams)),
    getStoreMeta(),
  ]);

  if (!products.ok || !meta.ok) {
    return (
      <div className="wrapper">
        <Header />
        <StoreBanner crumb="Store" title="Our store" />
        <section className="store-list-section section-padding">
          <div className="container">
            <div className="text-center py-5"><p>{UNAVAILABLE_MESSAGE}</p></div>
          </div>
        </section>
        <Footer />
      </div>
    );
  }

  const pageMeta = listMetaOf(products.extra);
  const { categories, facets } = meta.data;
  const isCatalogEmpty = pageMeta.total === 0 && !hasActiveFilters(query);

  const results = products.data.length > 0 ? (
    <>
      <div className="product-list row g-4">
        {products.data.map((product) => (
          <div className="col-md-6 col-xl-4" key={product._id}>
            <ProductCard product={product} />
          </div>
        ))}
      </div>
      <StorePagination query={query} page={pageMeta.page} pageCount={pageMeta.pageCount} />
    </>
  ) : isCatalogEmpty ? (
    <div className="text-center py-5">
      <h4>Our store is opening soon</h4>
      <p>New XFlag gear is on the way — check back shortly.</p>
    </div>
  ) : (
    <div className="text-center py-5">
      <h4>No products match these filters</h4>
      <Link href="/store" className="btn btn-primary mt-3">Clear filters</Link>
    </div>
  );

  return (
    <div className="wrapper">
      <Header />

      <StoreBanner crumb="Store" title="Our store" />

      {!isCatalogEmpty && <ActivityCarousel categories={categories} />}

      <section className="store-list-section section-padding">
        <div className="container">
          <div className="row align-items-start">
            {isCatalogEmpty ? (
              <div className="col">{results}</div>
            ) : (
              <StoreFilters query={query} categories={categories} facets={facets}>
                {results}
              </StoreFilters>
            )}
          </div>
        </div>
      </section>

      <Footer />
    </div>
  );
}
