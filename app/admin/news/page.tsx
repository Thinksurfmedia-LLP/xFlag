'use client';

import { useEffect, useState } from 'react';
import Link from 'next/link';
import type { AdminNewsItem } from '@/lib/news/newsAdmin';
import { formatNewsDate } from '@/lib/news/newsInput';

type Message = { type: 'success' | 'error'; text: string };

export default function AdminNewsList() {
  const [items, setItems] = useState<AdminNewsItem[] | null>(null);
  const [message, setMessage] = useState<Message | null>(null);
  const [deletingId, setDeletingId] = useState<string | null>(null);

  useEffect(() => {
    fetch('/api/news')
      .then(r => r.json() as Promise<{ success: boolean; data?: AdminNewsItem[]; error?: string }>)
      .then(res => {
        if (res.success && res.data) setItems(res.data);
        else setMessage({ type: 'error', text: res.error ?? 'Failed to load news.' });
      })
      .catch(() => setMessage({ type: 'error', text: 'Network error while loading news.' }));
  }, []);

  async function handleDelete(item: AdminNewsItem) {
    if (!window.confirm(`Delete "${item.title}"? This cannot be undone.`)) return;
    setDeletingId(item.id);
    setMessage(null);
    try {
      const res = await fetch(`/api/news/${item.id}`, { method: 'DELETE' });
      const result = (await res.json()) as { success: boolean; error?: string };
      if (result.success) {
        setItems(prev => (prev ? prev.filter(i => i.id !== item.id) : prev));
        setMessage({ type: 'success', text: `"${item.title}" deleted.` });
      } else {
        setMessage({ type: 'error', text: result.error ?? 'Failed to delete the article.' });
      }
    } catch {
      setMessage({ type: 'error', text: 'Network error. Please try again.' });
    } finally {
      setDeletingId(null);
    }
  }

  return (
    <div>
      <div className="cms-page-header">
        <div>
          <h1 className="cms-page-title">News</h1>
          <p className="cms-page-desc">Published articles appear on the News page and in the Latest News rows, newest first.</p>
        </div>
        <div className="cms-page-header-actions">
          <Link className="cms-view-link" href="/admin/pages/news">Page banner &amp; SEO</Link>
          <a className="cms-view-link" href="/news" target="_blank" rel="noopener noreferrer">View page ↗</a>
          <Link className="cms-btn cms-btn-primary" href="/admin/news/new">+ New article</Link>
        </div>
      </div>

      {message && (
        <div className={`cms-alert cms-alert-${message.type}`} role={message.type === 'error' ? 'alert' : 'status'}>
          <span className="cms-alert-icon">{message.type === 'success' ? '✓' : '⚠'}</span>
          {message.text}
        </div>
      )}

      <div className="cms-panel">
        <div className="cms-panel-body">
          {items === null && !message && <div className="cms-page-loading">Loading…</div>}
          {items && items.length === 0 && (
            <div className="cms-empty-note">No articles yet. Click “+ New article” to write the first one.</div>
          )}
          {items && items.length > 0 && (
            <ul className="cms-news-list">
              {items.map(item => (
                <li key={item.id} className="cms-news-row">
                  <div className="cms-news-thumb">
                    {item.image ? <img src={item.image} alt="" /> : <span aria-hidden="true">—</span>}
                  </div>
                  <div className="cms-news-main">
                    <Link href={`/admin/news/${item.id}`} className="cms-news-title">{item.title}</Link>
                    <div className="cms-news-meta">
                      <span>{formatNewsDate(item.date)}</span>
                      <span className={`cms-news-status${item.published ? ' is-live' : ''}`}>{item.published ? 'Published' : 'Draft'}</span>
                      <span className="cms-news-slug">/news/{item.slug}</span>
                    </div>
                  </div>
                  <div className="cms-news-actions">
                    <Link className="cms-btn cms-btn-outline" href={`/admin/news/${item.id}`}>Edit</Link>
                    <button
                      type="button"
                      className="cms-btn cms-btn-danger"
                      onClick={() => handleDelete(item)}
                      disabled={deletingId === item.id}
                      aria-label={`Delete ${item.title}`}
                    >
                      {deletingId === item.id ? 'Deleting…' : 'Delete'}
                    </button>
                  </div>
                </li>
              ))}
            </ul>
          )}
        </div>
      </div>
    </div>
  );
}
