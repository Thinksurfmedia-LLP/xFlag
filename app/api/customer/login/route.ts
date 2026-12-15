import { NextRequest, NextResponse } from 'next/server';
import bcrypt from 'bcryptjs';
import dbConnect from '@/lib/mongodb';
import { Customer } from '@/models/Customer';
import { checkRateLimit, getClientIp } from '@/lib/rateLimit';
import { normalizeLoginInput } from '@/lib/customerInput';
import {
  createCustomerToken,
  customerError,
  customerSecret,
  isJsonRequest,
  setCustomerCookie,
} from '@/lib/customerAuth';

const LOGIN_LIMIT = { max: 10, windowMs: 15 * 60 * 1000 };
// Per-IP ceiling across all accounts, so one IP cannot spray passwords at many emails.
const LOGIN_IP_LIMIT = { max: 30, windowMs: 15 * 60 * 1000 };
const INVALID_CREDENTIALS = 'Invalid email or password';
const GENERIC_ERROR = 'Something went wrong';
// Cost-12 hash of a placeholder value. Compared against when the email is
// unknown so unknown and wrong-password responses take the same time.
const DUMMY_PASSWORD_HASH = '$2b$12$N2NdtEffRAOH3Y9G0gcJQ.7uFxxX0gIfLo83UbvhZoNaVfqZL/iS.';

export async function POST(request: NextRequest) {
  try {
    if (!isJsonRequest(request)) {
      return customerError(415, 'Content-Type must be application/json');
    }
    if (!customerSecret()) {
      return customerError(503, "Customer accounts aren't configured", 'not_configured');
    }

    let body: unknown;
    try {
      body = await request.json();
    } catch {
      return customerError(400, 'Request body must be valid JSON', 'invalid_input');
    }

    const parsed = normalizeLoginInput(body);
    if (!parsed.ok) return customerError(400, parsed.error, 'invalid_input');
    const { email, password } = parsed.value;

    const ip = getClientIp(request);
    const ipLimit = checkRateLimit(`cust-login-ip:${ip}`, LOGIN_IP_LIMIT);
    const limit = ipLimit.allowed
      ? checkRateLimit(`cust-login:${ip}:${email}`, LOGIN_LIMIT)
      : ipLimit;
    if (!limit.allowed) {
      return customerError(429, 'Too many sign-in attempts. Try again later.', 'rate_limited', {
        'Retry-After': String(limit.retryAfterSeconds),
      });
    }

    await dbConnect();
    const customer = await Customer.findOne({ email });
    const matches = await bcrypt.compare(password, customer ? customer.passwordHash : DUMMY_PASSWORD_HASH);
    if (!customer || !matches) {
      return customerError(401, INVALID_CREDENTIALS, 'invalid_credentials');
    }

    const id = String(customer._id);
    await Customer.updateOne({ _id: customer._id }, { $set: { lastLoginAt: new Date() } });

    const token = await createCustomerToken({ id, email: customer.email });
    const response = NextResponse.json({
      success: true,
      data: { customer: { id, name: customer.name, email: customer.email, phone: customer.phone } },
    });
    setCustomerCookie(response, token);
    return response;
  } catch (err) {
    console.error('[customer/login]', err);
    return customerError(500, GENERIC_ERROR, 'server_error');
  }
}
