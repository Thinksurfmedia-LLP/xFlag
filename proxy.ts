import { NextResponse } from 'next/server';
import type { NextRequest } from 'next/server';
import { jwtVerify } from 'jose';
import { isMainSitePagePath, isYouthHost, youthMainSiteUrl, youthRewritePath } from './lib/youth';

function getSecret(): Uint8Array {
  return new TextEncoder().encode(
    process.env.JWT_SECRET ?? 'change-this-to-a-secure-random-string-in-production'
  );
}

// youth.<domain> serves the youth page tree at the root (/schedules ->
// /youth/schedules). Other main-site pages on that host redirect to the main
// site. Requests to /youth/* on the main domain still work.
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
    const configuredOrigin = process.env.NEXT_PUBLIC_SITE_URL || process.env.NEXT_PUBLIC_MAIN_SITE_URL;
    const target = youthMainSiteUrl(
      {
        host: request.headers.get('host') ?? '',
        protocol: request.nextUrl.protocol,
        pathname,
        search: request.nextUrl.search,
      },
      configuredOrigin
    );
    return NextResponse.redirect(target, 307);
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
      await jwtVerify(token, getSecret());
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
