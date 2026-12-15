import { test } from 'node:test';
import assert from 'node:assert/strict';
import {
  CUSTOMER_AUDIENCE,
  CUSTOMER_COOKIE,
  CUSTOMER_ISSUER,
  isCustomerAudience,
  isJsonContentType,
  normalizeLoginInput,
  normalizeRegisterInput,
  safeNextPath,
} from '../lib/customerInput.ts';

const VALID_REGISTER = {
  name: '  Ada Lovelace  ',
  email: '  Ada@Example.COM ',
  phone: ' +1 (555) 010-2030 ',
  password: 'secret123',
};

test('register accepts a valid body and trims and lowercases fields', () => {
  // Arrange / Act
  const result = normalizeRegisterInput(VALID_REGISTER);

  // Assert
  assert.equal(result.ok, true);
  assert.deepEqual(result.value, {
    name: 'Ada Lovelace',
    email: 'ada@example.com',
    phone: '+1 (555) 010-2030',
    password: 'secret123',
  });
});

test('register rejects a non-object body', () => {
  assert.equal(normalizeRegisterInput(null).ok, false);
  assert.equal(normalizeRegisterInput(['x']).ok, false);
  assert.equal(normalizeRegisterInput('text').ok, false);
});

test('register rejects an empty or whitespace-only name', () => {
  assert.equal(normalizeRegisterInput({ ...VALID_REGISTER, name: '   ' }).ok, false);
  assert.equal(normalizeRegisterInput({ ...VALID_REGISTER, name: undefined }).ok, false);
});

test('register rejects a name longer than 100 characters', () => {
  assert.equal(normalizeRegisterInput({ ...VALID_REGISTER, name: 'a'.repeat(101) }).ok, false);
  assert.equal(normalizeRegisterInput({ ...VALID_REGISTER, name: 'a'.repeat(100) }).ok, true);
});

test('register rejects malformed emails', () => {
  for (const email of ['no-at-sign', 'a@b', 'a b@c.com', '@x.com', '']) {
    assert.equal(normalizeRegisterInput({ ...VALID_REGISTER, email }).ok, false, email);
  }
});

test('register rejects an email longer than 254 characters', () => {
  const tooLong = `${'a'.repeat(249)}@b.com`;
  assert.equal(tooLong.length, 255);
  assert.equal(normalizeRegisterInput({ ...VALID_REGISTER, email: tooLong }).ok, false);
});

test('register treats a missing phone as empty and rejects invalid phone characters', () => {
  const noPhone = normalizeRegisterInput({ ...VALID_REGISTER, phone: undefined });
  assert.equal(noPhone.ok, true);
  assert.equal(noPhone.value.phone, '');
  assert.equal(normalizeRegisterInput({ ...VALID_REGISTER, phone: 'call me' }).ok, false);
  assert.equal(normalizeRegisterInput({ ...VALID_REGISTER, phone: '1'.repeat(31) }).ok, false);
});

test('register enforces password length, letter and digit rules', () => {
  assert.equal(normalizeRegisterInput({ ...VALID_REGISTER, password: 'abc1234' }).ok, false);
  assert.equal(normalizeRegisterInput({ ...VALID_REGISTER, password: 'abcdefgh' }).ok, false);
  assert.equal(normalizeRegisterInput({ ...VALID_REGISTER, password: '12345678' }).ok, false);
  assert.equal(normalizeRegisterInput({ ...VALID_REGISTER, password: `a1${'b'.repeat(127)}` }).ok, false);
  assert.equal(normalizeRegisterInput({ ...VALID_REGISTER, password: `a1${'b'.repeat(126)}` }).ok, true);
  assert.equal(normalizeRegisterInput({ ...VALID_REGISTER, password: 42 }).ok, false);
});

test('login normalizes the email and keeps the password as given', () => {
  const result = normalizeLoginInput({ email: ' USER@Site.org ', password: 'x' });
  assert.equal(result.ok, true);
  assert.deepEqual(result.value, { email: 'user@site.org', password: 'x' });
});

test('login rejects a bad email, an empty password and an oversized password', () => {
  assert.equal(normalizeLoginInput({ email: 'nope', password: 'x' }).ok, false);
  assert.equal(normalizeLoginInput({ email: 'a@b.co', password: '' }).ok, false);
  assert.equal(normalizeLoginInput({ email: 'a@b.co', password: 'p'.repeat(129) }).ok, false);
  assert.equal(normalizeLoginInput(undefined).ok, false);
});

test('safeNextPath keeps ordinary same-site paths', () => {
  assert.equal(safeNextPath('/store/orders'), '/store/orders');
  assert.equal(safeNextPath('/store?q=hat'), '/store?q=hat');
  assert.equal(safeNextPath('/store/order/abc#top'), '/store/order/abc#top');
});

test('safeNextPath falls back for protocol-relative and absolute URLs', () => {
  assert.equal(safeNextPath('//evil.com'), '/store');
  assert.equal(safeNextPath('https://evil.com'), '/store');
  assert.equal(safeNextPath('evil.com/path'), '/store');
});

test('safeNextPath blocks whitespace and control character tricks', () => {
  assert.equal(safeNextPath('/\t/evil.com'), '/store');
  assert.equal(safeNextPath('/\n/evil.com'), '/store');
  assert.equal(safeNextPath('/store x'), '/store');
  assert.equal(safeNextPath('/store\x00'), '/store');
});

test('safeNextPath blocks backslashes and encoded slashes', () => {
  assert.equal(safeNextPath('/\\evil.com'), '/store');
  assert.equal(safeNextPath('/%2fevil.com'), '/store');
  assert.equal(safeNextPath('/%2Fevil.com'), '/store');
  assert.equal(safeNextPath('/%5cevil.com'), '/store');
});

test('safeNextPath blocks @ in the first segment', () => {
  assert.equal(safeNextPath('/@evil.com'), '/store');
  assert.equal(safeNextPath('/user@x/store'), '/store');
  assert.equal(safeNextPath('/store/a@b'), '/store/a@b');
});

test('safeNextPath blocks admin and api paths', () => {
  assert.equal(safeNextPath('/admin'), '/store');
  assert.equal(safeNextPath('/admin/store'), '/store');
  assert.equal(safeNextPath('/Admin/login'), '/store');
  assert.equal(safeNextPath('/api/x'), '/store');
  assert.equal(safeNextPath('/administrator'), '/administrator');
});

test('safeNextPath enforces length and type limits and honours a custom fallback', () => {
  assert.equal(safeNextPath(`/${'a'.repeat(299)}`), `/${'a'.repeat(299)}`);
  assert.equal(safeNextPath(`/${'a'.repeat(300)}`), '/store');
  assert.equal(safeNextPath(undefined), '/store');
  assert.equal(safeNextPath(42), '/store');
  assert.equal(safeNextPath('', '/cart'), '/cart');
});

test('customer cookie and token constants are fixed', () => {
  assert.equal(CUSTOMER_COOKIE, 'xflag_customer');
  assert.equal(CUSTOMER_AUDIENCE, 'xflag-customer');
  assert.equal(CUSTOMER_ISSUER, 'xflag');
});

test('isCustomerAudience matches the customer audience as a string or in an array', () => {
  assert.equal(isCustomerAudience('xflag-customer'), true);
  assert.equal(isCustomerAudience(['other', 'xflag-customer']), true);
  assert.equal(isCustomerAudience('xflag-admin'), false);
  assert.equal(isCustomerAudience(undefined), false);
  assert.equal(isCustomerAudience(['xflag-admin']), false);
});

test('isJsonContentType accepts only the application/json essence', () => {
  assert.equal(isJsonContentType('application/json'), true);
  assert.equal(isJsonContentType('Application/JSON; charset=utf-8'), true);
  assert.equal(isJsonContentType(' application/json '), true);
  assert.equal(isJsonContentType('text/plain;x=application/json'), false);
  assert.equal(isJsonContentType('text/plain'), false);
  assert.equal(isJsonContentType('application/json-patch+json'), false);
  assert.equal(isJsonContentType(''), false);
});
