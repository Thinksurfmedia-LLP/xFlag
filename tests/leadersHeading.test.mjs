import { test } from 'node:test';
import assert from 'node:assert/strict';
import { resolveLeadersHeading, DEFAULT_LEADERS_HEADING } from '../lib/leadersHeading.ts';

test('default and legacy placeholder headings render with the season name', () => {
  assert.equal(resolveLeadersHeading('Statistical Leaders', 'Winter'), 'Winter Statistical Leaders');
  assert.equal(resolveLeadersHeading('seasons Statistical Leaders', 'Winter'), 'Winter Statistical Leaders');
  assert.equal(resolveLeadersHeading('', 'Winter'), 'Winter Statistical Leaders');
  assert.equal(resolveLeadersHeading(undefined, 'Winter'), 'Winter Statistical Leaders');
});

test('falls back to the plain default when no season name is known', () => {
  assert.equal(resolveLeadersHeading('seasons Statistical Leaders', ''), DEFAULT_LEADERS_HEADING);
  assert.equal(resolveLeadersHeading('Statistical Leaders', undefined), 'Statistical Leaders');
});

test('custom CMS text is shown as entered', () => {
  assert.equal(resolveLeadersHeading('  Top Players  ', 'Winter'), 'Top Players');
});
