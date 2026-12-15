import 'server-only';
import { cookies } from 'next/headers';
import type { NextRequest } from 'next/server';
import { NextResponse } from 'next/server';
import { SignJWT, jwtVerify } from 'jose';
import mongoose from 'mongoose';
import dbConnect from '@/lib/mongodb';
import { Customer } from '@/models/Customer';
import type { CustomerSession } from '@/lib/store/types';
import { CUSTOMER_AUDIENCE, CUSTOMER_COOKIE, CUSTOMER_ISSUER, isJsonContentType } from './customerInput';

const MIN_SECRET_LENGTH = 32;
const TOKEN_TTL = '7d';
const COOKIE_MAX_AGE_SECONDS = 7 * 24 * 60 * 60;

export interface CustomerClaims {
  id: string;
  email: string;
}

/**
 * Signing key for customer tokens. Null (customer auth disabled) when the key
 * is missing, too short, or reused from the admin JWT_SECRET.
 */
export function customerSecret(): Uint8Array | null {
  const secret = process.env.CUSTOMER_JWT_SECRET ?? '';
  if (secret.length < MIN_SECRET_LENGTH) return null;
  if (secret === process.env.JWT_SECRET) return null;
  return new TextEncoder().encode(secret);
}

export async function createCustomerToken(claims: CustomerClaims): Promise<string> {
  const secret = customerSecret();
  if (!secret) throw new Error('Customer accounts are not configured');
  return new SignJWT({ email: claims.email })
    .setProtectedHeader({ alg: 'HS256' })
    .setSubject(claims.id)
    .setAudience(CUSTOMER_AUDIENCE)
    .setIssuer(CUSTOMER_ISSUER)
    .setIssuedAt()
    .setExpirationTime(TOKEN_TTL)
    .sign(secret);
}

export async function verifyCustomerToken(token: string): Promise<CustomerClaims | null> {
  const secret = customerSecret();
  if (!secret) return null;
  try {
    const { payload } = await jwtVerify(token, secret, {
      audience: CUSTOMER_AUDIENCE,
      issuer: CUSTOMER_ISSUER,
      algorithms: ['HS256'],
    });
    if (typeof payload.sub !== 'string' || typeof payload.email !== 'string') return null;
    return { id: payload.sub, email: payload.email };
  } catch {
    return null;
  }
}

function cookieOptions() {
  return {
    httpOnly: true,
    secure: process.env.NODE_ENV === 'production',
    sameSite: 'lax' as const,
    path: '/',
  };
}

export function setCustomerCookie(res: NextResponse, token: string): void {
  res.cookies.set(CUSTOMER_COOKIE, token, { ...cookieOptions(), maxAge: COOKIE_MAX_AGE_SECONDS });
}

export function clearCustomerCookie(res: NextResponse): void {
  res.cookies.set(CUSTOMER_COOKIE, '', { ...cookieOptions(), maxAge: 0 });
}

async function sessionFromToken(token: string | undefined): Promise<CustomerSession | null> {
  if (!token) return null;
  const claims = await verifyCustomerToken(token);
  if (!claims || !mongoose.isValidObjectId(claims.id)) return null;

  await dbConnect();
  const customer = await Customer.findById(claims.id).select('name email phone').lean();
  if (!customer) return null;

  return {
    id: String(customer._id),
    email: customer.email,
    name: customer.name,
    phone: customer.phone ?? '',
  };
}

export async function getCurrentCustomer(): Promise<CustomerSession | null> {
  try {
    const cookieStore = await cookies();
    return await sessionFromToken(cookieStore.get(CUSTOMER_COOKIE)?.value);
  } catch (err) {
    console.error('[customer-auth] getCurrentCustomer failed', err);
    return null;
  }
}

export async function requireCustomer(request: NextRequest): Promise<CustomerSession | null> {
  try {
    return await sessionFromToken(request.cookies.get(CUSTOMER_COOKIE)?.value);
  } catch (err) {
    console.error('[customer-auth] requireCustomer failed', err);
    return null;
  }
}

export function isJsonRequest(request: Request): boolean {
  return isJsonContentType(request.headers.get('content-type') ?? '');
}

export function customerError(status: number, error: string, code?: string, headers?: HeadersInit): NextResponse {
  const body = code ? { success: false, error, code } : { success: false, error };
  return NextResponse.json(body, { status, headers });
}
