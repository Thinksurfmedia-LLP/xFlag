import test from 'node:test';
import assert from 'node:assert/strict';
import {
  discountPercent, formatPrice, stockState, LOW_STOCK_THRESHOLD,
  isNewProduct, sizeLabel, colorImageFor, cardSubtitle, NEW_BADGE_DAYS,
  starFills, STAR_COUNT, bestDiscountLabel,
  parseCatalogQuery, toQueryString, sortSizes, PAGE_SIZE, SORT_OPTIONS, DEFAULT_SORT, toSearchParams,
  toggleValue, hasActiveFilters, recordPush, reconcileUrl,
  parsePriceText, mergePendingPrice,
  optionsOf, matchOption, parseQty, findVariant, initialSelection, shipCopy, MAX_QTY,
  lineAvailability, variantStockLine, isSelectable, addableQty,
  markerPercent, markerOffset, REVIEW_TOPICS,
  addBusinessDays, todayInStore, arrivalLabel,
  toCents, fromCents,
} from '../lib/store/catalogUtils.ts';

const DAY = 24 * 60 * 60 * 1000;
const NOW = new Date('2026-11-17T12:00:00Z');
const ago = (days) => new Date(NOW.getTime() - days * DAY);

// pricing
test('discountPercent rounds and returns null without a real discount', () => {
  assert.equal(discountPercent(99, 129), 23);
  assert.equal(discountPercent(50, 100), 50);
  assert.equal(discountPercent(100, 100), null);
  assert.equal(discountPercent(100, null), null);
});

test('formatPrice shows whole dollars without cents', () => {
  assert.equal(formatPrice(45), '$45');
  assert.equal(formatPrice(45.5), '$45.50');
});

test('stockState reports out, low and in_stock', () => {
  assert.deepEqual(stockState([{ stock: 0 }, { stock: 0 }]), { state: 'out', total: 0 });
  assert.deepEqual(stockState([{ stock: 2 }, { stock: 3 }]), { state: 'low', total: 5 });
  assert.deepEqual(stockState([{ stock: 6 }]), { state: 'in_stock', total: 6 });
  assert.deepEqual(stockState([]), { state: 'out', total: 0 });
  assert.equal(LOW_STOCK_THRESHOLD, 5);
});

// badges
test('NEW badge window is 30 days and auto is strict', () => {
  assert.equal(NEW_BADGE_DAYS, 30);
  assert.equal(isNewProduct({ newBadge: 'auto', createdAt: ago(29) }, NOW), true);
  assert.equal(isNewProduct({ newBadge: 'auto', createdAt: ago(30) }, NOW), false);
  assert.equal(isNewProduct({ newBadge: 'auto', createdAt: ago(1).toISOString() }, NOW), true);
  assert.equal(isNewProduct({ newBadge: 'auto' }, NOW), false);
  assert.equal(isNewProduct({ newBadge: 'auto', createdAt: 'nope' }, NOW), false);
  assert.equal(isNewProduct({ createdAt: ago(2) }, NOW), true);
});

test('NEW badge on and off override age', () => {
  assert.equal(isNewProduct({ newBadge: 'on', createdAt: ago(400) }, NOW), true);
  assert.equal(isNewProduct({ newBadge: 'off', createdAt: ago(1) }, NOW), false);
});

test('sizeLabel maps known sizes case-insensitively and passes others through', () => {
  assert.equal(sizeLabel('XS'), 'Extra Small');
  assert.equal(sizeLabel('s'), 'Small');
  assert.equal(sizeLabel('XXL'), '2X Large');
  assert.equal(sizeLabel('3XL'), '3X Large');
  assert.equal(sizeLabel('Youth L'), 'Youth L');
});

test('colorImageFor maps case-insensitively, else first image, else empty', () => {
  const p = { images: ['/a.jpg', '/b.jpg'], colorImages: [{ color: 'St. Red', image: '/b.jpg' }] };
  assert.equal(colorImageFor(p, 'st. red'), '/b.jpg');
  assert.equal(colorImageFor(p, 'Blue'), '/a.jpg');
  assert.equal(colorImageFor(p, ''), '/a.jpg');
  assert.equal(colorImageFor({ images: ['/a.jpg'] }, 'Red'), '/a.jpg');
  assert.equal(colorImageFor({}, 'Red'), '');
  assert.equal(colorImageFor(null, 'Red'), '');
});

test('cardSubtitle falls back from subtitle to shortDescription to empty', () => {
  assert.equal(cardSubtitle({ subtitle: 'Sub', shortDescription: 'Short' }), 'Sub');
  assert.equal(cardSubtitle({ subtitle: '', shortDescription: 'Short' }), 'Short');
  assert.equal(cardSubtitle({ shortDescription: '' }), '');
  assert.equal(cardSubtitle(null), '');
});

// starRating and categoryStats
test('starFills splits whole, half and empty stars', () => {
  assert.equal(STAR_COUNT, 5);
  assert.deepEqual(starFills(3.5), ['full', 'full', 'full', 'half', 'empty']);
  assert.deepEqual(starFills(4.8), ['full', 'full', 'full', 'full', 'full']);
  assert.deepEqual(starFills(Number.NaN), ['empty', 'empty', 'empty', 'empty', 'empty']);
  assert.deepEqual(starFills(9)[4], 'full');
});

test('bestDiscountLabel formats an Up to label', () => {
  assert.equal(bestDiscountLabel(40), '(Up to 40% OFF)');
  assert.equal(bestDiscountLabel(null), '');
});

// catalogQuery
test('junk params fall back safely', () => {
  const q = parseCatalogQuery({ page: '-3', min: 'abc', max: '1e999', sort: 'drop', category: '../x', color: ['<script>', 'Red'] });
  assert.equal(q.page, 1);
  assert.equal(q.minPrice, null);
  assert.equal(q.maxPrice, null);
  assert.equal(q.sort, 'featured');
  assert.equal(q.category, null);
  assert.deepEqual(q.colors, ['<script>', 'Red']);
});

test('parseCatalogQuery accepts URLSearchParams and swaps an inverted price range', () => {
  const q = parseCatalogQuery(new URLSearchParams('min=50&max=10'));
  assert.equal(q.minPrice, 10);
  assert.equal(q.maxPrice, 50);
});

test('sort defaults to featured and accepts every listed option', () => {
  assert.equal(DEFAULT_SORT, 'featured');
  assert.equal(parseCatalogQuery({}).sort, 'featured');
  assert.equal(parseCatalogQuery(new URLSearchParams('')).sort, 'featured');
  assert.equal(parseCatalogQuery({ sort: 'newest' }).sort, 'newest');
  assert.equal(parseCatalogQuery({ sort: 'price-desc' }).sort, 'price-desc');
  assert.deepEqual(SORT_OPTIONS.map((o) => o.value), ['featured', 'newest', 'price-asc', 'price-desc', 'name']);
  assert.equal(SORT_OPTIONS[0].label, 'Featured');
});

test('toQueryString omits sort=featured but keeps other sorts', () => {
  const featured = parseCatalogQuery({});
  assert.equal(toQueryString(featured), '');
  assert.equal(toQueryString(featured, { sort: 'name' }), 'sort=name');
  assert.equal(toQueryString(parseCatalogQuery({ sort: 'newest' })), 'sort=newest');
});

test('toQueryString drops defaults and resets page on filter change', () => {
  const q = parseCatalogQuery({ page: '4', color: 'Red' });
  assert.equal(toQueryString(q, { sizes: ['M'] }), 'color=Red&size=M');
  assert.equal(toQueryString(q, { page: 5 }), 'color=Red&page=5');
});

test('toQueryString keeps a fixed param order including tag', () => {
  const q = parseCatalogQuery({ sort: 'name', size: 'M', tag: 'Men', color: 'Red', q: 'shirt', category: 'tops', min: '5', max: '50', page: '2' });
  assert.equal(toQueryString(q, { page: 2 }), 'category=tops&q=shirt&tag=Men&color=Red&size=M&min=5&max=50&sort=name&page=2');
  assert.equal(toQueryString(q, { tag: null }).includes('tag='), false);
});

test('toSearchParams appends every array value and skips undefined', () => {
  const params = toSearchParams({ color: ['Red', 'Blue'], size: ['M'], q: 'hat', min: undefined });
  assert.deepEqual(params.getAll('color'), ['Red', 'Blue']);
  assert.deepEqual(params.getAll('size'), ['M']);
  assert.equal(params.get('q'), 'hat');
  assert.equal(params.has('min'), false);
});

test('toSearchParams output round-trips through parseCatalogQuery', () => {
  const params = toSearchParams({ color: ['Red', 'Blue'], size: ['S', 'M'], sort: 'featured' });
  const q = parseCatalogQuery(params);
  assert.deepEqual(q.colors, ['Red', 'Blue']);
  assert.deepEqual(q.sizes, ['S', 'M']);
  assert.equal(q.sort, 'featured');
});

test('pagination size and page cap', () => {
  assert.equal(PAGE_SIZE, 12);
  assert.equal(parseCatalogQuery({ page: ['9999', '2'] }).page, 500);
});

test('sortSizes orders known sizes first', () => {
  assert.deepEqual(sortSizes(['XL', 'Youth L', 'S', 'M']), ['S', 'M', 'XL', 'Youth L']);
});

test('negative price is null and empty q is null', () => {
  const q = parseCatalogQuery({ min: '-5', max: '20', q: '   ' });
  assert.equal(q.minPrice, null);
  assert.equal(q.maxPrice, 20);
  assert.equal(q.q, null);
});

test('tag is trimmed, capped at 30 chars and ignores junk', () => {
  assert.equal(parseCatalogQuery({ tag: '  Men ' }).tag, 'Men');
  assert.equal(parseCatalogQuery({ tag: 'x'.repeat(31) }).tag, null);
  assert.equal(parseCatalogQuery({ tag: ['a', 'b'] }).tag, 'a');
});

test('array values dedupe and cap; category slug length is enforced', () => {
  const q = parseCatalogQuery({
    category: 'a'.repeat(90),
    color: ['Red', 'Red', '', 'x'.repeat(41), 'Blue'],
    size: Array.from({ length: 15 }, (_, i) => `S${i}`),
  });
  assert.equal(q.category, 'a'.repeat(90));
  assert.deepEqual(q.colors, ['Red', 'Blue']);
  assert.equal(q.sizes.length, 10);
  assert.equal(parseCatalogQuery({ category: 'a'.repeat(91) }).category, null);
});

// filterSync
test('toggleValue adds and removes without mutating', () => {
  const list = ['M'];
  assert.deepEqual(toggleValue(list, 'L'), ['M', 'L']);
  assert.deepEqual(toggleValue(list, 'M'), []);
  assert.deepEqual(list, ['M']);
});

test('hasActiveFilters ignores sort and page but counts tag', () => {
  const base = { category: null, q: '', colors: [], sizes: [], minPrice: null, maxPrice: null, tag: null };
  assert.equal(hasActiveFilters({ ...base }), false);
  assert.equal(hasActiveFilters({ ...base, category: 'jerseys' }), true);
  assert.equal(hasActiveFilters({ ...base, sizes: ['M'] }), true);
  assert.equal(hasActiveFilters({ ...base, minPrice: 0 }), true);
  assert.equal(hasActiveFilters({ ...base, tag: 'Men' }), true);
});

test('an intermediate arrival keeps the working query; the latest push is adopted', () => {
  let inFlight = recordPush([], 'size=M', '');
  inFlight = recordPush(inFlight, 'size=M&size=L', '');
  const first = reconcileUrl(inFlight, 'size=M');
  assert.equal(first.adopt, false);
  const last = reconcileUrl(first.inFlight, 'size=M&size=L');
  assert.equal(last.adopt, true);
  assert.deepEqual(last.inFlight, []);
});

test('a URL we did not push is adopted and clears pending pushes', () => {
  const inFlight = recordPush([], 'size=M', '');
  assert.deepEqual(reconcileUrl(inFlight, 'category=x'), { adopt: true, inFlight: [] });
});

test('pushing the URL already shown with nothing pending records nothing', () => {
  assert.deepEqual(recordPush([], 'size=M', 'size=M'), []);
  assert.deepEqual(recordPush(['size=M'], '', ''), ['size=M', '']);
});

// priceFilter
test('parsePriceText and mergePendingPrice', () => {
  assert.equal(parsePriceText(' 12.5 '), 12.5);
  assert.equal(parsePriceText(''), null);
  assert.equal(parsePriceText('-1'), null);
  const merged = mergePendingPrice({ q: 'x', minPrice: null, maxPrice: null }, { min: '5', max: 'abc' });
  assert.deepEqual(merged, { q: 'x', minPrice: 5, maxPrice: null });
});

// productSelection
const v = (color, size, stock = 5) => ({ color, size, stock, sku: `${color}-${size}` });
const VARIANTS = [v('Black', 'M'), v('Black', 'S'), v('Black', 'L', 0), v('Blue', 'S'), v('Blue', 'L')];

test('optionsOf lists colours in order and sizes in size order', () => {
  assert.deepEqual(optionsOf(VARIANTS), { colors: ['Black', 'Blue'], sizes: ['S', 'M', 'L'] });
  assert.deepEqual(optionsOf(undefined), { colors: [], sizes: [] });
});

test('matchOption matches exactly, then case-insensitively, else empty', () => {
  assert.equal(matchOption(['Black', 'Blue'], ' blue '), 'Blue');
  assert.equal(matchOption(['Black', 'Blue'], 'Red'), '');
  assert.equal(matchOption(['Black'], ['black', 'x']), 'Black');
});

test('parseQty clamps to 1..MAX_QTY and ignores junk', () => {
  assert.equal(MAX_QTY, 99);
  assert.equal(parseQty('3'), 3);
  assert.equal(parseQty('0'), 1);
  assert.equal(parseQty('500'), 99);
  assert.equal(parseQty('2.7'), 1);
  assert.equal(parseQty(['4', '9']), 4);
});

test('findVariant returns the match or null', () => {
  assert.equal(findVariant(VARIANTS, 'Blue', 'S').sku, 'Blue-S');
  assert.equal(findVariant(VARIANTS, 'Blue', 'M'), null);
});

test('initialSelection starts with no size and the first in-stock colour', () => {
  assert.deepEqual(initialSelection(VARIANTS, {}), { color: 'Black', size: '', qty: 1 });
  assert.deepEqual(initialSelection(VARIANTS, { color: 'blue', size: 'l', qty: '3' }), { color: 'Blue', size: 'L', qty: 3 });
  assert.deepEqual(initialSelection(VARIANTS, { color: 'Black', size: 'L' }), { color: 'Black', size: '', qty: 1 });
});

test('shipCopy uses template copy until a size is chosen', () => {
  assert.deepEqual(shipCopy(false), { ship: 'Select a size', pick: 'Select a size' });
  assert.deepEqual(shipCopy(true), { ship: 'Ships in 3–5 business days', pick: 'Pick up details at checkout' });
});

// stockPolicy
test('stop policy refuses qty over stock and zero stock', () => {
  assert.deepEqual(lineAvailability({ stock: 2, policy: 'stop', qty: 3 }), { ok: false, error: 'Only 2 left' });
  assert.deepEqual(lineAvailability({ stock: 0, policy: 'stop', qty: 1 }), { ok: false, error: 'Sold out' });
  assert.deepEqual(lineAvailability({ stock: 3, policy: 'stop', qty: 3 }), { ok: true, backorderQty: 0 });
  assert.deepEqual(lineAvailability({ stock: 1, policy: 'weird', qty: 2 }), { ok: false, error: 'Only 1 left' });
});

test('backorder policy records the shortfall', () => {
  assert.deepEqual(lineAvailability({ stock: 1, policy: 'backorder', qty: 3 }), { ok: true, backorderQty: 2 });
  assert.deepEqual(lineAvailability({ stock: -2, policy: 'backorder', qty: 3 }), { ok: true, backorderQty: 3 });
});

test('variant stock labels and selectability', () => {
  assert.equal(variantStockLine({ stock: 0, policy: 'backorder' }), 'Back-order — ships when restocked');
  assert.equal(variantStockLine({ stock: 5, policy: 'stop' }), 'Only 5 left');
  assert.equal(variantStockLine({ stock: 6, policy: 'stop' }), 'In stock');
  assert.equal(isSelectable({ stock: 0, policy: 'backorder' }), true);
  assert.equal(isSelectable({ stock: 0, policy: 'stop' }), false);
});

test('addableQty caps stop policy at stock minus cart, backorder at the line cap', () => {
  assert.equal(addableQty({ stock: 3, policy: 'stop', inCart: 2, requested: 5 }), 1);
  assert.equal(addableQty({ stock: 3, inCart: 2, requested: 5 }), 1);
  assert.equal(addableQty({ stock: 0, policy: 'backorder', inCart: 98, requested: 5 }), 1);
  assert.equal(addableQty({ stock: 0, policy: 'backorder', inCart: 0, requested: 5 }), 5);
});

// reviewSummary and reviewInput
test('markerPercent maps 1..3 onto 0..100', () => {
  assert.equal(markerPercent(1), 0);
  assert.equal(markerPercent(2), 50);
  assert.equal(markerPercent(3), 100);
  assert.equal(markerPercent(null), null);
});

test('markerOffset interpolates between measured centers', () => {
  assert.equal(markerOffset(2, [10, 50, 90]), 50);
  assert.equal(markerOffset(1.5, [10, 50, 90]), 30);
  assert.equal(markerOffset(null, [10, 50, 90]), null);
  assert.equal(markerOffset(2, [10, 50]), null);
});

test('REVIEW_TOPICS lists the nine topics', () => {
  assert.equal(REVIEW_TOPICS.length, 9);
  assert.ok(REVIEW_TOPICS.includes('Fabric Weight'));
});

// shippingDates
const SHIP_NOW = new Date('2026-11-18T15:00:00Z');

test('addBusinessDays skips weekends and crosses month boundaries', () => {
  assert.equal(addBusinessDays('2026-11-20', 1), '2026-11-23');
  assert.equal(addBusinessDays('2026-11-21', 1), '2026-11-23');
  assert.equal(addBusinessDays('2026-11-30', 1), '2026-12-01');
  assert.equal(addBusinessDays('2026-11-18', 0), '2026-11-18');
});

test('todayInStore uses New York time', () => {
  assert.equal(todayInStore(new Date('2026-11-19T03:00:00Z')), '2026-11-18');
});

test('arrivalLabel formats ranges, single days, pickup and unpadded dates', () => {
  assert.equal(arrivalLabel({ type: 'ship', minDays: 3, maxDays: 6 }, SHIP_NOW), 'Arrives Mon, 11/23 – Thu, 11/26');
  assert.equal(arrivalLabel({ type: 'ship', minDays: 3, maxDays: 3 }, SHIP_NOW), 'Arrives Mon, 11/23');
  assert.equal(arrivalLabel({ type: 'pickup', minDays: 0, maxDays: 0 }, SHIP_NOW), 'Pickup details will be emailed');
  assert.equal(arrivalLabel({ type: 'ship', minDays: 1, maxDays: 1 }, new Date('2026-02-03T15:00:00Z')), 'Arrives Wed, 2/4');
});

// money
test('toCents rounds half-up and fromCents inverts', () => {
  assert.equal(toCents(1.005), 101);
  assert.equal(toCents(-1.005), -101);
  assert.equal(toCents('12.34'), 1234);
  assert.equal(toCents('abc'), 0);
  assert.equal(fromCents(1234), 12.34);
  assert.equal(fromCents(undefined), 0);
});
