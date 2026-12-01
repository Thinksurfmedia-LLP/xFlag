// Youth site helpers shared by the proxy, server components and client
// components. Kept free of server-only imports so client bundles can use it.

export const YOUTH_CATEGORY = 'Youth';
export const YOUTH_ROUTE_PREFIX = '/youth';
const YOUTH_HOST_PREFIX = 'youth.';
export const MAIN_SITE_ORIGIN_DEFAULT = 'https://www.xflagfootball.com';

// Route handler the proxy rewrites main-site page requests to. Route handler
// responses keep their absolute Location; proxy redirects to the own origin
// are relativized by Next and loop on the youth host.
export const YOUTH_MAIN_REDIRECT_PATH = '/api/youth-main-redirect';
// Request header the proxy sets with the requested path and query. Forwarded
// upstream by the rewrite, not visible to the client.
export const YOUTH_MAIN_PATH_HEADER = 'x-youth-main-path';

// Paths that exist inside the youth route tree (app/youth/**). The youth
// subdomain serves exactly these; every other page path goes to the main site.
export const YOUTH_PAGE_PATHS: ReadonlySet<string> = new Set([
  '/',
  '/schedules',
  '/signup',
  '/xstats/leaderboard',
]);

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

// Path without a trailing slash (the root stays "/").
function normalizePath(pathname: string): string {
  return pathname.length > 1 ? pathname.replace(/\/+$/, '') || '/' : pathname;
}

// Passthrough paths: already in the youth tree, a static file, or an internal
// route such as /_next, /api or /admin. None of these are youth or main pages.
function isPassthroughPath(pathname: string): boolean {
  if (pathname === YOUTH_ROUTE_PREFIX || pathname.startsWith(`${YOUTH_ROUTE_PREFIX}/`)) return true;
  const segments = pathname.split('/').filter(Boolean);
  if (isInternalPath(segments)) return true;
  const lastSegment = segments[segments.length - 1] ?? '';
  return lastSegment.includes('.');
}

// Path the proxy rewrites a youth-subdomain request to, or null when the
// request is not a youth page (passthrough or a main-site page).
export function youthRewritePath(pathname: string): string | null {
  if (isPassthroughPath(pathname)) return null;
  const normalized = normalizePath(pathname);
  if (!YOUTH_PAGE_PATHS.has(normalized)) return null;
  return normalized === '/' ? YOUTH_ROUTE_PREFIX : `${YOUTH_ROUTE_PREFIX}${normalized}`;
}

// True for a page path on the youth subdomain that has no youth page, which
// the proxy redirects to the same path on the main site.
export function isMainSitePagePath(pathname: string): boolean {
  if (isPassthroughPath(pathname)) return false;
  return !YOUTH_PAGE_PATHS.has(normalizePath(pathname));
}

export interface YouthRequestParts {
  // Host header as sent, e.g. "youth.example.com:443".
  host: string;
  // "http:" or "https:".
  protocol: string;
  pathname: string;
  search: string;
}

// Origin of the main site for a youth-subdomain request. A configured origin
// wins. On a local host the leading "youth." is stripped (keeps protocol and
// port). Anywhere else the default main origin is used, because the protocol
// seen behind a TLS-terminating proxy may be wrong and the host may not be www.
function youthMainOrigin(request: YouthRequestParts, configuredOrigin?: string): string {
  const configured = configuredOrigin?.trim();
  if (configured) return new URL(configured).origin;
  const hostname = request.host.split(':')[0].trim().toLowerCase();
  if (isLocalHostname(hostname)) {
    return `${request.protocol}//${request.host.replace(/^youth\./i, '')}`;
  }
  return MAIN_SITE_ORIGIN_DEFAULT;
}

function isLocalHostname(hostname: string): boolean {
  return hostname === 'localhost' || hostname.endsWith('.localhost') || hostname === '127.0.0.1';
}

// Main-site URL for a youth-subdomain request: same path and query on the
// main site origin (see youthMainOrigin).
export function youthMainSiteUrl(request: YouthRequestParts, configuredOrigin?: string): URL {
  return new URL(`${request.pathname}${request.search}`, youthMainOrigin(request, configuredOrigin));
}

// Parses the path-and-query the proxy passes to the redirect route. Only a
// same-origin absolute path is accepted, so the route can never be turned into
// an open redirect. Returns null for anything else.
export function parseMainSitePath(to: string | null): { pathname: string; search: string } | null {
  if (!to || !to.startsWith('/') || to.startsWith('//') || to.includes('\\')) return null;
  const parsed = new URL(to, 'http://placeholder.invalid');
  if (parsed.origin !== 'http://placeholder.invalid') return null;
  return { pathname: parsed.pathname, search: parsed.search };
}

// A league the youth home page may list: open for signup and not a playoffs
// league (playoff brackets are not something families sign up for).
export function isYouthSignupLeague(league: { showOnSignup?: boolean; leagueType?: string }): boolean {
  return league.showOnSignup === true && league.leagueType !== 'playoffs';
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
