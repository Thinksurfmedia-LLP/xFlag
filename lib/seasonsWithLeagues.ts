// Narrows a season list to the seasons that have at least one of the given
// leagues (e.g. the youth leagues for the youth schedules picker). Returns the
// full list when the narrowing would leave nothing, so a failed league lookup
// never empties the picker.

interface SeasonLike {
  _id?: unknown;
}

interface LeagueLike {
  season?: { _id?: unknown } | null;
}

export function filterSeasonsWithLeagues<T extends SeasonLike>(seasons: T[], leagues: LeagueLike[]): T[] {
  const seasonIds = new Set(
    leagues
      .map((league) => league.season?._id)
      .filter((id) => id !== undefined && id !== null)
      .map((id) => String(id))
  );
  if (seasonIds.size === 0) return seasons;
  const narrowed = seasons.filter((season) => seasonIds.has(String(season._id)));
  return narrowed.length > 0 ? narrowed : seasons;
}
