import type { Rulebook, RuleItem } from './cms/pageTypes';

// Pure search helpers for the Rules page. No React and no imports beyond
// types, so the matching logic can run under plain node / tsx.

export const MIN_QUERY_LENGTH = 2;
export const SEARCH_DEBOUNCE_MS = 150;

export interface TextSegment {
  text: string;
  isMatch: boolean;
}

// Returns the trimmed query, or '' when it is too short to search for.
export function normalizeQuery(raw: string): string {
  const trimmed = raw.trim();
  return trimmed.length >= MIN_QUERY_LENGTH ? trimmed : '';
}

function escapeRegExp(value: string): string {
  return value.replace(/[.*+?^${}()|[\]\\]/g, '\\$&');
}

// Splits text into alternating plain / matched segments. Matching is
// case-insensitive and uses indexes from the original string, so the
// segments always concatenate back to the input.
export function splitByQuery(text: string, query: string): TextSegment[] {
  if (!text) return [];
  if (!query) return [{ text, isMatch: false }];

  const pattern = new RegExp(escapeRegExp(query), 'gi');
  const segments: TextSegment[] = [];
  let last = 0;
  for (const match of text.matchAll(pattern)) {
    const index = match.index ?? 0;
    if (index > last) segments.push({ text: text.slice(last, index), isMatch: false });
    segments.push({ text: match[0], isMatch: true });
    last = index + match[0].length;
  }
  if (last < text.length) segments.push({ text: text.slice(last), isMatch: false });
  return segments;
}

export function containsQuery(text: string, query: string): boolean {
  return query !== '' && splitByQuery(text, query).some((segment) => segment.isMatch);
}

// Strips CMS inline markup so searches match what readers see. Link labels
// are kept, link URLs are dropped.
const MARKUP_RE = /\*\*(.+?)\*\*|\[([^\]]+)\]\(([^)\s]+)\)/g;

export function visibleText(text: string): string {
  return text.replace(MARKUP_RE, (_whole, bold: string | undefined, label: string | undefined) => bold ?? label ?? '');
}

export function ruleItemTexts(item: RuleItem): string[] {
  if (item.type === 'text') return [visibleText(item.value)];
  if (item.type === 'list') return item.items.map(visibleText);
  return item.rows.flat().map(visibleText);
}

export function rulebookTexts(book: Rulebook): string[] {
  const texts = [book.title];
  for (const section of book.sections) {
    if (section.heading) texts.push(section.heading);
    for (const item of section.content) texts.push(...ruleItemTexts(item));
  }
  return texts;
}

// A rulebook matches when any of its title, section headings or body text
// contains the query. An empty query matches everything.
export function rulebookMatches(book: Rulebook, query: string): boolean {
  if (!query) return true;
  return rulebookTexts(book).some((text) => containsQuery(text, query));
}
