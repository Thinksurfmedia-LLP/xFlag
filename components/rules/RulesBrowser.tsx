'use client';

import { useEffect, useState, type KeyboardEvent } from 'react';
import { highlightNodes } from '@/lib/cms/inline';
import type { Rulebook } from '@/lib/cms/pageTypes';
import { normalizeQuery, rulebookMatches, SEARCH_DEBOUNCE_MS } from '@/lib/rulesSearch';
import { PdfDownload, RuleContentBlock } from './RuleParts';

type GroupKey = 'rules' | 'policies';

interface GroupInput {
  key: GroupKey;
  heading: string;
  books: Rulebook[];
}

interface RulesBrowserProps {
  rulebooks: Rulebook[];
  rulebooksHeading: string;
  policies: Rulebook[];
  policiesHeading: string;
}

interface ItemView {
  book: Rulebook;
  index: number;
  matched: boolean;
  open: boolean;
}

interface GroupView {
  key: GroupKey;
  heading: string;
  items: ItemView[];
}

function useDebouncedValue<T>(value: T, delayMs: number): T {
  const [debounced, setDebounced] = useState(value);
  useEffect(() => {
    const timer = window.setTimeout(() => setDebounced(value), delayMs);
    return () => window.clearTimeout(timer);
  }, [value, delayMs]);
  return debounced;
}

function itemKey(group: GroupKey, index: number): string {
  return `${group}-${index}`;
}

// Searching forces matching items open and hides the rest. Items the reader
// closes during a search are tracked in `dismissed`, leaving the normal
// single-open state untouched for when the search is cleared.
function buildGroupViews(
  groups: GroupInput[],
  query: string,
  openByGroup: Record<GroupKey, number | null>,
  dismissed: ReadonlySet<string>
): GroupView[] {
  return groups.map((group) => ({
    key: group.key,
    heading: group.heading,
    items: group.books.map((book, index) => {
      const matched = rulebookMatches(book, query);
      const open = query
        ? matched && !dismissed.has(itemKey(group.key, index))
        : openByGroup[group.key] === index;
      return { book, index, matched, open };
    }),
  }));
}

function statusMessage(query: string, matchCount: number): string {
  if (matchCount === 0) return `No rules match “${query}”.`;
  const noun = matchCount === 1 ? 'match' : 'matches';
  return `${matchCount} ${noun} for “${query}”.`;
}

interface AccordionItemProps {
  group: GroupKey;
  item: ItemView;
  query: string;
  onToggle: (index: number) => void;
}

function AccordionItem({ group, item, query, onToggle }: AccordionItemProps) {
  const n = `${group}${item.index + 1}`;
  return (
    <div className="accordion-item">
      <h2 className="accordion-header" id={`heading-${n}`}>
        <button
          className={`accordion-button${item.open ? '' : ' collapsed'}`}
          type="button"
          suppressHydrationWarning
          aria-expanded={item.open}
          aria-controls={`collapse-${n}`}
          onClick={() => onToggle(item.index)}
        >
          {highlightNodes(item.book.title, query, `title-${n}`)}
        </button>
      </h2>
      <div
        id={`collapse-${n}`}
        suppressHydrationWarning
        className={`accordion-collapse collapse${item.open ? ' show' : ''}`}
        aria-labelledby={`heading-${n}`}
      >
        <div className="accordion-body">
          {item.book.sections.map((section, sIdx) => (
            <div key={sIdx}>
              {section.heading && <h5>{highlightNodes(section.heading, query, `h-${n}-${sIdx}`)}</h5>}
              {section.content.map((block, bIdx) => (
                <RuleContentBlock key={bIdx} block={block} query={query} />
              ))}
            </div>
          ))}
          <PdfDownload filename={`${item.book.filename}.pdf`} />
        </div>
      </div>
    </div>
  );
}

interface AccordionGroupProps {
  group: GroupView;
  query: string;
  onToggle: (group: GroupKey, index: number) => void;
}

function AccordionGroup({ group, query, onToggle }: AccordionGroupProps) {
  const visible = query ? group.items.filter((item) => item.matched) : group.items;
  if (visible.length === 0) return null;

  const headingId = `${group.key}-heading`;
  return (
    <section
      className={`section-padding bg-white text-dark rules-page-content${group.key === 'policies' ? ' pt-0' : ''}`}
      aria-labelledby={group.heading ? headingId : undefined}
    >
      <div className="container">
        {group.heading && (
          <h2 id={headingId} className="rules-section-heading">
            {highlightNodes(group.heading, query, `${group.key}-heading-text`)}
          </h2>
        )}
        <div className="accordion" id={`${group.key}Accordion`}>
          {visible.map((item) => (
            <AccordionItem
              key={item.book.filename}
              group={group.key}
              item={item}
              query={query}
              onToggle={(index) => onToggle(group.key, index)}
            />
          ))}
        </div>
      </div>
    </section>
  );
}

export default function RulesBrowser({ rulebooks, rulebooksHeading, policies, policiesHeading }: RulesBrowserProps) {
  const allGroups: GroupInput[] = [
    { key: 'rules', heading: rulebooksHeading, books: rulebooks },
    { key: 'policies', heading: policiesHeading, books: policies },
  ];
  const groups = allGroups.filter((group) => group.books.length > 0);

  const [inputValue, setInputValue] = useState('');
  const debouncedInput = useDebouncedValue(inputValue, SEARCH_DEBOUNCE_MS);
  // Clearing the box takes effect immediately; typing waits for the debounce.
  const query = inputValue.trim() ? normalizeQuery(debouncedInput) : '';
  const [openByGroup, setOpenByGroup] = useState<Record<GroupKey, number | null>>({ rules: null, policies: null });
  const [dismissed, setDismissed] = useState<ReadonlySet<string>>(() => new Set<string>());

  if (groups.length === 0) return null;

  const views = buildGroupViews(groups, query, openByGroup, dismissed);
  const matchCount = query
    ? views.reduce((total, group) => total + group.items.filter((item) => item.matched).length, 0)
    : 0;

  function handleInputChange(value: string): void {
    setInputValue(value);
    setDismissed(new Set<string>());
  }

  function handleKeyDown(event: KeyboardEvent<HTMLInputElement>): void {
    if (event.key === 'Escape' && inputValue) {
      event.preventDefault();
      handleInputChange('');
    }
  }

  function handleToggle(group: GroupKey, index: number): void {
    if (query) {
      const key = itemKey(group, index);
      setDismissed((prev) => {
        const next = new Set(prev);
        if (next.has(key)) next.delete(key);
        else next.add(key);
        return next;
      });
      return;
    }
    setOpenByGroup((prev) => ({ ...prev, [group]: prev[group] === index ? null : index }));
  }

  return (
    <>
      <section className="section-padding bg-white text-dark rules-page-content pb-0">
        <div className="container">
          <form role="search" className="rules-search" onSubmit={(event) => event.preventDefault()}>
            <label htmlFor="rules-search" className="rules-search-label">Search rules and policies</label>
            <input
              id="rules-search"
              type="search"
              className="rules-search-input"
              placeholder="Search rules and policies"
              value={inputValue}
              onChange={(event) => handleInputChange(event.target.value)}
              onKeyDown={handleKeyDown}
              autoComplete="off"
              spellCheck={false}
            />
          </form>
          {query && <p className="rules-search-status" role="status">{statusMessage(query, matchCount)}</p>}
        </div>
      </section>
      {views.map((group) => (
        <AccordionGroup key={group.key} group={group} query={query} onToggle={handleToggle} />
      ))}
    </>
  );
}
