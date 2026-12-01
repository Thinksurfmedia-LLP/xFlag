import { test } from 'node:test';
import assert from 'node:assert/strict';
import {
  isYouthHost,
  scopeHref,
  youthRewritePath,
  youthScopeForHost,
  youthSiteHref,
} from '../lib/youth.ts';

const MAIN = 'https://www.xflagfootball.com';
const subdomainScope = youthScopeForHost('youth.xflagfootball.com', MAIN);
const pathScope = youthScopeForHost('www.xflagfootball.com', MAIN);

test('isYouthHost matches the youth subdomain only, ignoring port and case', () => {
  assert.equal(isYouthHost('youth.xflagfootball.com'), true);
  assert.equal(isYouthHost('Youth.XFlagFootball.com:443'), true);
  assert.equal(isYouthHost('www.xflagfootball.com'), false);
  assert.equal(isYouthHost('xflagfootball.com'), false);
  assert.equal(isYouthHost(null), false);
});

test('youthRewritePath maps subdomain pages into /youth', () => {
  assert.equal(youthRewritePath('/'), '/youth');
  assert.equal(youthRewritePath('/schedules'), '/youth/schedules');
  assert.equal(youthRewritePath('/xstats/leaderboard'), '/youth/xstats/leaderboard');
});

test('youthRewritePath leaves already-prefixed, internal and static paths alone', () => {
  assert.equal(youthRewritePath('/youth'), null);
  assert.equal(youthRewritePath('/youth/schedules'), null);
  assert.equal(youthRewritePath('/_next/static/chunk.js'), null);
  assert.equal(youthRewritePath('/api/rules'), null);
  assert.equal(youthRewritePath('/admin/login'), null);
  assert.equal(youthRewritePath('/assets/css/style.css'), null);
  assert.equal(youthRewritePath('/favicon.ico'), null);
});

test('youthRewritePath passes Next internals and root files through', () => {
  assert.equal(youthRewritePath('/__nextjs_original-stack-frame'), null);
  assert.equal(youthRewritePath('/robots.txt'), null);
  assert.equal(youthRewritePath('/sitemap.xml'), null);
  assert.equal(youthRewritePath('/favicon'), null);
  assert.equal(youthRewritePath('/images/logo.svg'), null);
  assert.equal(youthRewritePath('/schedules'), '/youth/schedules');
});

test('scopeHref leaves links unchanged without a scope', () => {
  assert.equal(scopeHref('/schedules'), '/schedules');
});

test('scopeHref keeps youth pages inside the youth tree on the subdomain', () => {
  assert.equal(scopeHref('/', subdomainScope), '/');
  assert.equal(scopeHref('/schedules', subdomainScope), '/schedules');
  assert.equal(scopeHref('/signup', subdomainScope), '/signup');
  assert.equal(scopeHref('/xstats/leaderboard?season=abc&location=X', subdomainScope), '/xstats/leaderboard?season=abc&location=X');
});

test('scopeHref keeps youth pages inside /youth on the main domain', () => {
  assert.equal(scopeHref('/', pathScope), '/youth');
  assert.equal(scopeHref('/schedules', pathScope), '/youth/schedules');
  assert.equal(scopeHref('/xstats/leaderboard?season=abc', pathScope), '/youth/xstats/leaderboard?season=abc');
});

test('scopeHref sends non-youth pages to the main site', () => {
  assert.equal(scopeHref('/privacy-policy', subdomainScope), `${MAIN}/privacy-policy`);
  assert.equal(scopeHref('/xstats?year=2024', subdomainScope), `${MAIN}/xstats?year=2024`);
  assert.equal(scopeHref('/privacy-policy', pathScope), '/privacy-policy');
});

test('scopeHref passes external, protocol-relative and anchor links through', () => {
  assert.equal(scopeHref('https://example.com/x', subdomainScope), 'https://example.com/x');
  assert.equal(scopeHref('//cdn.example.com/x', subdomainScope), '//cdn.example.com/x');
  assert.equal(scopeHref('#', subdomainScope), '#');
  assert.equal(scopeHref('tel:+1555', subdomainScope), 'tel:+1555');
});

test('youthSiteHref uses the configured subdomain or falls back to /youth', () => {
  assert.equal(youthSiteHref('https://youth.xflagfootball.com/'), 'https://youth.xflagfootball.com');
  assert.equal(youthSiteHref('  '), '/youth');
  assert.equal(youthSiteHref(undefined), '/youth');
});
