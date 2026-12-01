// Youth site helpers shared by the proxy, server components and client
// components. Kept free of server-only imports so client bundles can use it.

export const YOUTH_CATEGORY = 'Youth';
export const YOUTH_ROUTE_PREFIX = '/youth';
const YOUTH_HOST_PREFIX = 'youth.';
const MAIN_SITE_ORIGIN_DEFAULT = 'https://www.xflagfootball.com';

// Top-level paths that exist inside the youth route tree (app/youth/*).
// Any other internal link from the youth site points back to the main site.
const YOUTH_PAGE_PATHS = new Set(['/', '/schedules', '/signup', '/xstats/leaderboard']);

// First path segments the proxy never rewrites into the youth tree.
const PASSTHROUGH_SEGMENTS = new Set(['_next', 'api', 'admin', 'assets', 'uploads']);

// Root-level files that are served as-is rather than as youth pages.
const PASSTHROUGH_ROOT_FILES = new Set(['favicon', 'robots.txt', 'sitemap.xml']);

// Next.js internal routes (dev tooling and the like) all start with this.
const NEXT_INTERNAL_PREFIX = '__nextjs';

export interface YouthScope {
  // Prefix for youth routes: '' on the youth subdomain (the proxy adds
  // /youth), '/youth' when the tree is reached on the main domain.
  base: string;
  // Origin for links that leave the youth tree ('' keeps them relative).
  mainOrigin: string;
}

export function isYouthHost(host: string | null | undefined): boolean {
  if (!host) return false;
  const hostname = host.split(':')[0].trim().toLowerCase();
  return hostname.startsWith(YOUTH_HOST_PREFIX);
}

export function youthScopeForHost(
  host: string | null | undefined,
  mainSiteOrigin: string = MAIN_SITE_ORIGIN_DEFAULT
): YouthScope {
  return isYouthHost(host)
    ? { base: '', mainOrigin: mainSiteOrigin.replace(/\/$/, '') }
    : { base: YOUTH_ROUTE_PREFIX, mainOrigin: '' };
}

// Path the proxy rewrites a youth-subdomain request to, or null when the
// request must be served as-is (already in the youth tree, a static file,
// or an internal route such as /_next, /api or /admin).
export function youthRewritePath(pathname: string): string | null {
  if (pathname === YOUTH_ROUTE_PREFIX || pathname.startsWith(`${YOUTH_ROUTE_PREFIX}/`)) return null;
  const segments = pathname.split('/').filter(Boolean);
  if (isInternalPath(segments)) return null;
  const lastSegment = segments[segments.length - 1] ?? '';
  if (lastSegment.includes('.')) return null;
  return pathname === '/' ? YOUTH_ROUTE_PREFIX : `${YOUTH_ROUTE_PREFIX}${pathname}`;
}

function isInternalPath(segments: string[]): boolean {
  const [first] = segments;
  if (first === undefined) return false;
  if (PASSTHROUGH_SEGMENTS.has(first) || first.startsWith(NEXT_INTERNAL_PREFIX)) return true;
  return segments.length === 1 && PASSTHROUGH_ROOT_FILES.has(first);
}

// Maps an internal link into the youth site. Youth pages stay in the youth
// tree; everything else goes to the main site. External, protocol-relative,
// and anchor-only links are returned unchanged. No scope = no change.
export function scopeHref(href: string, scope?: YouthScope): string {
  if (!scope || !href.startsWith('/') || href.startsWith('//')) return href;
  const pathOnly = href.split(/[?#]/)[0];
  const suffix = href.slice(pathOnly.length);
  if (YOUTH_PAGE_PATHS.has(pathOnly)) {
    const target = pathOnly === '/' ? scope.base || '/' : `${scope.base}${pathOnly}`;
    return `${target}${suffix}`;
  }
  return `${scope.mainOrigin}${href}`;
}

// Where the main site's "Youth" button points: the youth subdomain when
// configured, otherwise the youth route tree on this domain.
export function youthSiteHref(siteUrl: string | undefined = process.env.NEXT_PUBLIC_YOUTH_SITE_URL): string {
  const configured = siteUrl?.trim().replace(/\/$/, '');
  return configured ? configured : YOUTH_ROUTE_PREFIX;
}
