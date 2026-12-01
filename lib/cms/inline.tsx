import type { ReactNode } from 'react';
import { SAFE_HREF_RE } from './safeUrl';
import { splitByQuery } from '../rulesSearch';

// Tiny inline formatter for CMS text: **bold** and [label](url).
// Only safe URL schemes are turned into links; anything else renders as text.
const TOKEN_RE = /\*\*(.+?)\*\*|\[([^\]]+)\]\(([^)\s]+)\)/g;

// Wraps case-insensitive matches of `query` in <mark>. Returns plain strings
// when there is no query, so callers without highlighting see no change.
export function highlightNodes(text: string, query: string, keyBase: string): ReactNode[] {
  return splitByQuery(text, query).map((segment, i) =>
    segment.isMatch ? (
      <mark key={`${keyBase}-${i}`} className="search-hit">{segment.text}</mark>
    ) : (
      segment.text
    )
  );
}

export function renderInline(text: string, highlight = ''): ReactNode {
  const nodes: ReactNode[] = [];
  let last = 0;
  let key = 0;
  for (const match of text.matchAll(TOKEN_RE)) {
    const index = match.index ?? 0;
    if (index > last) nodes.push(...highlightNodes(text.slice(last, index), highlight, `t${key}`));
    const [whole, bold, label, href] = match;
    if (bold !== undefined) {
      nodes.push(<strong key={key++}>{highlightNodes(bold, highlight, `b${key}`)}</strong>);
    } else if (SAFE_HREF_RE.test(href)) {
      const external = /^https?:\/\//i.test(href);
      nodes.push(
        <a key={key++} href={href} {...(external ? { target: '_blank', rel: 'noopener noreferrer' } : {})}>
          {highlightNodes(label, highlight, `l${key}`)}
        </a>
      );
    } else {
      nodes.push(...highlightNodes(whole, highlight, `w${key}`));
      key++;
    }
    last = index + whole.length;
  }
  if (last < text.length) nodes.push(...highlightNodes(text.slice(last), highlight, `t${key}`));
  return nodes.length === 1 ? nodes[0] : nodes;
}

// Plain-text version (for the PDF): drops ** markers, keeps link URLs.
export function toPlainText(text: string): string {
  return text.replace(/\*\*(.+?)\*\*/g, '$1').replace(/\[([^\]]+)\]\(([^)\s]+)\)/g, '$1 ($2)');
}
