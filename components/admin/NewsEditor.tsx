'use client';

import { useEffect, useMemo, useState } from 'react';
import Link from 'next/link';
import type { AdminNewsItem } from '@/lib/news/newsAdmin';
import { NEWS_LIMITS, toSlug } from '@/lib/news/newsInput';
import ImageField from './ImageField';
import VisibilitySwitch from './VisibilitySwitch';

type Draft = Omit<AdminNewsItem, 'id'>;
type Message = { type: 'success' | 'error'; text: string };
type ApiResult = { success: boolean; data?: AdminNewsItem; error?: string };

interface NewsEditorProps {
  id: string; // "new" to create an article
}

// Today in the admin's own time zone (a UTC date is already
// "tomorrow" in the evening across the Americas).
function localToday(): string {
  const now = new Date();
  const pad = (n: number) => String(n).padStart(2, '0');
  return `${now.getFullYear()}-${pad(now.getMonth() + 1)}-${pad(now.getDate())}`;
}

function emptyDraft(): Draft {
  return {
    title: '',
    slug: '',
    image: '',
    date: localToday(),
    excerpt: '',
    content: '',
    author: 'XFLAGFOOTBALL',
    published: true,
  };
}

function toDraft(item: AdminNewsItem): Draft {
  const { title, slug, image, date, excerpt, content, author, published } = item;
  return { title, slug, image, date, excerpt, content, author, published };
}

export default function NewsEditor({ id }: NewsEditorProps) {
  // Becomes the real id after the first save; the URL is updated in place so
  // the editor keeps its state (no remount, no refetch).
  const [articleId, setArticleId] = useState(id);
  const isNew = articleId === 'new';
  const [draft, setDraft] = useState<Draft | null>(isNew ? emptyDraft() : null);
  const [savedJson, setSavedJson] = useState('');
  // Slug of the saved, published version (for the "View article" link).
  const [savedSlug, setSavedSlug] = useState('');
  // New articles keep the slug in step with the title until it is edited.
  const [slugTouched, setSlugTouched] = useState(!isNew);
  const [saving, setSaving] = useState(false);
  const [message, setMessage] = useState<Message | null>(null);

  useEffect(() => {
    if (id === 'new') return;
    fetch(`/api/news/${id}`)
      .then(r => r.json() as Promise<ApiResult>)
      .then(res => {
        if (res.success && res.data) {
          const loaded = toDraft(res.data);
          setDraft(loaded);
          setSavedJson(JSON.stringify(loaded));
          setSavedSlug(loaded.published ? loaded.slug : '');
        } else {
          setMessage({ type: 'error', text: res.error ?? 'Failed to load the article.' });
        }
      })
      .catch(() => setMessage({ type: 'error', text: 'Network error while loading the article.' }));
  }, [id]);

  const isDirty = useMemo(() => draft !== null && JSON.stringify(draft) !== savedJson, [draft, savedJson]);

  useEffect(() => {
    if (!isDirty) return;
    const warn = (e: BeforeUnloadEvent) => e.preventDefault();
    window.addEventListener('beforeunload', warn);
    return () => window.removeEventListener('beforeunload', warn);
  }, [isDirty]);

  // Functional updates so a late image upload never overwrites newer edits.
  function update(patch: Partial<Draft>) {
    setDraft(prev => (prev ? { ...prev, ...patch } : prev));
  }

  function updateTitle(title: string) {
    setDraft(prev => (prev ? { ...prev, title, ...(slugTouched ? {} : { slug: toSlug(title) }) } : prev));
  }

  async function handleSave() {
    if (!draft) return;
    setSaving(true);
    setMessage(null);
    try {
      const res = await fetch(isNew ? '/api/news' : `/api/news/${articleId}`, {
        method: isNew ? 'POST' : 'PUT',
        headers: { 'Content-Type': 'application/json' },
        body: JSON.stringify(slugTouched ? draft : { ...draft, slug: '' }),
      });
      const result = (await res.json()) as ApiResult;
      if (!result.success || !result.data) {
        setMessage({ type: 'error', text: result.error ?? 'Failed to save the article.' });
        return;
      }
      const saved = toDraft(result.data);
      setDraft(saved);
      setSavedJson(JSON.stringify(saved));
      setSavedSlug(saved.published ? saved.slug : '');
      setSlugTouched(true);
      setMessage({ type: 'success', text: saved.published ? 'Saved — the article is live.' : 'Saved as a draft (not shown on the site).' });
      if (isNew) {
        setArticleId(result.data.id);
        window.history.replaceState(null, '', `/admin/news/${result.data.id}`);
      }
    } catch {
      setMessage({ type: 'error', text: 'Network error. Please try again.' });
    } finally {
      setSaving(false);
    }
  }

  const header = (
    <div className="cms-page-header">
      <div>
        <h1 className="cms-page-title">{isNew ? 'New article' : 'Edit article'}</h1>
        <p className="cms-page-desc"><Link href="/admin/news">← All news</Link></p>
      </div>
      <div className="cms-page-header-actions">
        {savedSlug && (
          <a className="cms-view-link" href={`/news/${savedSlug}`} target="_blank" rel="noopener noreferrer">View article ↗</a>
        )}
        <button className="cms-btn cms-btn-primary" onClick={handleSave} disabled={saving || !draft || !isDirty}>
          {saving ? 'Saving…' : isDirty ? (isNew ? 'Create article' : 'Save Changes') : 'Saved'}
        </button>
      </div>
    </div>
  );

  const alert = message && (
    <div className={`cms-alert cms-alert-${message.type}`} role={message.type === 'error' ? 'alert' : 'status'}>
      <span className="cms-alert-icon">{message.type === 'success' ? '✓' : '⚠'}</span>
      {message.text}
    </div>
  );

  if (!draft) {
    return <div>{header}{alert ?? <div className="cms-page-loading">Loading…</div>}</div>;
  }

  return (
    <div>
      {header}
      {alert}
      <div className="cms-news-form">
        <div className="cms-panel">
          <div className="cms-panel-body">
            <div className="cms-form-group">
              <label htmlFor="news-title">Title</label>
              <input id="news-title" className="cms-input" value={draft.title} maxLength={NEWS_LIMITS.title} onChange={e => updateTitle(e.target.value)} />
            </div>
            <div className="cms-form-group">
              <label htmlFor="news-excerpt">Summary</label>
              <p className="cms-help">Optional. Used as the search-engine description.</p>
              <textarea id="news-excerpt" className="cms-input" rows={2} value={draft.excerpt} maxLength={NEWS_LIMITS.excerpt} onChange={e => update({ excerpt: e.target.value })} />
            </div>
            <div className="cms-form-group">
              <label htmlFor="news-content">Article text</label>
              <p className="cms-help">Leave a blank line between paragraphs. Use **bold** for emphasis and [text](https://link) for links.</p>
              <textarea id="news-content" className="cms-input" rows={16} value={draft.content} maxLength={NEWS_LIMITS.content} onChange={e => update({ content: e.target.value })} />
            </div>
          </div>
        </div>

        <div className="cms-panel">
          <div className="cms-panel-body">
            <div className="cms-form-group">
              <span className="cms-label">Status</span>
              <VisibilitySwitch checked={draft.published} onChange={published => update({ published })} onLabel="Published" offLabel="Draft" />
            </div>
            <div className="cms-form-group">
              <label htmlFor="news-date">Date</label>
              <input id="news-date" type="date" className="cms-input" value={draft.date} onChange={e => update({ date: e.target.value })} />
            </div>
            <div className="cms-form-group" role="group" aria-label="Featured image">
              <span className="cms-label">Featured image</span>
              <ImageField value={draft.image} uploadKey="news" onChange={image => update({ image })} />
            </div>
            <div className="cms-form-group">
              <label htmlFor="news-slug">URL slug</label>
              <p className="cms-help">/news/{draft.slug || '…'}</p>
              <input
                id="news-slug"
                className="cms-input"
                value={draft.slug}
                maxLength={NEWS_LIMITS.slug}
                onChange={e => {
                  setSlugTouched(true);
                  update({ slug: e.target.value });
                }}
              />
            </div>
            <div className="cms-form-group">
              <label htmlFor="news-author">Author</label>
              <input id="news-author" className="cms-input" value={draft.author} maxLength={NEWS_LIMITS.author} onChange={e => update({ author: e.target.value })} />
            </div>
          </div>
        </div>
      </div>
    </div>
  );
}
