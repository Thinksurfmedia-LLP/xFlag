import test from 'node:test';
import assert from 'node:assert/strict';
import {
  addLine, setQty, removeLine, setCoupon, setPreferredFulfilment, parseStoredCart, lineCount,
  readCart, writeCart, EMPTY_CART, MAX_LINES, CART_MAX_QTY, CART_STORAGE_KEY, CART_CHANGE_EVENT,
  addItem, removeItem, hasItem, parseStoredWishlist, chunk, pruneMissing, readWishlist, writeWishlist,
  MAX_ITEMS, WISHLIST_STORAGE_KEY, WISHLIST_CHANGE_EVENT,
} from '../lib/store/storage.ts';

const P = 'a'.repeat(24);
const v = (n) => n.toString(16).padStart(24, '0');
const empty = () => ({ items: [], couponCode: '', preferredFulfilment: '' });

test('storage keys and event names are the xFlag v1 names', () => {
  assert.equal(CART_STORAGE_KEY, 'xflag.cart.v1');
  assert.equal(CART_CHANGE_EVENT, 'cart:change');
  assert.equal(WISHLIST_STORAGE_KEY, 'xflag.wishlist.v1');
  assert.equal(WISHLIST_CHANGE_EVENT, 'wishlist:change');
  assert.equal(CART_MAX_QTY, 99);
  assert.equal(MAX_LINES, 50);
});

test('EMPTY_CART is frozen and addLine does not mutate its input', () => {
  assert.equal(Object.isFrozen(EMPTY_CART), true);
  const cart = addLine(empty(), { productId: P, variantId: v(1), qty: 2 });
  const next = addLine(cart, { productId: P, variantId: v(1), qty: 3 });
  assert.equal(cart.items[0].qty, 2);
  assert.deepEqual(next.items, [{ productId: P, variantId: v(1), qty: 5 }]);
});

test('addLine clamps qty to the line cap', () => {
  const cart = addLine(addLine(empty(), { productId: P, variantId: v(1), qty: 90 }), { productId: P, variantId: v(1), qty: 90 });
  assert.equal(cart.items[0].qty, CART_MAX_QTY);
});

test('addLine ignores the 51st distinct line', () => {
  let cart = empty();
  for (let i = 1; i <= MAX_LINES + 1; i++) cart = addLine(cart, { productId: P, variantId: v(i), qty: 1 });
  assert.equal(cart.items.length, MAX_LINES);
  assert.equal(cart.items.some((l) => l.variantId === v(MAX_LINES + 1)), false);
});

test('addLine ignores invalid ids and zero qty', () => {
  assert.equal(addLine(empty(), { productId: 'x', variantId: v(1), qty: 1 }).items.length, 0);
  assert.equal(addLine(empty(), { productId: P, variantId: v(1), qty: 0 }).items.length, 0);
  assert.equal(addLine(empty(), {}).items.length, 0);
});

test('setQty updates, clamps, and removes at 0', () => {
  const cart = addLine(empty(), { productId: P, variantId: v(1), qty: 2 });
  assert.equal(setQty(cart, v(1), 7).items[0].qty, 7);
  assert.equal(setQty(cart, v(1), 500).items[0].qty, CART_MAX_QTY);
  assert.equal(setQty(cart, v(1), 0).items.length, 0);
});

test('removeLine and lineCount', () => {
  let cart = addLine(empty(), { productId: P, variantId: v(1), qty: 2 });
  cart = addLine(cart, { productId: P, variantId: v(2), qty: 3 });
  assert.equal(lineCount(cart), 5);
  assert.equal(removeLine(cart, v(1)).items.length, 1);
});

test('setCoupon trims and uppercases', () => {
  assert.equal(setCoupon(empty(), '  save10 ').couponCode, 'SAVE10');
  assert.equal(setCoupon(empty(), 5).couponCode, '');
});

test('parseStoredCart handles garbage, wrong shape and valid input', () => {
  assert.deepEqual(parseStoredCart('not json'), empty());
  assert.deepEqual(parseStoredCart(null), empty());
  assert.deepEqual(parseStoredCart(JSON.stringify([1, 2])), empty());
  const valid = { items: [{ productId: P, variantId: v(1), qty: 2 }], couponCode: 'SAVE10', preferredFulfilment: 'pickup' };
  assert.deepEqual(parseStoredCart(JSON.stringify(valid)), valid);
  const mixed = {
    items: [{ productId: 'bad', variantId: v(1), qty: 2 }, { productId: P, variantId: v(2), qty: 1 }],
    couponCode: 5,
    preferredFulfilment: 'bogus',
  };
  assert.deepEqual(parseStoredCart(JSON.stringify(mixed)), { items: [{ productId: P, variantId: v(2), qty: 1 }], couponCode: '', preferredFulfilment: '' });
});

test('setPreferredFulfilment accepts only ship, pickup or empty', () => {
  const cart = addLine(empty(), { productId: P, variantId: v(1), qty: 2 });
  assert.equal(setPreferredFulfilment(cart, 'ship').preferredFulfilment, 'ship');
  const pickup = setPreferredFulfilment(cart, 'pickup');
  assert.equal(pickup.preferredFulfilment, 'pickup');
  assert.equal(setPreferredFulfilment(pickup, '').preferredFulfilment, '');
  assert.equal(setPreferredFulfilment(pickup, 'pick').preferredFulfilment, 'pickup');
  assert.equal(setPreferredFulfilment(pickup, null).preferredFulfilment, 'pickup');
  assert.equal(cart.preferredFulfilment, '');
});

test('other cart edits keep preferredFulfilment', () => {
  let cart = setPreferredFulfilment(empty(), 'ship');
  cart = addLine(cart, { productId: P, variantId: v(1), qty: 1 });
  cart = setCoupon(setQty(cart, v(1), 3), 'a');
  assert.equal(cart.preferredFulfilment, 'ship');
  assert.equal(removeLine(cart, v(1)).preferredFulfilment, 'ship');
});

test('readCart and writeCart are no-ops without a window', () => {
  assert.deepEqual(readCart(), empty());
  assert.equal(writeCart(empty()), undefined);
  assert.deepEqual(readWishlist(), []);
  assert.equal(writeWishlist([]), undefined);
});

// wishlist
const item = (slug, size = '', color = '', addedAt = 1) => ({ slug, size, color, addedAt });

test('addItem appends without mutating the input list', () => {
  const list = [];
  const next = addItem(list, { slug: 'a', size: 'L', color: 'Black' }, 5);
  assert.deepEqual(list, []);
  assert.deepEqual(next, [item('a', 'L', 'Black', 5)]);
});

test('addItem dedupes by slug+size+color, case-insensitive on size and colour', () => {
  const list = [item('a', 'L', 'Black')];
  assert.equal(addItem(list, { slug: 'a', size: 'l', color: 'black' }, 9).length, 1);
  assert.equal(addItem(list, { slug: 'a', size: 'M', color: 'Black' }, 9).length, 2);
  assert.equal(addItem(list, { slug: 'b', size: 'L', color: 'Black' }, 9).length, 2);
});

test('addItem ignores invalid slugs and defaults size/colour to empty', () => {
  assert.deepEqual(addItem([], { slug: 'BAD!!' }, 1), []);
  assert.deepEqual(addItem([], { slug: 'a' }, 1), [item('a', '', '', 1)]);
  assert.deepEqual(addItem([], null, 1), []);
});

test('addItem caps at MAX_ITEMS keeping the newest', () => {
  let list = [];
  for (let i = 0; i < MAX_ITEMS + 5; i++) list = addItem(list, { slug: `p${i}` }, i);
  assert.equal(list.length, MAX_ITEMS);
  assert.equal(list[0].slug, 'p5');
});

test('an 82-char slug can be wishlisted, 91 chars cannot', () => {
  assert.equal(addItem([], { slug: 'a'.repeat(82), size: 'M', color: '' }, 1).length, 1);
  assert.equal(addItem([], { slug: 'a'.repeat(91) }, 1).length, 0);
});

test('removeItem removes the exact variant only', () => {
  const list = [item('a', 'L', 'Black'), item('a', 'M', 'Black'), item('b')];
  assert.deepEqual(removeItem(list, 'a', 'l', 'BLACK').map((i) => i.size), ['M', '']);
  assert.equal(removeItem(list, 'zzz', '', '').length, 3);
});

test('hasItem matches by slug and tolerates null', () => {
  assert.equal(hasItem([item('a', 'L')], 'a'), true);
  assert.equal(hasItem([item('a')], 'b'), false);
  assert.equal(hasItem(null, 'a'), false);
});

test('parseStoredWishlist returns [] for null, corrupt JSON and non-arrays', () => {
  assert.deepEqual(parseStoredWishlist(null), []);
  assert.deepEqual(parseStoredWishlist('{nope'), []);
  assert.deepEqual(parseStoredWishlist('{"a":1}'), []);
  assert.deepEqual(parseStoredWishlist('"str"'), []);
});

test('parseStoredWishlist drops invalid entries and dedupes', () => {
  const raw = JSON.stringify([item('a', 'L'), null, 5, { slug: 3 }, { slug: 'BAD!' }, item('a', 'l'), item('b')]);
  assert.deepEqual(parseStoredWishlist(raw).map((i) => i.slug), ['a', 'b']);
});

test('parseStoredWishlist caps oversize lists keeping the newest', () => {
  const raw = JSON.stringify(Array.from({ length: MAX_ITEMS + 20 }, (_, i) => item(`p${i}`, '', '', i)));
  const out = parseStoredWishlist(raw);
  assert.equal(out.length, MAX_ITEMS);
  assert.equal(out[0].slug, 'p20');
});

test('chunk splits into groups of at most 50 by default', () => {
  const slugs = Array.from({ length: 120 }, (_, i) => `p${i}`);
  assert.deepEqual(chunk(slugs).map((c) => c.length), [50, 50, 20]);
  assert.deepEqual(chunk([]), []);
  assert.deepEqual(chunk([1, 2, 3], 2), [[1, 2], [3]]);
});

test('pruneMissing drops only requested slugs the API did not return', () => {
  const current = [item('a'), item('gone'), item('b')];
  assert.deepEqual(pruneMissing(current, ['a', 'gone', 'b'], ['a', 'b']).map((i) => i.slug), ['a', 'b']);
});

test('pruneMissing keeps slugs never requested and removes every variant of a missing slug', () => {
  assert.deepEqual(pruneMissing([item('a'), item('late')], ['a'], ['a']).map((i) => i.slug), ['a', 'late']);
  assert.deepEqual(pruneMissing([item('gone', 'L'), item('gone', 'M'), item('a')], ['gone', 'a'], ['a']).map((i) => i.slug), ['a']);
});
