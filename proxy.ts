import { NextResponse } from 'next/server';
import type { NextRequest } from 'next/server';
import { jwtVerify } from 'jose';
import {
  YOUTH_MAIN_PATH_HEADER,
  YOUTH_MAIN_REDIRECT_PATH,
  isMainSitePagePath,
  isYouthHost,
  youthRewritePath,
} from './lib/youth';
import { isCustomerAudience } from './lib/customerInput';
import { storeGateDecision, ACCESS_COOKIE, ACCESS_COOKIE_VALUE, ACCESS_COOKIE_MAX_AGE } from './lib/store/storeAccess';

function getSecret(): Uint8Array {
  return new TextEncoder().encode(
    process.env.JWT_SECRET ?? 'change-this-to-a-secure-random-string-in-production'
  );
}

// youth.<domain> serves the youth page tree at the root (/schedules ->
// /youth/schedules). Other main-site pages on that host are rewritten to the
// redirect route, which sends them (307) to the main site. Requests to
// /youth/* on the main domain still work.
function handleYouthSubdomain(request: NextRequest): NextResponse | null {
  if (!isYouthHost(request.headers.get('host'))) return null;
  const { pathname } = request.nextUrl;
  const rewritePath = youthRewritePath(pathname);
  if (rewritePath) {
    const url = request.nextUrl.clone();
    url.pathname = rewritePath;
    return NextResponse.rewrite(url);
  }
  if (isMainSitePagePath(pathname)) {
    // Rewrite (not redirect) to a route handler that builds the absolute main
    // site URL. A proxy redirect to the server's own origin is relativized by
    // Next and loops on the youth host.
    const url = request.nextUrl.clone();
    url.pathname = YOUTH_MAIN_REDIRECT_PATH;
    url.search = '';
    const headers = new Headers(request.headers);
    headers.set(YOUTH_MAIN_PATH_HEADER, `${pathname}${request.nextUrl.search}`);
    return NextResponse.rewrite(url, { request: { headers } });
  }
  return null;
}

export async function proxy(request: NextRequest) {
  const { pathname } = request.nextUrl;

  const youthResponse = handleYouthSubdomain(request);
  if (youthResponse) return youthResponse;

  // Pre-launch store gate: store pages 404 for the public. /store-preview
  // renders the store in place and sets a cookie so its own links work.
  const gate = storeGateDecision({
    pathname,
    cookie: request.cookies.get(ACCESS_COOKIE)?.value,
    env: process.env,
  });
  if (gate.action === 'notFound') {
    return NextResponse.rewrite(new URL('/store-unavailable', request.url));
  }
  if (gate.action === 'preview') {
    const url = request.nextUrl.clone();
    url.pathname = gate.rewriteTo;
    const res = NextResponse.rewrite(url);
    res.cookies.set(ACCESS_COOKIE, ACCESS_COOKIE_VALUE, {
      httpOnly: true,
      sameSite: 'lax',
      secure: process.env.NODE_ENV === 'production',
      path: '/',
      maxAge: ACCESS_COOKIE_MAX_AGE,
    });
    res.headers.set('Cache-Control', 'no-store');
    return res;
  }

  if (
    pathname === '/admin/login' ||
    pathname === '/admin/forgot-password' ||
    pathname === '/admin/reset-password'
  ) {
    return NextResponse.next();
  }

  if (pathname.startsWith('/admin')) {
    const token = request.cookies.get('admin_token')?.value;

    if (!token) {
      return NextResponse.redirect(new URL('/admin/login', request.url));
    }

    try {
      const { payload } = await jwtVerify(token, getSecret());
      if (isCustomerAudience(payload.aud)) {
        return NextResponse.redirect(new URL('/admin/login', request.url));
      }
      return NextResponse.next();
    } catch {
      return NextResponse.redirect(new URL('/admin/login', request.url));
    }
  }

  return NextResponse.next();
}

export const config = {
  matcher: ['/((?!api|_next/static|_next/image|favicon.ico).*)'],
};
