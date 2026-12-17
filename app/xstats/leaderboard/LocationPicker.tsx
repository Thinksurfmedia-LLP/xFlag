'use client';

import { useOptimistic, useTransition } from 'react';
import { useRouter } from 'next/navigation';
import { useScopedHref } from '@/components/youth/YouthScopeContext';
import './location-picker.css';

interface LocationPickerProps {
  seasonId: string;
  locations: string[];
  selected: string;
}

// Location lives in the URL (?location=) so a filtered leaderboard can be shared
// and survives reloads. Changing it navigates; the server refetches the stats,
// which takes a few seconds, so the chosen value is shown straight away with a
// spinner until the new page arrives.
export default function LocationPicker({ seasonId, locations, selected }: LocationPickerProps) {
  const router = useRouter();
  const scoped = useScopedHref();
  const [isPending, startTransition] = useTransition();
  // Shows the new choice immediately; falls back to `selected` once the
  // navigation settles (or fails).
  const [shownValue, setShownValue] = useOptimistic(selected);

  const handleChange = (event: React.ChangeEvent<HTMLSelectElement>) => {
    const params = new URLSearchParams();
    if (seasonId) params.set('season', seasonId);
    if (event.target.value) params.set('location', event.target.value);
    const query = params.toString();
    const next = event.target.value;
    startTransition(() => {
      setShownValue(next);
      router.push(scoped(query ? `/xstats/leaderboard?${query}` : '/xstats/leaderboard'));
    });
  };

  return (
    <div className="lb-location">
      <label htmlFor="leaderboard-location" className="lb-location__label">Location</label>
      <div className="lb-location__field" data-pending={isPending}>
        <select
          id="leaderboard-location"
          value={shownValue}
          onChange={handleChange}
          disabled={isPending}
          aria-busy={isPending}
          className="lb-location__select"
        >
          <option value="">All locations</option>
          {locations.map(loc => (
            <option key={loc} value={loc}>{loc}</option>
          ))}
        </select>
        <span className="lb-location__status" role="status" aria-live="polite">
          {isPending ? 'Loading leaderboard' : ''}
        </span>
      </div>
    </div>
  );
}
