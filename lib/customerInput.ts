// Pure customer input rules. No runtime imports so it can run in the edge proxy
// and in node:test without a database.

export const CUSTOMER_COOKIE = 'xflag_customer';
export const CUSTOMER_AUDIENCE = 'xflag-customer';
export const CUSTOMER_ISSUER = 'xflag';

const NAME_MAX_LENGTH = 100;
const EMAIL_MAX_LENGTH = 254;
const EMAIL_RE = /^[^\s@]+@[^\s@]+\.[^\s@]+$/;
const PHONE_MAX_LENGTH = 30;
const PHONE_RE = /^[0-9+()\-.\s]*$/;
const PASSWORD_MIN_LENGTH = 8;
const PASSWORD_MAX_LENGTH = 128;
const PASSWORD_LETTER_RE = /[A-Za-z]/;
const PASSWORD_DIGIT_RE = /\d/;
const NEXT_PATH_MAX_LENGTH = 300;
// Any ASCII control character, space, or DEL. Blocks whitespace tricks such as
// "/\t/evil.com" that browsers normalise into protocol-relative URLs.
const NEXT_PATH_FORBIDDEN_CHAR_RE = /[\x00-\x20\x7f]/;
const ENCODED_SLASH_RE = /%2f|%5c/i;
const RESERVED_PREFIX_RE = /^\/(admin|api)(?:[/?#]|$)/i;
const FIRST_SEGMENT_END_RE = /[/?#]/;

export type ValidationResult<T> = { ok: true; value: T } | { ok: false; error: string };

export type RegisterInput = { name: string; email: string; phone: string; password: string };
export type LoginInput = { email: string; password: string };

const EMAIL_ERROR = 'Enter a valid email address.';

function asRecord(body: unknown): Record<string, unknown> | null {
  if (typeof body !== 'object' || body === null || Array.isArray(body)) return null;
  return body as Record<string, unknown>;
}

function normalizeEmail(raw: unknown): ValidationResult<string> {
  if (typeof raw !== 'string') return { ok: false, error: EMAIL_ERROR };
  const email = raw.trim().toLowerCase();
  if (email.length === 0 || email.length > EMAIL_MAX_LENGTH || !EMAIL_RE.test(email)) {
    return { ok: false, error: EMAIL_ERROR };
  }
  return { ok: true, value: email };
}

function normalizeName(raw: unknown): ValidationResult<string> {
  const name = typeof raw === 'string' ? raw.trim() : '';
  if (name.length < 1 || name.length > NAME_MAX_LENGTH) {
    return { ok: false, error: `Name must be 1 to ${NAME_MAX_LENGTH} characters.` };
  }
  return { ok: true, value: name };
}

function normalizePhone(raw: unknown): ValidationResult<string> {
  if (raw === undefined || raw === null) return { ok: true, value: '' };
  if (typeof raw !== 'string') return { ok: false, error: 'Enter a valid phone number.' };
  const phone = raw.trim();
  if (phone.length > PHONE_MAX_LENGTH || !PHONE_RE.test(phone)) {
    return { ok: false, error: 'Enter a valid phone number.' };
  }
  return { ok: true, value: phone };
}

function normalizePassword(raw: unknown): ValidationResult<string> {
  if (typeof raw !== 'string') {
    return { ok: false, error: 'Password must be 8 to 128 characters with a letter and a number.' };
  }
  const isValid =
    raw.length >= PASSWORD_MIN_LENGTH &&
    raw.length <= PASSWORD_MAX_LENGTH &&
    PASSWORD_LETTER_RE.test(raw) &&
    PASSWORD_DIGIT_RE.test(raw);
  if (!isValid) {
    return { ok: false, error: 'Password must be 8 to 128 characters with a letter and a number.' };
  }
  return { ok: true, value: raw };
}

export function normalizeRegisterInput(body: unknown): ValidationResult<RegisterInput> {
  const record = asRecord(body);
  if (!record) return { ok: false, error: 'Invalid request.' };

  const name = normalizeName(record.name);
  if (!name.ok) return name;
  const email = normalizeEmail(record.email);
  if (!email.ok) return email;
  const phone = normalizePhone(record.phone);
  if (!phone.ok) return phone;
  const password = normalizePassword(record.password);
  if (!password.ok) return password;

  return {
    ok: true,
    value: { name: name.value, email: email.value, phone: phone.value, password: password.value },
  };
}

export function normalizeLoginInput(body: unknown): ValidationResult<LoginInput> {
  const record = asRecord(body);
  if (!record) return { ok: false, error: 'Invalid request.' };

  const email = normalizeEmail(record.email);
  if (!email.ok) return email;
  const password = record.password;
  if (typeof password !== 'string' || password.length === 0 || password.length > PASSWORD_MAX_LENGTH) {
    return { ok: false, error: 'Enter your password.' };
  }
  return { ok: true, value: { email: email.value, password } };
}

/**
 * Returns `raw` when it is a safe same-site path to redirect to after login,
 * otherwise `fallback`.
 */
export function safeNextPath(raw: unknown, fallback = '/store'): string {
  if (typeof raw !== 'string') return fallback;
  if (raw.length < 1 || raw.length > NEXT_PATH_MAX_LENGTH) return fallback;
  if (NEXT_PATH_FORBIDDEN_CHAR_RE.test(raw)) return fallback;
  if (!raw.startsWith('/') || raw.startsWith('//')) return fallback;
  if (raw.includes('\\')) return fallback;
  if (ENCODED_SLASH_RE.test(raw)) return fallback;

  const afterSlash = raw.slice(1);
  const firstSegment = afterSlash.split(FIRST_SEGMENT_END_RE, 1)[0];
  if (firstSegment.includes('@')) return fallback;
  if (RESERVED_PREFIX_RE.test(raw)) return fallback;

  return raw;
}

export function isCustomerAudience(aud: unknown): boolean {
  if (aud === CUSTOMER_AUDIENCE) return true;
  return Array.isArray(aud) && aud.includes(CUSTOMER_AUDIENCE);
}

/**
 * True only when the media type essence is exactly application/json. A substring
 * match would accept text/plain;x=application/json, which is CORS-safelisted and
 * would let a cross-origin simple POST bypass the JSON-only CSRF guard.
 */
export function isJsonContentType(contentType: string): boolean {
  return contentType.split(';')[0].trim().toLowerCase() === 'application/json';
}
