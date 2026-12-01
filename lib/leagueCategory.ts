// Client-side league category narrowing. The flagmag API already filters by
// ?category=, but the checkout re-applies the filter so the list stays right
// if the backend ever ignores the param.

export function normalizeCategory(value: unknown): string {
  return typeof value === 'string' ? value.trim().toLowerCase() : '';
}

// No category (or a blank one) means no filter, matching the API's behavior.
export function filterLeaguesByCategory<T extends { category?: string }>(
  leagues: readonly T[],
  category?: string
): T[] {
  const wanted = normalizeCategory(category);
  if (!wanted) return [...leagues];
  return leagues.filter((league) => normalizeCategory(league.category) === wanted);
}
