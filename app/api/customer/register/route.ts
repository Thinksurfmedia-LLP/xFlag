import { NextRequest, NextResponse } from 'next/server';
import bcrypt from 'bcryptjs';
import dbConnect from '@/lib/mongodb';
import { Customer } from '@/models/Customer';
import { checkRateLimit, getClientIp } from '@/lib/rateLimit';
import { normalizeRegisterInput } from '@/lib/customerInput';
import {
  createCustomerToken,
  customerError,
  customerSecret,
  isJsonRequest,
  setCustomerCookie,
} from '@/lib/customerAuth';

const REGISTER_LIMIT = { max: 5, windowMs: 60 * 60 * 1000 };
const PASSWORD_COST = 12;
const DUPLICATE_MESSAGE = 'An account with this email already exists';
const DUPLICATE_KEY_CODE = 11000;
const GENERIC_ERROR = 'Something went wrong';

function isDuplicateKeyError(err: unknown): boolean {
  return typeof err === 'object' && err !== null && (err as { code?: unknown }).code === DUPLICATE_KEY_CODE;
}

export async function POST(request: NextRequest) {
  try {
    if (!isJsonRequest(request)) {
      return customerError(415, 'Content-Type must be application/json');
    }
    if (!customerSecret()) {
      return customerError(503, "Customer accounts aren't configured", 'not_configured');
    }

    const limit = checkRateLimit(`cust-register:${getClientIp(request)}`, REGISTER_LIMIT);
    if (!limit.allowed) {
      return customerError(429, 'Too many sign-up attempts. Try again later.', 'rate_limited', {
        'Retry-After': String(limit.retryAfterSeconds),
      });
    }

    let body: unknown;
    try {
      body = await request.json();
    } catch {
      return customerError(400, 'Request body must be valid JSON', 'invalid_input');
    }

    const parsed = normalizeRegisterInput(body);
    if (!parsed.ok) return customerError(400, parsed.error, 'invalid_input');
    const { name, email, phone, password } = parsed.value;

    await dbConnect();
    if (await Customer.exists({ email })) {
      return customerError(409, DUPLICATE_MESSAGE, 'duplicate_email');
    }

    const passwordHash = await bcrypt.hash(password, PASSWORD_COST);
    let customer;
    try {
      customer = await Customer.create({ name, email, phone, passwordHash });
    } catch (err) {
      if (isDuplicateKeyError(err)) return customerError(409, DUPLICATE_MESSAGE, 'duplicate_email');
      throw err;
    }

    const id = String(customer._id);
    const token = await createCustomerToken({ id, email: customer.email });
    const response = NextResponse.json(
      { success: true, data: { customer: { id, name: customer.name, email: customer.email, phone: customer.phone } } },
      { status: 201 }
    );
    setCustomerCookie(response, token);
    return response;
  } catch (err) {
    console.error('[customer/register]', err);
    return customerError(500, GENERIC_ERROR, 'server_error');
  }
}
