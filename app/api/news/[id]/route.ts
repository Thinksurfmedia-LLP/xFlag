import { NextRequest, NextResponse } from 'next/server';
import { isValidObjectId } from 'mongoose';
import dbConnect from '@/lib/mongodb';
import { News } from '@/models/News';
import {
  isAdmin,
  isDuplicateKeyError,
  jsonError,
  readNewsBody,
  revalidateNews,
  slugTaken,
  toAdminItem,
} from '@/lib/news/newsAdmin';

type Params = { params: Promise<{ id: string }> };

const SLUG_IN_USE = 'Another article already uses this URL slug. Choose a different one.';

async function resolveId(request: NextRequest, params: Params['params']): Promise<string | NextResponse> {
  if (!(await isAdmin(request))) return jsonError('Unauthorized', 401);
  const { id } = await params;
  return isValidObjectId(id) ? id : jsonError('Article not found.', 404);
}

export async function GET(request: NextRequest, { params }: Params) {
  const id = await resolveId(request, params);
  if (id instanceof NextResponse) return id;
  try {
    await dbConnect();
    const doc = await News.findById(id).lean();
    return doc ? NextResponse.json({ success: true, data: toAdminItem(doc) }) : jsonError('Article not found.', 404);
  } catch (err) {
    console.error('Failed to read news article:', err);
    return jsonError('Failed to load the article.', 500);
  }
}

export async function PUT(request: NextRequest, { params }: Params) {
  const id = await resolveId(request, params);
  if (id instanceof NextResponse) return id;
  const body = await readNewsBody(request);
  if (body instanceof NextResponse) return body;
  const { input, slugGiven } = body;

  try {
    await dbConnect();
    // A cleared slug keeps the article's current URL rather than silently
    // re-deriving a new one from the title.
    if (!slugGiven) {
      const current = await News.findById(id).select('slug').lean<{ slug?: string }>();
      if (!current) return jsonError('Article not found.', 404);
      if (current.slug) input.slug = current.slug;
    }
    if (await slugTaken(input.slug, id)) return jsonError(SLUG_IN_USE, 409);
    const doc = await News.findByIdAndUpdate(id, input, { new: true, runValidators: true }).lean();
    if (!doc) return jsonError('Article not found.', 404);
    revalidateNews();
    return NextResponse.json({ success: true, data: toAdminItem(doc) });
  } catch (err) {
    if (isDuplicateKeyError(err)) return jsonError(SLUG_IN_USE, 409);
    console.error('Failed to update news article:', err);
    return jsonError('Failed to save the article.', 500);
  }
}

export async function DELETE(request: NextRequest, { params }: Params) {
  const id = await resolveId(request, params);
  if (id instanceof NextResponse) return id;
  try {
    await dbConnect();
    const doc = await News.findByIdAndDelete(id).lean();
    if (!doc) return jsonError('Article not found.', 404);
    revalidateNews();
    return NextResponse.json({ success: true });
  } catch (err) {
    console.error('Failed to delete news article:', err);
    return jsonError('Failed to delete the article.', 500);
  }
}
