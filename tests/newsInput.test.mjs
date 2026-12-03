import { test } from 'node:test';
import assert from 'node:assert/strict';
import {
  formatNewsDate,
  parseDateInput,
  parseNewsInput,
  splitParagraphs,
  toDateInput,
} from '../lib/news/newsInput.ts';

const VALID = {
  title: 'Cash Counties XXI!',
  slug: '',
  image: '/assets/images/uploads/news-1.jpg',
  date: '2025-09-20',
  excerpt: 'Fall season sign-ups.',
  content: 'First paragraph.\n\nSecond paragraph.',
  author: '',
  published: true,
};

test('accepts a valid article and derives the slug from the title', () => {
  const result = parseNewsInput(VALID);
  assert.equal(result.ok, true);
  assert.equal(result.value.slug, 'cash-counties-xxi');
  assert.equal(result.value.author, 'XFLAGFOOTBALL');
  assert.equal(result.value.date.toISOString(), '2025-09-20T00:00:00.000Z');
});

test('a typed slug is normalised and never ends with a dash', () => {
  assert.equal(parseNewsInput({ ...VALID, slug: ' My Post!! ' }).value.slug, 'my-post');
  const long = parseNewsInput({ ...VALID, slug: `${'a'.repeat(69)} b` });
  assert.equal(long.ok, true);
  assert.match(long.value.slug, /^[a-z0-9]+(?:-[a-z0-9]+)*$/);
});

test('rejects missing title, bad date and unsafe image', () => {
  assert.deepEqual(parseNewsInput({ ...VALID, title: '  ' }), { ok: false, error: 'Title is required.' });
  assert.equal(parseNewsInput({ ...VALID, date: '2025-02-30' }).ok, false);
  assert.equal(parseNewsInput({ ...VALID, date: 'yesterday' }).ok, false);
  assert.equal(parseNewsInput({ ...VALID, image: 'javascript:alert(1)' }).ok, false);
  assert.equal(parseNewsInput(null).ok, false);
  assert.equal(parseNewsInput([]).ok, false);
});

test('rejects a title with no letters or numbers for the slug', () => {
  assert.equal(parseNewsInput({ ...VALID, title: '!!!' }).ok, false);
});

test('only an explicit false makes an article a draft', () => {
  assert.equal(parseNewsInput({ ...VALID, published: false }).value.published, false);
  assert.equal(parseNewsInput({ ...VALID, published: undefined }).value.published, true);
});

test('dates round-trip and format in UTC', () => {
  assert.equal(parseDateInput('2024-02-29')?.toISOString(), '2024-02-29T00:00:00.000Z');
  assert.equal(parseDateInput('2023-02-29'), null);
  assert.equal(toDateInput(new Date('2025-09-20T00:00:00.000Z')), '2025-09-20');
  assert.equal(formatNewsDate(new Date('2025-02-03T00:00:00.000Z')), 'Feb 03, 2025');
  assert.equal(formatNewsDate('not a date'), '');
});

test('splits article text into paragraphs on blank lines', () => {
  assert.deepEqual(splitParagraphs('One\nstill one\n\n\nTwo\r\n\r\nThree  '), ['One still one', 'Two', 'Three']);
  assert.deepEqual(splitParagraphs(''), []);
});
