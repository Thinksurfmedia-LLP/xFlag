'use client';

import { useEffect, useRef, useState } from 'react';
import type { CSSProperties, ReactNode } from 'react';
import Link from 'next/link';
import StarRating from '@/components/store/StarRating';
import { REVIEW_TOPICS, markerOffset, markerPercent } from '@/lib/store/catalogUtils';
import type { ListMeta, ReviewItem, ReviewSummary, ReviewViewer, ReviewsPage } from '@/lib/store/types';

type ReviewSort = 'newest' | 'highest' | 'lowest';
type ReviewsPayload = ReviewsPage & { viewer: ReviewViewer };
type ReviewsResponse = { success: boolean; error?: string; data?: ReviewsPayload; meta?: ListMeta };

const STAR_ROWS: readonly number[] = [5, 4, 3, 2, 1];
const COMFORT_LABELS: readonly string[] = ['Uncomfortable', 'Average', 'Very Comfortable'];
const FIT_LABELS: readonly string[] = ['Too small', 'true to Size', 'Too Large'];
const SORTS: readonly { label: string; value: ReviewSort }[] = [
  { label: 'Most Relevant', value: 'newest' },
  { label: 'Most Recent', value: 'newest' },
  { label: 'Highest Rated', value: 'highest' },
  { label: 'Lowest Rated', value: 'lowest' },
];
const COMING_SOON = 'Reviews from XFlag store customers are coming soon.';
const NO_REVIEWS = 'No reviews yet';
const NO_RATINGS_LABEL = 'No ratings yet';
const NO_MATCHES = 'No reviews match your filters.';
const LOAD_ERROR = 'Could not load reviews';
const INERT_STYLE: CSSProperties = { opacity: 0.5, cursor: 'default' };
const ACTIVE_TAG_STYLE: CSSProperties = { backgroundColor: '#F13B26' };
const MARKER_STYLE: CSSProperties = { position: 'absolute', top: 0, transform: 'translateX(-50%)', pointerEvents: 'none', zIndex: 1 };
const EMPTY_VIEWER: ReviewViewer = { loggedIn: false, eligible: false, alreadyReviewed: false, isAdmin: false, displayName: '' };
const EMPTY_SUMMARY: ReviewSummary = {
  count: 0,
  avg: 0,
  recommendPct: 0,
  histogram: { 5: 0, 4: 0, 3: 0, 2: 0, 1: 0 },
  comfortAvg: null,
  fitAvg: null,
};

const dateFormat = new Intl.DateTimeFormat('en-US', { year: 'numeric', month: 'short', day: 'numeric' });
const formatDate = (value: string): string => {
  const d = new Date(value);
  return Number.isNaN(d.getTime()) ? '' : dateFormat.format(d);
};
const isAbortError = (err: unknown): boolean => err instanceof Error && err.name === 'AbortError';

/** Centers (px from the group's left edge) of the template's three point markers. */
const measurePoints = (group: HTMLElement): number[] => {
  const left = group.getBoundingClientRect().left;
  return Array.from(group.querySelectorAll<HTMLImageElement>('.form-check label img')).map((img) => {
    const box = img.getBoundingClientRect();
    return box.left + box.width / 2 - left;
  });
};

/** Comfort / Fit scale: the template's three points plus a marker at the average. */
function Scale({ title, name, labels, average }: {
  title: string;
  name: string;
  labels: readonly string[];
  average: number | null;
}) {
  const groupRef = useRef<HTMLDivElement>(null);
  const [points, setPoints] = useState<number[] | null>(null);
  const percent = markerPercent(average);

  // The points sit at the label centers (uneven widths), so place the marker between the measured points.
  useEffect(() => {
    const group = groupRef.current;
    if (!group || percent === null) return undefined;
    // ResizeObserver reports every observed element once on observe, so this also takes the first measurement.
    const observer = new ResizeObserver(() => setPoints(measurePoints(group)));
    observer.observe(group);
    group.querySelectorAll('.form-check').forEach((el) => observer.observe(el));
    return () => observer.disconnect();
  }, [percent]);

  const offset = markerOffset(average, points ?? []);
  const left = offset === null ? `${percent}%` : `${offset}px`;
  return (
    <div className="comfort-area">
      <h6>{title}</h6>
      <div className="form-group" ref={groupRef}>
        {labels.map((text, i) => (
          <div className="form-check" key={text}>
            <input className="" type="radio" name={name} id={`${name}${i + 1}`} disabled />
            <label htmlFor={`${name}${i + 1}`}>
              {/* Template point marker (hidden until checked); the live average marker is drawn below. */}
              {/* eslint-disable-next-line @next/next/no-img-element */}
              <img src="/assets/images/icon-circle.png" alt="" />
              <span>{text}</span>
            </label>
          </div>
        ))}
        {percent !== null && (
          // eslint-disable-next-line @next/next/no-img-element
          <img src="/assets/images/icon-circle.png" alt="" data-testid={`${name}-marker`}
            style={{ ...MARKER_STYLE, left }} />
        )}
      </div>
    </div>
  );
}

function Toggle({ active, onClick, children }: { active: boolean; onClick: () => void; children: ReactNode }) {
  return (
    <a href="#" role="button" aria-pressed={active} style={active ? ACTIVE_TAG_STYLE : undefined}
      onClick={(e) => { e.preventDefault(); onClick(); }}>
      {children}
    </a>
  );
}

function Pagination({ page, pageCount, onPage }: { page: number; pageCount: number; onPage: (n: number) => void }) {
  if (pageCount <= 1) return null;
  return (
    <nav className="d-flex gap-2 justify-content-center mt-4" aria-label="Review pages">
      <button type="button" className="btn btn-primary" disabled={page <= 1} onClick={() => onPage(page - 1)}>Prev</button>
      {Array.from({ length: pageCount }, (_, i) => i + 1).map((n) => (
        <button key={n} type="button" className="btn btn-primary" disabled={n === page}
          aria-current={n === page ? 'page' : undefined} onClick={() => onPage(n)}>{n}</button>
      ))}
      <button type="button" className="btn btn-primary" disabled={page >= pageCount} onClick={() => onPage(page + 1)}>Next</button>
    </nav>
  );
}

/** Reviews are read-only on XFlag for now; the form is not ported. */
function WriteReview({ slug, loggedIn }: { slug: string; loggedIn: boolean }) {
  if (!loggedIn) {
    return (
      <>
        <Link href={`/account/login?next=/store/${encodeURIComponent(slug)}`} className="btn btn-primary">Write a Review</Link>
        <div><small>{COMING_SOON}</small></div>
      </>
    );
  }
  return (
    <>
      <button type="button" className="btn btn-primary" disabled title={COMING_SOON}>Write a Review</button>
      <div><small>{COMING_SOON}</small></div>
    </>
  );
}

/** Live reviews block (template markup, fed by the reviews API). */
export default function ProductReviews({ slug }: { slug: string }) {
  const [summary, setSummary] = useState<ReviewSummary>(EMPTY_SUMMARY);
  const [items, setItems] = useState<ReviewItem[]>([]);
  const [viewer, setViewer] = useState<ReviewViewer>(EMPTY_VIEWER);
  const [meta, setMeta] = useState<ListMeta>({ total: 0, page: 1, pageCount: 1 });
  const [topic, setTopic] = useState('');
  const [star, setStar] = useState(0);
  const [sortLabel, setSortLabel] = useState(SORTS[0].label);
  const [page, setPage] = useState(1);
  const [search, setSearch] = useState('');
  const [error, setError] = useState('');

  const sort: ReviewSort = (SORTS.find((s) => s.label === sortLabel) ?? SORTS[0]).value;

  useEffect(() => {
    const controller = new AbortController();
    const params = new URLSearchParams({ sort, page: String(page) });
    if (topic) params.set('topic', topic);
    if (star) params.set('star', String(star));
    fetch(`/api/store/products/${encodeURIComponent(slug)}/reviews?${params}`, { signal: controller.signal })
      .then(async (res) => ({ ok: res.ok, json: (await res.json()) as ReviewsResponse }))
      .then(({ ok, json }) => {
        if (!ok || !json.success || !json.data || !json.meta) throw new Error(json.error || LOAD_ERROR);
        setSummary(json.data.summary);
        setItems(json.data.items);
        setViewer(json.data.viewer);
        setMeta(json.meta);
        setError('');
      })
      .catch((err: unknown) => {
        if (!isAbortError(err)) setError(LOAD_ERROR);
      });
    return () => controller.abort();
  }, [slug, topic, star, sort, page]);

  const toggleTopic = (value: string) => {
    setTopic(topic === value ? '' : value);
    setPage(1);
  };
  const toggleStar = (value: number) => {
    setStar(star === value ? 0 : value);
    setPage(1);
  };

  const needle = search.trim().toLowerCase();
  const visible = needle
    ? items.filter((r) => `${r.title || ''} ${r.body} ${r.authorName}`.toLowerCase().includes(needle))
    : items;
  const hasReviews = summary.count > 0;

  return (
    <div className="row review-main">
      <div className="col-12 text-center">
        <h2>Reviews</h2>
      </div>
      <div className="col-md-6">
        <div className="rating-part">
          <div className="left">
            {hasReviews ? <h3>{summary.avg.toFixed(1)}</h3> : <h3>{NO_REVIEWS}</h3>}
            <StarRating value={hasReviews ? summary.avg : 0} label={hasReviews ? undefined : NO_RATINGS_LABEL} />
            <p>Recommended : {summary.recommendPct}%</p>
          </div>
          <div className="right">
            {STAR_ROWS.map((n) => {
              const count = summary.histogram[n] || 0;
              const width = hasReviews ? Math.round((count / summary.count) * 100) : 0;
              return (
                <div className="item" key={n}>
                  <span>{n}</span>
                  <i className="fa-solid fa-star"></i>
                  <div className="progress">
                    <div className="progress-bar" role="progressbar" style={{ width: `${width}%` }} aria-valuenow={width} aria-valuemin={0} aria-valuemax={100}></div>
                  </div>
                  <span>{count}</span>
                </div>
              );
            })}

            <p>{summary.count} {summary.count === 1 ? 'Rating' : 'Ratings'}</p>
          </div>
        </div>
      </div>
      <div className="col-md-6">
        <div className="comfort-area-wrap">
          <Scale title="Comfort" name="Comfort" labels={COMFORT_LABELS} average={summary.comfortAvg} />
          <Scale title="fit" name="fit" labels={FIT_LABELS} average={summary.fitAvg} />
        </div>
      </div>
      <div className="col-12 text-center mt-5">
        <WriteReview slug={slug} loggedIn={viewer.loggedIn} />
      </div>

      <div className="col-12 search-review">
        <div className="input-group">
          <input type="text" className="form-control" placeholder="Search reviews..." aria-label="Search reviews"
            value={search} onChange={(e) => setSearch(e.target.value)} />
        </div>
        <ul className="tag">
          {REVIEW_TOPICS.map((t) => (
            <li key={t}><Toggle active={topic === t} onClick={() => toggleTopic(t)}>{t}</Toggle></li>
          ))}
        </ul>
        <div className="filter-area">
          <div className="left">
            <h5>Filter by star rating</h5>
            <ul className="tag">
              {STAR_ROWS.map((n) => (
                <li key={n}>
                  <Toggle active={star === n} onClick={() => toggleStar(n)}>
                    {n} <i className="fa-solid fa-star"></i>
                  </Toggle>
                </li>
              ))}
            </ul>
          </div>
          <div className="right">
            <h5>Sort by</h5>
            <div className="dropdown">
              <button className="dropdown-toggle" type="button" id="sort-filter" data-bs-toggle="dropdown" aria-expanded="false">
                {sortLabel}
              </button>
              <ul className="dropdown-menu" aria-labelledby="sort-filter">
                {SORTS.map((s) => (
                  <li key={s.label}>
                    <a className="dropdown-item" href="#"
                      onClick={(e) => { e.preventDefault(); setSortLabel(s.label); setPage(1); }}>
                      {s.label}
                    </a>
                  </li>
                ))}
              </ul>
            </div>
          </div>
        </div>

        <div className="review-list-wrap">
          {error && <p role="alert">{error}</p>}
          {!error && visible.length === 0 && <p>{hasReviews ? NO_MATCHES : NO_REVIEWS}</p>}
          {visible.map((r) => (
            <div className="review-box" key={r._id}>
              {r.title && <h4>{r.title}</h4>}
              <h6>{r.authorName} | {formatDate(r.reviewedAt)}</h6>
              <StarRating value={r.rating} />
              {r.verified && <small className="d-block mb-2">Verified buyer</small>}
              <p>{r.body}</p>
              <div className="info" style={INERT_STYLE}>
                <h6>Helpful</h6>
                <div className="form-check" title="Coming soon">
                  <input type="radio" name={`Helpful-${r._id}`} id={`h1-${r._id}`} disabled aria-disabled="true" title="Coming soon" />
                  <label htmlFor={`h1-${r._id}`}><i className="fa-regular fa-thumbs-up"></i>0</label>
                </div>
                <div className="form-check" title="Coming soon">
                  <input type="radio" name={`Helpful-${r._id}`} id={`h2-${r._id}`} disabled aria-disabled="true" title="Coming soon" />
                  <label htmlFor={`h2-${r._id}`}><i className="fa-regular fa-thumbs-down"></i>0</label>
                </div>
              </div>
            </div>
          ))}
          <Pagination page={meta.page} pageCount={meta.pageCount} onPage={setPage} />
        </div>
      </div>

      <div className="col-12 banner-area">
        {/* eslint-disable-next-line @next/next/no-img-element */}
        <img src="/assets/images/product-banner1.jpg" alt="" />
        <div className="content-area">
          <h3>Great design and fit</h3>
          <p>“It&apos;s incredibly lightweight and breathable, perfect for high intensity training. The fabric dries fast, stays comfortable, and never feels clingy.”</p>
        </div>
      </div>
    </div>
  );
}
