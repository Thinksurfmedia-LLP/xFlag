import { NextResponse } from 'next/server';
import type { NextRequest } from 'next/server';
import { YOUTH_MAIN_PATH_HEADER, parseMainSitePath, youthMainSiteUrl } from '@/lib/youth';

// Target of the proxy's rewrite for main-site pages requested on the youth
// host. The proxy passes only the path and query in a request header; the
// origin is always computed here on the server, never taken from the request.
export function GET(request: NextRequest) {
  const target = parseMainSitePath(request.headers.get(YOUTH_MAIN_PATH_HEADER));
  if (!target) {
    return new NextResponse('Not found', { status: 404 });
  }
  const url = youthMainSiteUrl(
    {
      host: request.headers.get('host') ?? '',
      protocol: request.nextUrl.protocol,
      pathname: target.pathname,
      search: target.search,
    },
    process.env.NEXT_PUBLIC_SITE_URL || process.env.NEXT_PUBLIC_MAIN_SITE_URL
  );
  return NextResponse.redirect(url, 307);
}
