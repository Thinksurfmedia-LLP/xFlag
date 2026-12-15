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
