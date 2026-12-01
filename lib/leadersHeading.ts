// Heading for the xstats "statistical leaders" callout.
// The CMS field is free text. The stored default (and the legacy default that
// was a literal "seasons" placeholder) means "use the season name", so those
// render as "<Season name> Statistical Leaders". Any other text is custom and
// is shown as entered.

export const DEFAULT_LEADERS_HEADING = 'Statistical Leaders';
const LEGACY_PLACEHOLDER_HEADING = 'seasons Statistical Leaders';

export function resolveLeadersHeading(cmsHeading: unknown, seasonName: unknown): string {
  const heading = typeof cmsHeading === 'string' ? cmsHeading.trim() : '';
  const season = typeof seasonName === 'string' ? seasonName.trim() : '';
  const isPlaceholder = heading === '' || heading === DEFAULT_LEADERS_HEADING || heading === LEGACY_PLACEHOLDER_HEADING;
  if (!isPlaceholder) return heading;
  return season ? `${season} ${DEFAULT_LEADERS_HEADING}` : DEFAULT_LEADERS_HEADING;
}
