// Shared helpers for the admin news API routes (server only).

import type { NextRequest } from 'next/server';
import { NextResponse } from 'next/server';
import { revalidatePath } from 'next/cache';
import { verifyToken } from '@/lib/auth';
import { News } from '@/models/News';
import { parseNewsInput, toDateInput, type NewsInput } from './newsInput';

const MAX_BODY_BYTES = 200 * 1024;
const MAX_SLUG_SUFFIX = 50;

export interface AdminNewsItem {
  id: string;
  title: string;
  slug: string;
  image: string;
  date: string; // YYYY-MM-DD
  excerpt: string;
  content: string;
  author: string;
  published: boolean;
}

interface AdminNewsDoc {
  _id: unknown;
  title: string;
  slug: string;
  image?: string;
  date: Date;
  excerpt?: string;
  content?: string;
  author?: string;
  published?: boolean;
}

export function toAdminItem(doc: AdminNewsDoc): AdminNewsItem {
  return {
    id: String(doc._id),
    title: doc.title,
    slug: doc.slug,
    image: doc.image ?? '',
    date: toDateInput(doc.date),
    excerpt: doc.excerpt ?? '',
    content: doc.content ?? '',
    author: doc.author ?? '',
    published: doc.published !== false,
  };
}

export function jsonError(error: string, status: number): NextResponse {
  return NextResponse.json({ success: false, error }, { status });
}

export async function isAdmin(request: NextRequest): Promise<boolean> {
  const token = request.cookies.get('admin_token')?.value;
  return Boolean(token && (await verifyToken(token)));
}

// Reads and validates the JSON body. Returns the parsed input or an error response.
export async function readNewsBody(request: NextRequest): Promise<{ input: NewsInput; slugGiven: boolean } | NextResponse> {
  const raw = await request.text();
  if (raw.length > MAX_BODY_BYTES) return jsonError('Article is too large.', 413);
  let body: unknown;
  try {
    body = JSON.parse(raw);
  } catch {
    return jsonError('Invalid JSON.', 400);
  }
  const parsed = parseNewsInput(body);
  if (!parsed.ok) return jsonError(parsed.error, 400);
  const slugGiven = typeof (body as Record<string, unknown>).slug === 'string' && String((body as Record<string, unknown>).slug).trim() !== '';
  return { input: parsed.value, slugGiven };
}

export async function slugTaken(slug: string, excludeId?: string): Promise<boolean> {
  const filter = excludeId ? { slug, _id: { $ne: excludeId } } : { slug };
  return (await News.exists(filter)) !== null;
}

// First free "<base>", "<base>-2", "<base>-3", ... (null if all are taken).
export async function freeSlug(base: string, excludeId?: string): Promise<string | null> {
  for (let n = 1; n <= MAX_SLUG_SUFFIX; n++) {
    const candidate = n === 1 ? base : `${base.slice(0, 66)}-${n}`;
    if (!(await slugTaken(candidate, excludeId))) return candidate;
  }
  return null;
}

export function isDuplicateKeyError(err: unknown): boolean {
  return typeof err === 'object' && err !== null && (err as { code?: number }).code === 11000;
}

// Every public surface that lists or shows news.
export function revalidateNews(): void {
  revalidatePath('/news');
  revalidatePath('/news/[slug]', 'page');
  revalidatePath('/national-tournaments');
}
