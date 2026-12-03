// Validation and formatting for news articles. Pure and client-safe, so the
// admin editor and the API share the same rules. Deliberately import-free so
// `npm test` (plain Node type stripping) can load it directly.

// Same rules as slugify() in lib/cms/sanitize.ts, but never ends with "-".
export function toSlug(value: string): string {
  return value.toLowerCase().replace(/[^a-z0-9]+/g, '-').replace(/^-+|-+$/g, '').slice(0, 70).replace(/-+$/, '');
}

// Same allow-list as safeImageSrc() in lib/cms/safeUrl.ts.
const SAFE_IMAGE_RE = /^(https?:\/\/|\/(?![/\\]))/i;

export const NEWS_LIMITS = {
  title: 200,
  slug: 70,
  excerpt: 500,
  content: 50_000,
  author: 100,
} as const;

const SLUG_RE = /^[a-z0-9]+(?:-[a-z0-9]+)*$/;
const DATE_RE = /^\d{4}-\d{2}-\d{2}$/;

export interface NewsInput {
  title: string;
  slug: string;
  image: string;
  date: Date;
  excerpt: string;
  content: string;
  author: string;
  published: boolean;
}

export type NewsInputResult = { ok: true; value: NewsInput } | { ok: false; error: string };

function text(value: unknown): string {
  return typeof value === 'string' ? value.trim() : '';
}

function tooLong(label: string, max: number): NewsInputResult {
  return { ok: false, error: `${label} must be at most ${max} characters.` };
}

// "2025-09-20" -> Date at UTC midnight, or null if not a real calendar date.
export function parseDateInput(value: string): Date | null {
  if (!DATE_RE.test(value)) return null;
  const date = new Date(`${value}T00:00:00.000Z`);
  return Number.isNaN(date.getTime()) || date.toISOString().slice(0, 10) !== value ? null : date;
}

// Date -> "2025-09-20" for <input type="date">.
export function toDateInput(date: Date | string): string {
  const d = new Date(date);
  return Number.isNaN(d.getTime()) ? '' : d.toISOString().slice(0, 10);
}

// Date -> "Sep 20, 2025" (UTC, so the day never shifts with the server's zone).
export function formatNewsDate(date: Date | string): string {
  const d = new Date(date);
  if (Number.isNaN(d.getTime())) return '';
  return d.toLocaleDateString('en-US', { month: 'short', day: '2-digit', year: 'numeric', timeZone: 'UTC' });
}

// Article body -> paragraphs (split on blank lines, single newlines kept as spaces).
export function splitParagraphs(content: string): string[] {
  return content
    .split(/\r?\n\s*\r?\n/)
    .map(p => p.replace(/\s*\r?\n\s*/g, ' ').trim())
    .filter(Boolean);
}

// Validates an untrusted admin payload. The slug falls back to the title.
export function parseNewsInput(body: unknown): NewsInputResult {
  if (typeof body !== 'object' || body === null || Array.isArray(body)) {
    return { ok: false, error: 'Invalid request body.' };
  }
  const raw = body as Record<string, unknown>;

  const title = text(raw.title);
  if (!title) return { ok: false, error: 'Title is required.' };
  if (title.length > NEWS_LIMITS.title) return tooLong('Title', NEWS_LIMITS.title);

  const slug = toSlug(text(raw.slug) || title);
  if (!slug || !SLUG_RE.test(slug)) return { ok: false, error: 'URL slug must contain letters or numbers.' };

  const date = parseDateInput(text(raw.date));
  if (!date) return { ok: false, error: 'Date must be a valid date.' };

  const image = text(raw.image);
  if (image && !SAFE_IMAGE_RE.test(image)) return { ok: false, error: 'Image must be an uploaded image or an http(s) URL.' };

  const excerpt = text(raw.excerpt);
  if (excerpt.length > NEWS_LIMITS.excerpt) return tooLong('Summary', NEWS_LIMITS.excerpt);

  const content = typeof raw.content === 'string' ? raw.content.replace(/\r\n/g, '\n').trim() : '';
  if (content.length > NEWS_LIMITS.content) return tooLong('Article text', NEWS_LIMITS.content);

  const author = text(raw.author) || 'XFLAGFOOTBALL';
  if (author.length > NEWS_LIMITS.author) return tooLong('Author', NEWS_LIMITS.author);

  return {
    ok: true,
    value: { title, slug, image, date, excerpt, content, author, published: raw.published !== false },
  };
}
