import type { CSSProperties } from 'react';
import { starFills, type StarFill } from '@/lib/store/catalogUtils';

const ICONS: Record<StarFill, string> = {
  full: 'fa-solid fa-star',
  half: 'fa-solid fa-star-half-stroke',
  empty: 'fa-regular fa-star',
};

export type StarRatingProps = {
  value: number;
  label?: string;
  style?: CSSProperties;
};

/** The template's `ul.star-rating` with full / half / empty stars. */
export default function StarRating({ value, label, style }: StarRatingProps) {
  const rounded = Math.round((Number.isFinite(value) ? value : 0) * 10) / 10;
  return (
    <ul className="star-rating" aria-label={label || `Rated ${rounded} out of 5`} style={style}>
      {starFills(value).map((fill, i) => (
        <li key={i}><i className={ICONS[fill]} aria-hidden="true"></i></li>
      ))}
    </ul>
  );
}
