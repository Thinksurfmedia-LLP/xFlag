import { test } from 'node:test';
import assert from 'node:assert/strict';
import { filterLeaguesByCategory, normalizeCategory } from '../lib/leagueCategory.ts';

const leagues = [
  { _id: '1', name: 'Adult Co-Ed', category: 'Adult' },
  { _id: '2', name: 'Youth U10', category: 'Youth' },
  { _id: '3', name: 'No Category' },
];

test('normalizeCategory trims and lowercases, and rejects non-strings', () => {
  assert.equal(normalizeCategory('  Youth '), 'youth');
  assert.equal(normalizeCategory(undefined), '');
  assert.equal(normalizeCategory(42), '');
});

test('filterLeaguesByCategory returns every league when no category is given', () => {
  assert.equal(filterLeaguesByCategory(leagues).length, 3);
  assert.equal(filterLeaguesByCategory(leagues, '   ').length, 3);
});

test('filterLeaguesByCategory keeps only matching leagues, ignoring case and whitespace', () => {
  const result = filterLeaguesByCategory(leagues, ' youth ');
  assert.deepEqual(result.map((l) => l._id), ['2']);
});

test('filterLeaguesByCategory drops leagues without a category when filtering', () => {
  assert.deepEqual(filterLeaguesByCategory(leagues, 'Adult').map((l) => l._id), ['1']);
});

test('filterLeaguesByCategory does not mutate its input', () => {
  const copy = [...leagues];
  filterLeaguesByCategory(leagues, 'Youth');
  assert.deepEqual(leagues, copy);
});
