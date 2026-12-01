import { NextResponse } from 'next/server';
import type { NextRequest } from 'next/server';
import { jwtVerify } from 'jose';
import { isYouthHost, youthRewritePath } from './lib/youth';

function getSecret(): Uint8Array {
  return new TextEncoder().encode(
    process.env.JWT_SECRET ?? 'change-this-to-a-secure-random-string-in-production'
  );
}

// youth.<domain> serves the /youth route tree at the root (/schedules ->
// /youth/schedules). Requests to /youth/* on the main domain still work.
function rewriteYouthSubdomain(request: NextRequest): NextResponse | null {
  if (!isYouthHost(request.headers.get('host'))) return null;
  const rewritePath = youthRewritePath(request.nextUrl.pathname);
  if (!rewritePath) return null;
  const url = request.nextUrl.clone();
  url.pathname = rewritePath;
  return NextResponse.rewrite(url);
}

export async function proxy(request: NextRequest) {
  const { pathname } = request.nextUrl;

  const youthResponse = rewriteYouthSubdomain(request);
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
