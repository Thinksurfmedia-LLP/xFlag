// URL helpers for CMS-supplied links and CSS backgrounds. Client-safe.

// Same scheme allow-list the inline text formatter uses: anything else
// (e.g. javascript:) is replaced with a harmless "#".
// "/\host" is rejected too: browsers treat it like "//host" (off-site).
export const SAFE_HREF_RE = /^(https?:\/\/|mailto:|tel:|\/(?![/\\])|#)/i;

export function safeHref(href: string): string {
  return SAFE_HREF_RE.test(href.trim()) ? href.trim() : '#';
}

// Image paths may only be site-relative or http(s); anything else becomes ''
// so a stored value can never become a javascript: link or src.
const SAFE_IMAGE_RE = /^(https?:\/\/|\/(?![/\\]))/i;

export function safeImageSrc(path: string): string {
  return SAFE_IMAGE_RE.test(path.trim()) ? path.trim() : '';
}

// Builds a CSS url(...) value. Quotes, backslashes, parentheses and
// whitespace are percent-encoded so a stored path cannot break out of the
// url() token.
export function cssImageUrl(path: string): string {
  const escaped = path.replace(/[\\"'()<>\s]/g, char => encodeURIComponent(char));
  return `url("${escaped}")`;
}
