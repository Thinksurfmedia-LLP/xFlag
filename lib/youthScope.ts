import { headers } from 'next/headers';
import { youthScopeForHost, type YouthScope } from './youth';

// Youth link scope for the current request (subdomain or /youth on the main
// domain). Pages call this and pass the result to Header and Footer.
export async function getYouthScope(): Promise<YouthScope> {
  const requestHeaders = await headers();
  return youthScopeForHost(requestHeaders.get('host'), process.env.NEXT_PUBLIC_MAIN_SITE_URL);
}
