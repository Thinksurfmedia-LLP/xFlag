import { test } from 'node:test';
import assert from 'node:assert/strict';
import { filterSeasonsWithLeagues } from '../lib/seasonsWithLeagues.ts';

const seasons = [
  { _id: 'fall26', name: 'Fall 2026' },
  { _id: 'spring26', name: 'Spring 2026' },
  { _id: 'fall25', name: 'Fall 2025' },
];

test('keeps only seasons that have a league, in the original order', () => {
  const leagues = [{ season: { _id: 'spring26' } }, { season: { _id: 'fall26' } }];
  assert.deepEqual(filterSeasonsWithLeagues(seasons, leagues).map((s) => s.name), ['Fall 2026', 'Spring 2026']);
});

test('matches season ids regardless of string or object form', () => {
  const leagues = [{ season: { _id: { toString: () => 'fall25' } } }];
  assert.deepEqual(filterSeasonsWithLeagues(seasons, leagues).map((s) => s._id), ['fall25']);
});

test('returns every season when no league carries a season', () => {
  assert.equal(filterSeasonsWithLeagues(seasons, []).length, 3);
  assert.equal(filterSeasonsWithLeagues(seasons, [{ season: null }]).length, 3);
});

test('returns every season when the leagues match none of them', () => {
  const leagues = [{ season: { _id: 'unknown' } }];
  assert.equal(filterSeasonsWithLeagues(seasons, leagues).length, 3);
});
