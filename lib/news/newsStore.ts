// Server-side reads for news articles. Public reads only return published
// articles and fall back to empty results if the database is unavailable,
// so a DB outage never breaks a page.

import { cache } from 'react';
import dbConnect from '@/lib/mongodb';
import { News } from '@/models/News';
import { formatNewsDate } from './newsInput';

export interface NewsSummary {
  id: string;
  slug: string;
  title: string;
  image: string;
  excerpt: string;
  date: string; // formatted, e.g. "Sep 20, 2025"
}

export interface NewsArticle extends NewsSummary {
  content: string;
  author: string;
}

export interface NewsPage {
  items: NewsSummary[];
  page: number;
  totalPages: number;
}

interface NewsDocLike {
  _id: unknown;
  slug: string;
  title: string;
  image?: string;
  excerpt?: string;
  date: Date;
  content?: string;
  author?: string;
}

const PUBLISHED = { published: true };
const SUMMARY_FIELDS = 'slug title image excerpt date';

function toSummary(doc: NewsDocLike): NewsSummary {
  return {
    id: String(doc._id),
    slug: doc.slug,
    title: doc.title,
    image: doc.image ?? '',
    excerpt: doc.excerpt ?? '',
    date: formatNewsDate(doc.date),
  };
}

export async function latestNews(limit: number, excludeSlug?: string): Promise<NewsSummary[]> {
  try {
    await dbConnect();
    const filter = excludeSlug ? { ...PUBLISHED, slug: { $ne: excludeSlug } } : PUBLISHED;
    const docs = await News.find(filter).select(SUMMARY_FIELDS).sort({ date: -1, _id: -1 }).limit(limit).lean<NewsDocLike[]>();
    return docs.map(toSummary);
  } catch (err) {
    console.error('Failed to read latest news:', err);
    return [];
  }
}

export async function newsPage(requestedPage: number, perPage: number): Promise<NewsPage> {
  try {
    await dbConnect();
    const total = await News.countDocuments(PUBLISHED);
    const totalPages = Math.max(1, Math.ceil(total / perPage));
    const page = Math.min(Math.max(1, requestedPage), totalPages);
    const docs = await News.find(PUBLISHED)
      .select(SUMMARY_FIELDS)
      .sort({ date: -1, _id: -1 })
      .skip((page - 1) * perPage)
      .limit(perPage)
      .lean<NewsDocLike[]>();
    return { items: docs.map(toSummary), page, totalPages };
  } catch (err) {
    console.error('Failed to read news page:', err);
    return { items: [], page: 1, totalPages: 1 };
  }
}

// Deduped per request so generateMetadata and the page share one DB read.
// null means "no such published article". A DB error is rethrown so the page
// shows the error boundary instead of a 404 that would then be cached.
export const newsBySlug = cache(async (slug: string): Promise<NewsArticle | null> => {
  try {
    await dbConnect();
    const doc = await News.findOne({ ...PUBLISHED, slug }).lean<NewsDocLike>();
    if (!doc) return null;
    return { ...toSummary(doc), content: doc.content ?? '', author: doc.author ?? '' };
  } catch (err) {
    console.error(`Failed to read news article "${slug}":`, err);
    throw err;
  }
});
