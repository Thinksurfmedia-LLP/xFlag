import mongoose, { Document, Model } from 'mongoose';

// A news article, managed under Admin → News. Only `published` articles
// appear on the public site (/news, /news/<slug>, Latest News rows).
export interface INews extends Document {
  title: string;
  slug: string;
  image: string;
  date: Date; // publication date shown on the site (stored at UTC midnight)
  excerpt: string;
  content: string; // paragraphs separated by blank lines; **bold** and [text](url) allowed
  author: string;
  published: boolean;
  createdAt: Date;
  updatedAt: Date;
}

const NewsSchema = new mongoose.Schema<INews>(
  {
    title: { type: String, required: true, trim: true },
    slug: { type: String, required: true, trim: true },
    image: { type: String, default: '' },
    date: { type: Date, required: true },
    excerpt: { type: String, default: '' },
    content: { type: String, default: '' },
    author: { type: String, default: 'XFLAGFOOTBALL' },
    published: { type: Boolean, default: true },
  },
  { timestamps: true }
);

// Unique only among docs that have a slug, so any old slug-less documents
// can't block the index build.
NewsSchema.index({ slug: 1 }, { unique: true, partialFilterExpression: { slug: { $type: 'string' } } });

// Public lists read newest published first.
NewsSchema.index({ published: 1, date: -1 });

// Prevent re-compilation of model in dev
export const News: Model<INews> = mongoose.models.News || mongoose.model<INews>('News', NewsSchema);

export default News;
