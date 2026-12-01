// URL helpers for CMS-supplied links and CSS backgrounds. Client-safe.

// Same scheme allow-list the inline text formatter uses: anything else
// (e.g. javascript:) is replaced with a harmless "#".
export const SAFE_HREF_RE = /^(https?:\/\/|mailto:|tel:|\/(?!\/)|#)/i;

export function safeHref(href: string): string {
  return SAFE_HREF_RE.test(href.trim()) ? href.trim() : '#';
}

// Builds a CSS url(...) value. Quotes, backslashes, parentheses and
// whitespace are percent-encoded so a stored path cannot break out of the
// url() token.
export function cssImageUrl(path: string): string {
  const escaped = path.replace(/[\\"'()<>\s]/g, char => encodeURIComponent(char));
  return `url("${escaped}")`;
}
