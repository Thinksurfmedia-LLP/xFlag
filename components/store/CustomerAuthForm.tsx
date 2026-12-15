'use client';

import Link from 'next/link';
import { useState, type ChangeEvent, type FormEvent } from 'react';

export type CustomerAuthMode = 'login' | 'register';

export type CustomerAuthFormProps = {
  mode: CustomerAuthMode;
  next: string;
};

type FormFields = {
  name: string;
  email: string;
  phone: string;
  password: string;
};

type ApiReply = { success?: boolean; error?: string };

const EMPTY_FIELDS: FormFields = { name: '', email: '', phone: '', password: '' };
const GENERIC_ERROR = 'Something went wrong. Please try again.';
const NETWORK_ERROR = "We couldn't reach the server. Check your connection and try again.";

async function readReply(res: Response): Promise<ApiReply> {
  try {
    return (await res.json()) as ApiReply;
  } catch {
    return {};
  }
}

function payloadFor(mode: CustomerAuthMode, fields: FormFields): Record<string, string> {
  if (mode === 'register') {
    return { name: fields.name, email: fields.email, phone: fields.phone, password: fields.password };
  }
  return { email: fields.email, password: fields.password };
}

/** Login or register form for XFlag store customers. Posts JSON and follows `next` on success. */
export default function CustomerAuthForm({ mode, next }: CustomerAuthFormProps) {
  const isRegister = mode === 'register';
  const [fields, setFields] = useState<FormFields>(EMPTY_FIELDS);
  const [error, setError] = useState('');
  const [submitting, setSubmitting] = useState(false);

  const setField = (key: keyof FormFields) => (event: ChangeEvent<HTMLInputElement>) => {
    const value = event.target.value;
    setFields((prev) => ({ ...prev, [key]: value }));
  };

  const otherModeHref = isRegister
    ? `/account/login?next=${encodeURIComponent(next)}`
    : `/account/register?next=${encodeURIComponent(next)}`;

  async function onSubmit(event: FormEvent<HTMLFormElement>) {
    event.preventDefault();
    if (submitting) return;
    setError('');
    setSubmitting(true);

    let failure = GENERIC_ERROR;
    try {
      const res = await fetch(`/api/customer/${mode}`, {
        method: 'POST',
        headers: { 'Content-Type': 'application/json' },
        body: JSON.stringify(payloadFor(mode, fields)),
      });
      const reply = await readReply(res);
      if (res.ok && reply.success) {
        window.location.assign(next);
        return;
      }
      failure = reply.error || GENERIC_ERROR;
    } catch (err) {
      console.error('[customer-auth] request failed', err);
      failure = NETWORK_ERROR;
    }
    setError(failure);
    setSubmitting(false);
  }

  return (
    <div className="item customer-auth">
      <form onSubmit={onSubmit} noValidate>
        {error && (
          <div className="alert alert-danger" role="alert">
            {error}
          </div>
        )}

        {isRegister && (
          <>
            <div className="form-group mb-3">
              <label htmlFor="customer-name">Full name</label>
              <input
                id="customer-name"
                className="form-control"
                type="text"
                name="name"
                autoComplete="name"
                required
                value={fields.name}
                onChange={setField('name')}
              />
            </div>
          </>
        )}

        <div className="form-group mb-3">
          <label htmlFor="customer-email">Email</label>
          <input
            id="customer-email"
            className="form-control"
            type="email"
            name="email"
            autoComplete="email"
            required
            value={fields.email}
            onChange={setField('email')}
          />
        </div>

        {isRegister && (
          <div className="form-group mb-3">
            <label htmlFor="customer-phone">Phone</label>
            <input
              id="customer-phone"
              className="form-control"
              type="tel"
              name="phone"
              autoComplete="tel"
              required
              value={fields.phone}
              onChange={setField('phone')}
            />
          </div>
        )}

        <div className="form-group mb-3">
          <label htmlFor="customer-password">Password</label>
          <input
            id="customer-password"
            className="form-control"
            type="password"
            name="password"
            autoComplete={isRegister ? 'new-password' : 'current-password'}
            required
            value={fields.password}
            onChange={setField('password')}
          />
        </div>

        <button type="submit" className="btn btn-primary w-100" disabled={submitting}>
          {submitting ? 'Please wait…' : isRegister ? 'Create account' : 'Log in'}
        </button>
      </form>

      <div className="customer-auth-links mt-4">
        {isRegister ? (
          <p>
            Already have an account? <Link href={otherModeHref}>Log in</Link>
          </p>
        ) : (
          <>
            <p>
              <Link href={otherModeHref}>Create an account</Link>
            </p>
            <p>
              Forgot password? <Link href="/contact-us">Contact us</Link>
            </p>
          </>
        )}
      </div>
    </div>
  );
}
