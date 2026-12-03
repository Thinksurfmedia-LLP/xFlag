import { test } from 'node:test';
import assert from 'node:assert/strict';
import { sanitizePageData } from '../lib/cms/sanitize.ts';

// Page shape with object-array lists (like the National Tournaments flyers).
const DEFAULTS = {
  flyers: {
    enabled: true,
    flyers: [
      { id: 'flyer-1', image: '/a.jpg', title: 'Cash Counties', buttonLabel: 'Register now', buttonLink: '/signup' },
    ],
  },
  news: {
    enabled: true,
    heading: 'Latest News',
    seeMoreLabel: 'See More',
    seeMoreLink: '/news',
    cards: [{ id: 'news-1', image: '/n.jpg', title: 'FNL', date: 'Sep 20, 2025', link: '#' }],
  },
};

test('keeps admin-added flyers in the order given', () => {
  const input = {
    flyers: {
      enabled: true,
      flyers: [
        { id: 'b', image: '/b.jpg', title: 'Second', buttonLabel: '', buttonLink: '' },
        { id: 'a', image: '/a.jpg', title: 'First', buttonLabel: 'Go', buttonLink: '/signup' },
      ],
    },
  };
  const out = sanitizePageData(DEFAULTS, input);
  assert.deepEqual(out.flyers.flyers.map(f => f.id), ['b', 'a']);
  assert.equal(out.flyers.flyers[0].buttonLabel, '');
});

test('an emptied flyer list stays empty instead of restoring defaults', () => {
  const out = sanitizePageData(DEFAULTS, { flyers: { enabled: true, flyers: [] } });
  assert.deepEqual(out.flyers.flyers, []);
});

test('drops non-object cards, unknown keys and wrong-typed values', () => {
  const input = {
    news: {
      enabled: false,
      heading: 'News',
      cards: ['junk', null, { image: 42, title: 'Kept', date: 'Feb 03, 2025', link: '/x', extra: 'nope' }],
    },
  };
  const out = sanitizePageData(DEFAULTS, input);
  assert.equal(out.news.enabled, false);
  assert.equal(out.news.cards.length, 1);
  const [card] = out.news.cards;
  assert.equal(card.title, 'Kept');
  assert.equal(card.image, '/n.jpg'); // wrong type -> template value
  assert.equal('extra' in card, false);
  assert.equal(card.id, 'item-1'); // missing id gets a positional fallback
});

test('missing sections fall back to the defaults', () => {
  const out = sanitizePageData(DEFAULTS, {});
  assert.deepEqual(out, DEFAULTS);
});

test('safeImageSrc keeps site and http(s) paths and blanks anything else', async () => {
  const { safeImageSrc } = await import('../lib/cms/safeUrl.ts');
  assert.equal(safeImageSrc('/assets/images/national/a.jpg'), '/assets/images/national/a.jpg');
  assert.equal(safeImageSrc(' https://cdn.example.com/x.png '), 'https://cdn.example.com/x.png');
  assert.equal(safeImageSrc('javascript:alert(1)'), '');
  assert.equal(safeImageSrc('//evil.example.com/x.png'), '');
  assert.equal(safeImageSrc(''), '');
});

test('safe URL allow-lists reject backslash host tricks', async () => {
  const { safeHref, safeImageSrc } = await import('../lib/cms/safeUrl.ts');
  const backslash = String.fromCharCode(92);
  assert.equal(safeHref(`/${backslash}evil.example.com`), '#');
  assert.equal(safeImageSrc(`/${backslash}evil.example.com/x.png`), '');
  assert.equal(safeHref('/signup'), '/signup');
});
