// Shape-checks an untrusted homepage PUT body against the homepage defaults.
// The generic walker keeps only keys the defaults declare, so `visibility`
// (which is optional and has no default) is validated separately.
// A body that is not an object or carries none of the known homepage keys is
// rejected (null) rather than silently replaced with the defaults.

import type { CmsData } from '@/lib/types';
import { DEFAULT_HOMEPAGE } from '@/lib/cms';
import { HOME_SECTIONS, type HomeVisibility } from './homeSections';
import { sanitizePageData } from './sanitize';

type Homepage = NonNullable<CmsData['homepage']>;

const KNOWN_HOMEPAGE_KEYS: readonly string[] = [...Object.keys(DEFAULT_HOMEPAGE), 'visibility'];

function sanitizeVisibility(value: unknown): HomeVisibility | undefined {
  if (typeof value !== 'object' || value === null || Array.isArray(value)) return undefined;
  const source = value as Record<string, unknown>;
  const visibility: HomeVisibility = {};
  for (const section of HOME_SECTIONS) {
    const flag = source[section.id];
    if (typeof flag === 'boolean') visibility[section.id] = flag;
  }
  return visibility;
}

function hasKnownHomepageKey(input: object): boolean {
  return KNOWN_HOMEPAGE_KEYS.some(key => key in input);
}

// Optional live-venue fields on featured locations. The defaults don't declare
// them, so the generic walker would drop them on every save.
const LOCATION_LIVE_FIELDS = ['cityName', 'stateAbbr', 'countyName'] as const;
type LocationLiveFields = Partial<Record<(typeof LOCATION_LIVE_FIELDS)[number], string>>;

function liveFieldsById(input: object): Map<string, LocationLiveFields> {
  const byId = new Map<string, LocationLiveFields>();
  const locations = (input as { featuredLocations?: { locations?: unknown } }).featuredLocations?.locations;
  if (!Array.isArray(locations)) return byId;
  for (const loc of locations) {
    if (typeof loc !== 'object' || loc === null || typeof (loc as { id?: unknown }).id !== 'string') continue;
    const source = loc as Record<string, unknown>;
    const fields: LocationLiveFields = {};
    for (const key of LOCATION_LIVE_FIELDS) {
      if (typeof source[key] === 'string') fields[key] = source[key] as string;
    }
    byId.set(source.id as string, fields);
  }
  return byId;
}

function withLocationLiveFields(base: Homepage, input: object): Homepage {
  const byId = liveFieldsById(input);
  if (byId.size === 0) return base;
  const locations = base.featuredLocations.locations.map(loc => ({ ...loc, ...byId.get(loc.id) }));
  return { ...base, featuredLocations: { ...base.featuredLocations, locations } };
}

// Returns null when the payload is not a homepage document at all.
export function sanitizeHomepageData(input: unknown): Homepage | null {
  if (typeof input !== 'object' || input === null || Array.isArray(input)) return null;
  if (!hasKnownHomepageKey(input)) return null;
  const base = withLocationLiveFields(sanitizePageData(DEFAULT_HOMEPAGE, input), input);
  const raw = (input as { visibility?: unknown }).visibility;
  const visibility = sanitizeVisibility(raw);
  return visibility ? { ...base, visibility } : base;
}
