/** Env names that may hold the public site origin, in priority order. */
export const SITE_ORIGIN_ENV_KEYS = [
  'NEXT_PUBLIC_SITE_URL',
  'SITE_URL',
  'NEXT_PUBLIC_BASE_URL',
  'NEXT_PUBLIC_MAIN_SITE_URL',
] as const;

/**
 * First configured absolute http(s) URL, without trailing slashes, or null.
 * Values that are not absolute http(s) URLs are skipped so a bad value cannot
 * turn an email link into a relative path.
 */
export function resolveSiteOrigin(env: Readonly<Record<string, string | undefined>>): string | null {
  for (const key of SITE_ORIGIN_ENV_KEYS) {
    const value = (env[key] ?? '').trim().replace(/\/+$/, '');
    if (!value) continue;
    try {
      const protocol = new URL(value).protocol;
      if (protocol === 'http:' || protocol === 'https:') return value;
    } catch {
      // Not an absolute URL; try the next configured key.
    }
  }
  return null;
}
