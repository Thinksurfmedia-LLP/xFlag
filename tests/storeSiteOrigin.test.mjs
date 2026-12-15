import test from 'node:test';
import assert from 'node:assert/strict';
import { resolveSiteOrigin } from '../lib/store/siteOrigin.ts';

test('resolveSiteOrigin returns the first configured absolute origin without trailing slash', () => {
  assert.equal(resolveSiteOrigin({ NEXT_PUBLIC_SITE_URL: 'https://a.example/' }), 'https://a.example');
  assert.equal(resolveSiteOrigin({ SITE_URL: 'https://b.example//' }), 'https://b.example');
});

test('resolveSiteOrigin prefers NEXT_PUBLIC_SITE_URL over SITE_URL', () => {
  const env = { NEXT_PUBLIC_SITE_URL: 'https://a.example', SITE_URL: 'https://b.example' };
  assert.equal(resolveSiteOrigin(env), 'https://a.example');
});

test('resolveSiteOrigin skips blank and relative values and falls through to the next key', () => {
  const env = { NEXT_PUBLIC_SITE_URL: '  ', SITE_URL: 'xflag.example', NEXT_PUBLIC_BASE_URL: 'https://c.example' };
  assert.equal(resolveSiteOrigin(env), 'https://c.example');
});

test('resolveSiteOrigin returns null when no absolute http(s) origin is configured', () => {
  assert.equal(resolveSiteOrigin({}), null);
  assert.equal(resolveSiteOrigin({ SITE_URL: 'ftp://files.example' }), null);
});
