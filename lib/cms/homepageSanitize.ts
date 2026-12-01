// Shape-checks an untrusted homepage PUT body against the homepage defaults.
// The generic walker keeps only keys the defaults declare, so `visibility`
// (which is optional and has no default) is validated separately.

import type { CmsData } from '@/lib/types';
import { DEFAULT_HOMEPAGE } from '@/lib/cms';
import { HOME_SECTIONS, type HomeVisibility } from './homeSections';
import { sanitizePageData } from './sanitize';

type Homepage = NonNullable<CmsData['homepage']>;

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

export function sanitizeHomepageData(input: unknown): Homepage {
  const base = sanitizePageData(DEFAULT_HOMEPAGE, input);
  const raw = typeof input === 'object' && input !== null ? (input as { visibility?: unknown }).visibility : undefined;
  const visibility = sanitizeVisibility(raw);
  return visibility ? { ...base, visibility } : base;
}
