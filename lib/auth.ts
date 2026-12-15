import { SignJWT, jwtVerify } from 'jose';
import { isCustomerAudience } from './customerInput';

function getSecret(): Uint8Array {
  return new TextEncoder().encode(
    process.env.JWT_SECRET ?? 'change-this-to-a-secure-random-string-in-production'
  );
}

export async function createToken(email: string): Promise<string> {
  return new SignJWT({ email })
    .setProtectedHeader({ alg: 'HS256' })
    .setIssuedAt()
    .setExpirationTime('24h')
    .sign(getSecret());
}

export async function verifyToken(token: string): Promise<{ email: string } | null> {
  try {
    const { payload } = await jwtVerify(token, getSecret());
    if (isCustomerAudience(payload.aud)) return null;
    return payload as { email: string };
  } catch {
    return null;
  }
}
