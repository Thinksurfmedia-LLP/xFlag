'use client';

import { useEffect, useRef, useState, type ReactNode } from 'react';
import { useRouter } from 'next/navigation';
import PriceSlider from '@/components/store/PriceSlider';
import {
  SORT_OPTIONS,
  mergePendingPrice,
  reconcileUrl,
  recordPush,
  toggleValue,
  toQueryString,
  type CatalogQuery,
  type CatalogSort,
} from '@/lib/store/catalogUtils';
import type { StoreCategory, StoreFacets } from '@/lib/store/types';

const PRICE_DEBOUNCE_MS = 400;

type PriceBounds = { min: number | null; max: number | null };
type FilterChip = { key: string; label: string; clear: Partial<CatalogQuery> };

const priceText = (n: number | null | undefined): string => (n === null || n === undefined ? '' : String(n));

export type StoreFiltersProps = {
  /** The product grid, rendered in the right column under the active-filter chips. */
  children?: ReactNode;
  query: CatalogQuery;
  categories: StoreCategory[];
  facets: StoreFacets;
};

export default function StoreFilters({ query, categories, facets, children }: StoreFiltersProps) {
  const router = useRouter();
  const [open, setOpen] = useState(false);
  const [minText, setMinText] = useState(priceText(query.minPrice));
  const [maxText, setMaxText] = useState(priceText(query.maxPrice));
  const timer = useRef<ReturnType<typeof setTimeout> | null>(null);
  // Working query: what the user has chosen so far, ahead of the server render. Toggles
  // compute from queryRef so a fast second click builds on the first instead of the stale prop.
  const [working, setWorking] = useState<CatalogQuery>(query);
  const queryRef = useRef<CatalogQuery>(query);
  const inFlightRef = useRef<string[]>([]);
  const urlQs = toQueryString(query, { page: query.page });
  const urlQsRef = useRef(urlQs);
  const textsRef = useRef({ min: priceText(query.minPrice), max: priceText(query.maxPrice) });
  // Price values this component last pushed to the URL; a URL change to these is ours, not back/forward.
  const [pushed, setPushed] = useState<PriceBounds>({ min: query.minPrice, max: query.maxPrice });
  const [seen, setSeen] = useState<PriceBounds>({ min: query.minPrice, max: query.maxPrice });

  useEffect(() => {
    textsRef.current = { min: minText, max: maxText };
  });

  // The URL moved. Adopt it unless it is an intermediate state of pushes we still have pending.
  useEffect(() => {
    urlQsRef.current = urlQs;
    const result = reconcileUrl(inFlightRef.current, urlQs);
    inFlightRef.current = result.inFlight;
    if (result.adopt) {
      queryRef.current = query;
      setWorking(query);
    }
    // eslint-disable-next-line react-hooks/exhaustive-deps -- react only to URL changes
  }, [urlQs]);

  // Re-sync typed values only when the URL moved to something we did not push (back/forward, Clear filters).
  if (seen.min !== query.minPrice || seen.max !== query.maxPrice) {
    setSeen({ min: query.minPrice, max: query.maxPrice });
    if (seen.min !== query.minPrice && query.minPrice !== pushed.min) {
      setMinText(priceText(query.minPrice));
      setPushed((p) => ({ ...p, min: query.minPrice }));
    }
    if (seen.max !== query.maxPrice && query.maxPrice !== pushed.max) {
      setMaxText(priceText(query.maxPrice));
      setPushed((p) => ({ ...p, max: query.maxPrice }));
    }
  }

  useEffect(() => () => {
    if (timer.current !== null) clearTimeout(timer.current);
  }, []);

  // Every navigation folds in any pending price text and cancels the debounce, so nothing is dropped.
  const go = (change: Partial<CatalogQuery> = {}): void => {
    if (timer.current !== null) clearTimeout(timer.current);
    const next = mergePendingPrice(queryRef.current, textsRef.current);
    const qs = toQueryString(next, change);
    inFlightRef.current = recordPush(inFlightRef.current, qs, urlQsRef.current);
    const updated: CatalogQuery = { ...next, ...change, page: 'page' in change ? (change.page ?? 1) : 1 };
    queryRef.current = updated;
    setWorking(updated);
    setPushed({ min: next.minPrice, max: next.maxPrice });
    router.push(qs ? `/store?${qs}` : '/store', { scroll: false });
  };

  const onPrice = (which: 'min' | 'max', text: string): void => {
    if (which === 'min') setMinText(text);
    else setMaxText(text);
    if (timer.current !== null) clearTimeout(timer.current);
    timer.current = setTimeout(() => go(), PRICE_DEBOUNCE_MS);
  };

  // Public list hides empty categories, but keeps a selected one so it can be unticked.
  const chipCandidates: (FilterChip | null)[] = [
    working.tag ? { key: 'tag', label: `Tag: ${working.tag}`, clear: { tag: null } } : null,
    working.q ? { key: 'q', label: `Search: ${working.q}`, clear: { q: null } } : null,
  ];
  const chips = chipCandidates.filter((chip): chip is FilterChip => chip !== null);

  const visibleCategories = categories.filter((c) => c.activeCount > 0 || c.slug === working.category);

  return (
    <>
      <button
        type="button"
        className="btn btn-primary d-lg-none w-100 mb-3"
        aria-expanded={open}
        aria-controls="store-filters"
        onClick={() => setOpen((v) => !v)}
      >
        {open ? 'Hide filters' : 'Filters'}
      </button>
      <div
        id="store-filters"
        className={`col-12 col-lg-auto store-filter-area${open ? '' : ' d-none d-lg-block'}`}
        style={{ maxWidth: '100%' }}
      >
        <h4>Filters</h4>

        <div className="filter-wrap">
          <h5>sort</h5>
          <select
            className="form-select"
            aria-label="Sort products"
            value={working.sort}
            onChange={(e) => go({ sort: e.target.value as CatalogSort })}
          >
            {SORT_OPTIONS.map(({ value, label }) => (
              <option key={value} value={value}>{label}</option>
            ))}
          </select>
        </div>

        {visibleCategories.length > 0 && (
          <div className="filter-wrap">
            <h5>categories</h5>
            {visibleCategories.map((c) => (
              <div className="form-check" key={c.slug}>
                <input
                  className="form-check-input"
                  type="checkbox"
                  id={`cat-${c.slug}`}
                  checked={working.category === c.slug}
                  onChange={() => go({ category: queryRef.current.category === c.slug ? null : c.slug })}
                />
                <label className="form-check-label" htmlFor={`cat-${c.slug}`}>
                  {c.name} <span>({c.activeCount})</span>
                </label>
              </div>
            ))}
          </div>
        )}

        <div className="filter-wrap">
          <h5>price</h5>
          <div className="price-filter">
            <PriceSlider minText={minText} maxText={maxText} maxPrice={facets.maxPrice} onChange={onPrice} />
            <div className="price-input">
              <div className="field">
                <span>$</span>
                <input
                  type="number"
                  className="input-min"
                  min="0"
                  max={facets.maxPrice}
                  placeholder="0"
                  aria-label="Minimum price"
                  value={minText}
                  onChange={(e) => onPrice('min', e.target.value)}
                />
              </div>
              <div className="separator">-</div>
              <div className="field">
                <span>$</span>
                <input
                  type="number"
                  className="input-max"
                  min="0"
                  max={facets.maxPrice}
                  placeholder={String(facets.maxPrice)}
                  aria-label="Maximum price"
                  value={maxText}
                  onChange={(e) => onPrice('max', e.target.value)}
                />
              </div>
            </div>
          </div>
        </div>

        {facets.colors.length > 0 && (
          <div className="filter-wrap color-filter">
            <h5>Color</h5>
            {facets.colors.map((c, i) => (
              <div className="form-check" key={c.name}>
                <input
                  className="form-check-input"
                  type="checkbox"
                  id={`color-${i}`}
                  checked={working.colors.includes(c.name)}
                  onChange={() => go({ colors: toggleValue(queryRef.current.colors, c.name) })}
                />
                <label className="form-check-label" htmlFor={`color-${i}`}>
                  <span style={{ background: c.hex || '#888' }}></span> {c.name}
                </label>
              </div>
            ))}
          </div>
        )}

        {facets.sizes.length > 0 && (
          <div className="filter-wrap">
            <h5>Size</h5>
            {facets.sizes.map((s, i) => (
              <div className="form-check" key={s}>
                <input
                  className="form-check-input"
                  type="checkbox"
                  id={`size-${i}`}
                  checked={working.sizes.includes(s)}
                  onChange={() => go({ sizes: toggleValue(queryRef.current.sizes, s) })}
                />
                <label className="form-check-label" htmlFor={`size-${i}`}>{s}</label>
              </div>
            ))}
          </div>
        )}
      </div>
      <div className="col">
        {chips.length > 0 && (
          <ul className="tag active-filters" aria-label="Active filters"
            style={{ display: 'flex', flexWrap: 'wrap', gap: 10, listStyle: 'none', margin: '0 0 20px', padding: 0 }}>
            {chips.map((chip) => (
              <li key={chip.key} style={{ display: 'inline-flex', alignItems: 'center', gap: 8, textTransform: 'uppercase', fontSize: '0.875rem', fontWeight: 300, color: '#fff', border: '1px solid rgba(255,255,255,0.4)', borderRadius: 36, padding: '4px 6px 4px 14px' }}>
                {chip.label}
                <button type="button" aria-label={`Remove filter ${chip.label}`} onClick={() => go(chip.clear)}
                  style={{ border: 0, background: 'transparent', color: '#F13B26', fontSize: 18, lineHeight: 1, padding: '0 6px', cursor: 'pointer' }}>
                  &times;
                </button>
              </li>
            ))}
          </ul>
        )}
        {children}
      </div>
    </>
  );
}
