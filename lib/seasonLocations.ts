// Parses the FlagMag /seasons/locations response into a list of location names.
// FlagMag returns { locations: string[] }; older builds returned
// { success: true, data: [...] }. Both shapes are accepted. Anything else
// (errors, unexpected shapes) yields [] so the leaderboard picker stays hidden.

function extractRawList(payload: unknown): unknown[] {
  if (!payload || typeof payload !== 'object') return [];
  const body = payload as { locations?: unknown; data?: unknown; success?: unknown };
  if (Array.isArray(body.locations)) return body.locations;
  if (body.success === true && Array.isArray(body.data)) return body.data;
  return [];
}

function toLocationName(item: unknown): string | null {
  const name = typeof item === 'string' ? item : (item as { name?: unknown } | null)?.name;
  if (typeof name !== 'string') return null;
  const trimmed = name.trim();
  return trimmed === '' ? null : trimmed;
}

export function parseSeasonLocations(payload: unknown): string[] {
  const names = extractRawList(payload)
    .map(toLocationName)
    .filter((name): name is string => name !== null);
  return Array.from(new Set(names));
}
