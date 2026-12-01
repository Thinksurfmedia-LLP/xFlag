'use client';

import { createContext, useCallback, useContext, type ReactNode } from 'react';
import { scopeHref, type YouthScope } from '@/lib/youth';

const YouthScopeContext = createContext<YouthScope | undefined>(undefined);

// Provided by the /youth layout so client components (pickers, tables) build
// links that stay on the youth site. Outside the youth site it is a no-op.
export function YouthScopeProvider({ scope, children }: { scope: YouthScope; children: ReactNode }) {
  return <YouthScopeContext.Provider value={scope}>{children}</YouthScopeContext.Provider>;
}

export function useScopedHref(): (href: string) => string {
  const scope = useContext(YouthScopeContext);
  return useCallback((href: string) => scopeHref(href, scope), [scope]);
}
