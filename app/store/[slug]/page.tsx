import type { Metadata } from 'next';
import Link from 'next/link';
import { notFound } from 'next/navigation';
import Header from '@/components/Header';
import Footer from '@/components/Footer';
import ProductAccordion from '@/components/store/ProductAccordion';
import ProductCard from '@/components/store/ProductCard';
import ProductDetailView from '@/components/store/ProductDetailView';
import type { ProductOptionsSettings } from '@/components/store/ProductOptions';
import ProductReviews from '@/components/store/ProductReviews';
import StarRating from '@/components/store/StarRating';
import { getStoreMeta, getStoreProduct } from '@/lib/flagmagStore';
import {
  cardSubtitle,
  discountPercent,
  formatPrice,
  initialSelection,
  isNewProduct,
  type QueryParams,
} from '@/lib/store/catalogUtils';
import type { StoreCategoryRef, StoreProduct } from '@/lib/store/types';
import '@/app/store/store.css';

const RELATED_LIMIT = 4;
const SEP = '//';
const UNAVAILABLE_MESSAGE = 'The store is temporarily unavailable. Please try again shortly.';
const NO_SETTINGS: ProductOptionsSettings = { refundPolicy: '', sizeGuideText: '', sizeGuideImage: '' };

export const dynamic = 'force-dynamic';

type ProductRouteParams = { params: Promise<{ slug: string }> };
type ProductPageProps = ProductRouteParams & { searchParams: Promise<QueryParams> };

export async function generateMetadata({ params }: ProductRouteParams): Promise<Metadata> {
  const { slug } = await params;
  const result = await getStoreProduct(slug);
  if (!result.ok) {
    return { title: result.status === 404 ? 'Product not found | XFlag Store' : 'XFlag Store' };
  }
  const { product } = result.data;
  return {
    title: `${product.name} | XFlag Store`,
    description: product.shortDescription || undefined,
  };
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

function TagList({ category, tags }: { category: StoreCategoryRef | null; tags: string[] }) {
  const list = tags.filter((tag) => tag.length > 0);
  if (!category && list.length === 0) return null;
  return (
    <ul className="tag">
      {category && (
        <li><Link href={`/store?category=${encodeURIComponent(category.slug)}`}>{category.name}</Link></li>
      )}
      {list.map((tag) => (
        <li key={tag}><Link href={`/store?tag=${encodeURIComponent(tag)}`}>{tag}</Link></li>
      ))}
    </ul>
  );
}

function ProductIntro({ product }: { product: StoreProduct }) {
  const percent = discountPercent(product.price, product.compareAtPrice);
  const compareAt = product.compareAtPrice;
  const subtitle = cardSubtitle(product);
  return (
    <>
      {isNewProduct(product) && (
        // eslint-disable-next-line @next/next/no-img-element
        <h6><img src="/assets/images/icon-hot.png" alt="" /> New</h6>
      )}
      <h2>{product.name}</h2>
      {subtitle && <h4>{subtitle}</h4>}
      <div className="row justify-content-between align-items-center">
        <div className="col-auto">
          <h3 style={{ display: 'inline-block', marginRight: 10 }}>{formatPrice(product.price)}</h3>
          {percent !== null && compareAt !== null && (
            <span className="price">
              <bdi style={{ marginRight: 8 }}><s>{formatPrice(compareAt)}</s></bdi>
              <bdo>({percent}% OFF)</bdo>
            </span>
          )}
        </div>
        <div className="col-auto">
          <StarRating
            value={product.ratingAvg || 0}
            label={product.ratingCount ? undefined : 'No ratings yet'}
          />
        </div>
      </div>
    </>
  );
}

function ProductBreadcrumb({ category, name }: { category: StoreCategoryRef | null; name: string }) {
  return (
    <div className="breadcrumb">
      <Link href="/">Home</Link> <span>{SEP}</span> <Link href="/store">Store</Link>
      {category && (
        <>
          {' '}<span>{SEP}</span>{' '}
          <Link href={`/store?category=${encodeURIComponent(category.slug)}`}>{category.name}</Link>
        </>
      )}
      {' '}<span>{SEP}</span> {name}
    </div>
  );
}

export default async function ProductPage({ params, searchParams }: ProductPageProps) {
  const { slug } = await params;
  const [result, meta, query] = await Promise.all([
    getStoreProduct(slug),
    getStoreMeta(),
    searchParams,
  ]);

  if (!result.ok && result.status === 404) notFound();

  if (!result.ok) {
    return (
      <div className="wrapper">
        <Header />
        <StoreBanner crumb="Store" title="Our store" />
        <section className="store-details-section section-padding">
          <div className="container">
            <div className="text-center py-5"><p>{UNAVAILABLE_MESSAGE}</p></div>
          </div>
        </section>
        <Footer />
      </div>
    );
  }

  const { product, related } = result.data;
  const settings = meta.ok ? meta.data.settings : NO_SETTINGS;
  const initial = initialSelection(product.variants, query);
  const relatedItems = related.slice(0, RELATED_LIMIT);

  return (
    <div className="wrapper">
      <Header />

      <section className="store-details-section section-padding">
        <div className="container">
          <div className="row">
            <div className="col-12">
              <ProductBreadcrumb category={product.category} name={product.name} />
            </div>
            <ProductDetailView
              product={product}
              initial={initial}
              settings={settings}
              tags={<TagList category={product.category} tags={product.tags} />}
              intro={<ProductIntro product={product} />}
            >
              {(product.highlight || product.description) && (
                <div className="description-area">
                  {product.highlight && <h5>{product.highlight}</h5>}
                  {product.description && <p style={{ whiteSpace: 'pre-line' }}>{product.description}</p>}
                </div>
              )}
              <ProductAccordion
                details={product.details}
                specsCare={product.specsCare}
                refundPolicy={settings.refundPolicy}
              />
            </ProductDetailView>
          </div>

          <ProductReviews slug={product.slug} />
        </div>
      </section>

      {relatedItems.length > 0 && (
        <section className="related-product-section store-list-section section-padding-bottom">
          <div className="container">
            <div className="heading-area text-center"><h2>Related Products</h2></div>
            <div className="row product-list">
              {relatedItems.map((item) => (
                <div className="col-md-6 col-lg-4 col-xl-3" key={item._id}>
                  <ProductCard product={item} />
                </div>
              ))}
            </div>
          </div>
        </section>
      )}

      <Footer />
    </div>
  );
}
