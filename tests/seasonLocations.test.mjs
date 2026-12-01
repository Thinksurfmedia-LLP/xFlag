import { test } from 'node:test';
import assert from 'node:assert/strict';
import { parseSeasonLocations } from '../lib/seasonLocations.ts';

test('parses the live {locations: [...]} shape', () => {
  const payload = { locations: ['4S Poway', 'Carlsbad', 'Temecula'] };
  assert.deepEqual(parseSeasonLocations(payload), ['4S Poway', 'Carlsbad', 'Temecula']);
});

test('still accepts the {success, data} shape', () => {
  assert.deepEqual(parseSeasonLocations({ success: true, data: ['Riverside'] }), ['Riverside']);
});

test('ignores failed or malformed responses', () => {
  assert.deepEqual(parseSeasonLocations({ success: false, data: ['Riverside'] }), []);
  assert.deepEqual(parseSeasonLocations({ locations: 'Carlsbad' }), []);
  assert.deepEqual(parseSeasonLocations(null), []);
  assert.deepEqual(parseSeasonLocations('oops'), []);
});

test('trims names, drops blanks and non-strings, and de-duplicates', () => {
  const payload = { locations: [' Carlsbad ', '', '   ', 42, { name: 'Temecula' }, { name: 7 }, 'Carlsbad'] };
  assert.deepEqual(parseSeasonLocations(payload), ['Carlsbad', 'Temecula']);
});
