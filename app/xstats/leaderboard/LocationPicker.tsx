'use client';

import { useRouter } from 'next/navigation';
import { useScopedHref } from '@/components/youth/YouthScopeContext';

interface LocationPickerProps {
  seasonId: string;
  locations: string[];
  selected: string;
}

// Location lives in the URL (?location=) so a filtered leaderboard can be shared
// and survives reloads. Changing it navigates; the server refetches the stats.
export default function LocationPicker({ seasonId, locations, selected }: LocationPickerProps) {
  const router = useRouter();
  const scoped = useScopedHref();

  const handleChange = (event: React.ChangeEvent<HTMLSelectElement>) => {
    const params = new URLSearchParams();
    if (seasonId) params.set('season', seasonId);
    if (event.target.value) params.set('location', event.target.value);
    const query = params.toString();
    router.push(scoped(query ? `/xstats/leaderboard?${query}` : '/xstats/leaderboard'));
  };

  return (
    <div className="text-center mb-3">
      <label htmlFor="leaderboard-location" className="mr-2">Location</label>
      <select
        id="leaderboard-location"
        value={selected}
        onChange={handleChange}
        className="form-select d-inline-block w-auto"
      >
        <option value="">All locations</option>
        {locations.map(loc => (
          <option key={loc} value={loc}>{loc}</option>
        ))}
      </select>
    </div>
  );
}
