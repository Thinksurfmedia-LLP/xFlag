import Link from 'next/link';
import type { NewsSummary } from '@/lib/news/newsStore';
import { safeImageSrc } from '@/lib/cms/safeUrl';
import './news.css';

interface NewsCardProps {
  item: NewsSummary;
}

// One article card (image, title, date) linking to /news/<slug>. Used on
// the News page and in the Latest News rows.
export default function NewsCard({ item }: NewsCardProps) {
  const href = `/news/${item.slug}`;
  const image = safeImageSrc(item.image);
  return (
    <article className="news-area news-card">
      <Link href={href} className="image-area" tabIndex={-1} aria-hidden="true">
        {image ? <img src={image} alt="" width={335} height={255} loading="lazy" /> : <span className="news-card-placeholder" />}
      </Link>
      <div className="content-area">
        <h3><Link href={href}>{item.title}</Link></h3>
        {item.date && <p>{item.date}</p>}
      </div>
    </article>
  );
}
