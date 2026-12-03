'use client';

import { useCallback, useEffect, useRef, useState } from 'react';
import Link from 'next/link';
import type { NewsSummary } from '@/lib/news/newsStore';
import NewsCard from './NewsCard';

interface NewsCarouselProps {
  heading: string;
  seeMoreLabel: string;
  seeMoreLink: string; // already passed through safeHref
  items: NewsSummary[];
  headingId?: string;
}

// Allow for sub-pixel rounding when deciding whether the row is at an end.
const EDGE_TOLERANCE_PX = 2;

// Horizontally scrolling row of news cards with prev/next buttons. Uses
// native scroll-snap, so touch swipe and keyboard scrolling work too.
export default function NewsCarousel({ heading, seeMoreLabel, seeMoreLink, items, headingId = 'latest-news-heading' }: NewsCarouselProps) {
  const trackRef = useRef<HTMLUListElement>(null);
  const [canPrev, setCanPrev] = useState(false);
  const [canNext, setCanNext] = useState(false);

  const updateEdges = useCallback(() => {
    const track = trackRef.current;
    if (!track) return;
    setCanPrev(track.scrollLeft > EDGE_TOLERANCE_PX);
    setCanNext(track.scrollLeft + track.clientWidth < track.scrollWidth - EDGE_TOLERANCE_PX);
  }, []);

  useEffect(() => {
    const track = trackRef.current;
    if (!track) return;
    updateEdges();
    track.addEventListener('scroll', updateEdges, { passive: true });
    const observer = new ResizeObserver(updateEdges);
    observer.observe(track);
    return () => {
      track.removeEventListener('scroll', updateEdges);
      observer.disconnect();
    };
  }, [updateEdges, items.length]);

  function scrollByPage(direction: -1 | 1) {
    const track = trackRef.current;
    if (!track || (direction === -1 ? !canPrev : !canNext)) return;
    const reduceMotion = window.matchMedia('(prefers-reduced-motion: reduce)').matches;
    track.scrollBy({ left: direction * track.clientWidth, behavior: reduceMotion ? 'auto' : 'smooth' });
  }

  const showArrows = canPrev || canNext;

  return (
    <section className="nt-news-section section-padding" aria-labelledby={headingId}>
      <div className="container">
        <div className="nt-news-top">
          <h2 id={headingId}>{heading}</h2>
          <div className="nt-news-controls">
            {seeMoreLabel && <Link href={seeMoreLink} className="nt-see-more">{seeMoreLabel}</Link>}
            {showArrows && (
              <>
                {/* aria-disabled (not disabled) so keyboard focus stays on
                    the button when the row reaches an end. */}
                <button type="button" className="nt-arrow" onClick={() => scrollByPage(-1)} aria-disabled={!canPrev} aria-label="Previous news">
                  <i className="fa-solid fa-chevron-left" aria-hidden="true" />
                </button>
                <button type="button" className="nt-arrow" onClick={() => scrollByPage(1)} aria-disabled={!canNext} aria-label="Next news">
                  <i className="fa-solid fa-chevron-right" aria-hidden="true" />
                </button>
              </>
            )}
          </div>
        </div>

        <ul ref={trackRef} className="nt-news-track" tabIndex={0} aria-label={heading || 'News'}>
          {items.map(item => (
            <li key={item.id} className="nt-news-item">
              <NewsCard item={item} />
            </li>
          ))}
        </ul>
      </div>
    </section>
  );
}
