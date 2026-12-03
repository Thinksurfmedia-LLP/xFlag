import { NextRequest, NextResponse } from 'next/server';
import dbConnect from '@/lib/mongodb';
import { News } from '@/models/News';
import {
  freeSlug,
  isAdmin,
  isDuplicateKeyError,
  jsonError,
  readNewsBody,
  revalidateNews,
  slugTaken,
  toAdminItem,
} from '@/lib/news/newsAdmin';

const SLUG_IN_USE = 'Another article already uses this URL slug. Choose a different one.';

// Admin list: every article, drafts included, newest first.
export async function GET(request: NextRequest) {
  if (!(await isAdmin(request))) return jsonError('Unauthorized', 401);
  try {
    await dbConnect();
    const docs = await News.find().sort({ date: -1, _id: -1 }).lean();
    return NextResponse.json({ success: true, data: docs.map(toAdminItem) });
  } catch (err) {
    console.error('Failed to list news:', err);
    return jsonError('Failed to load news.', 500);
  }
}

export async function POST(request: NextRequest) {
  if (!(await isAdmin(request))) return jsonError('Unauthorized', 401);
  const body = await readNewsBody(request);
  if (body instanceof NextResponse) return body;
  const { input, slugGiven } = body;

  try {
    await dbConnect();
    // A slug typed by the admin must be free; one derived from the title is
    // made unique by adding -2, -3, ...
    let slug: string | null = input.slug;
    if (slugGiven) {
      if (await slugTaken(slug)) return jsonError(SLUG_IN_USE, 409);
    } else {
      slug = await freeSlug(input.slug);
      if (!slug) return jsonError(SLUG_IN_USE, 409);
    }
    const doc = await News.create({ ...input, slug });
    revalidateNews();
    return NextResponse.json({ success: true, data: toAdminItem(doc.toObject()) }, { status: 201 });
  } catch (err) {
    if (isDuplicateKeyError(err)) return jsonError(SLUG_IN_USE, 409);
    console.error('Failed to create news article:', err);
    return jsonError('Failed to save the article.', 500);
  }
}
