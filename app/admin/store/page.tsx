'use client';

import { useCallback, useEffect, useMemo, useState } from 'react';
import type { CurationProduct, SelectionData, SelectionSaveRequest } from '@/lib/store/types';
import CurationTab, {
  callStoreApi,
  draftFromProduct,
  draftFromSelection,
  jsonInit,
  type DraftItem,
  type Message,
} from './CurationTab';
import OrderTab from './OrderTab';
import SettlementTab from './SettlementTab';
import PaymentsTab from './PaymentsTab';

type TabKey = 'browse' | 'order' | 'settlement' | 'payments';

const TABS: { key: TabKey; label: string }[] = [
  { key: 'browse', label: 'Browse FlagMag products' },
  { key: 'order', label: 'Store order' },
  { key: 'settlement', label: 'Settlement' },
  { key: 'payments', label: 'Payments & refunds' },
];

const SORT_STEP = 10;
const DEFAULT_MAX = 500;

type SelectionBody = { success: true; data: SelectionData };
type SaveItem = SelectionSaveRequest['items'][number];

/** Sort order for a product appended to the end of the draft: max + 10 (0 when empty). */
function nextSortOrder(draft: DraftItem[]): number {
  return Math.max(-SORT_STEP, ...draft.map(item => item.sortOrder)) + SORT_STEP;
}

function sortDraft(items: DraftItem[]): DraftItem[] {
  return [...items].sort((a, b) => a.sortOrder - b.sortOrder);
}

function toSaveItems(draft: DraftItem[]): SaveItem[] {
  return draft.map(item => ({ productId: item.productId, sortOrder: item.sortOrder, featured: item.featured }));
}

/** Comparable snapshot of a list of save items, independent of list order. */
function snapshotOf(items: SaveItem[]): string {
  return JSON.stringify([...items].sort((a, b) => a.productId.localeCompare(b.productId)));
}

export default function AdminStorePage() {
  const [tab, setTab] = useState<TabKey>('browse');
  const [selection, setSelection] = useState<SelectionData | null>(null);
  const [draft, setDraft] = useState<DraftItem[]>([]);
  const [setup, setSetup] = useState<string | null>(null);
  const [message, setMessage] = useState<Message | null>(null);
  const [saving, setSaving] = useState(false);

  const applySelection = useCallback((data: SelectionData) => {
    setSelection(data);
    setDraft(sortDraft(data.items.map(draftFromSelection)));
  }, []);

  useEffect(() => {
    let ignore = false;
    callStoreApi<SelectionBody>('/api/admin/store/selection').then(result => {
      if (ignore) return;
      if (result.ok) {
        applySelection(result.body.data);
        setSetup(null);
        return;
      }
      if (result.status === 503) setSetup(result.error);
      else setMessage({ type: 'error', text: result.error });
    });
    return () => {
      ignore = true;
    };
  }, [applySelection]);

  const savedSnapshot = useMemo(
    () => (selection ? snapshotOf(toSaveItems(selection.items.map(draftFromSelection))) : ''),
    [selection],
  );
  const dirty = selection !== null && snapshotOf(toSaveItems(draft)) !== savedSnapshot;
  const max = selection?.max ?? DEFAULT_MAX;

  function handleAdd(product: CurationProduct) {
    setDraft(prev => {
      if (prev.some(item => item.productId === product._id)) return prev;
      return [...prev, draftFromProduct(product, nextSortOrder(prev))];
    });
  }

  function handleRemove(productId: string) {
    setDraft(prev => prev.filter(item => item.productId !== productId));
  }

  function handleSetFeatured(productId: string, featured: boolean) {
    setDraft(prev => prev.map(item => (item.productId === productId ? { ...item, featured } : item)));
  }

  function handleMove(index: number, delta: -1 | 1) {
    setDraft(prev => {
      const target = index + delta;
      if (target < 0 || target >= prev.length) return prev;
      const next = [...prev];
      [next[index], next[target]] = [next[target], next[index]];
      return next.map((item, position) => ({ ...item, sortOrder: position * SORT_STEP }));
    });
  }

  async function handleSave() {
    if (!selection) return;
    setSaving(true);
    setMessage(null);
    const result = await callStoreApi<SelectionBody>(
      '/api/admin/store/selection',
      jsonInit('PUT', { version: selection.version, items: toSaveItems(draft) }),
    );
    setSaving(false);
    if (result.ok) {
      applySelection(result.body.data);
      setMessage({ type: 'success', text: 'Store selection saved.' });
      return;
    }
    if (result.status === 503) {
      setSetup(result.error);
      return;
    }
    if (result.code === 'selection_conflict') {
      setMessage({ type: 'error', text: 'Someone else changed the selection. Reload this page to see their changes before saving again.' });
      return;
    }
    if (result.code === 'invalid_products') {
      const ids = Array.isArray(result.body.productIds) ? (result.body.productIds as string[]) : [];
      const names = ids.map(id => draft.find(item => item.productId === id)?.name ?? id);
      setMessage({
        type: 'error',
        text: `These products can't be added because they are not active or not in your scope: ${names.join(', ')}.`,
      });
      return;
    }
    setMessage({ type: 'error', text: result.error });
  }

  const showSelectionTabs = tab === 'browse' || tab === 'order';

  return (
    <div>
      <style>{STORE_ADMIN_CSS}</style>
      <div className="cms-page-header">
        <div>
          <h1 className="cms-page-title">Store products</h1>
          <p className="cms-page-desc">
            Choose which FlagMag products appear in the XFlag store, set their order, and track settlement and refunds.
          </p>
        </div>
      </div>

      {setup && (
        <div className="cms-alert cms-alert-info" role="status">
          <span className="cms-alert-icon" aria-hidden="true">ℹ</span>
          {setup}
        </div>
      )}
      {message && (
        <div className={`cms-alert cms-alert-${message.type}`} role={message.type === 'error' ? 'alert' : 'status'}>
          <span className="cms-alert-icon" aria-hidden="true">{message.type === 'success' ? '✓' : '⚠'}</span>
          {message.text}
        </div>
      )}

      <div className="cms-tabs" role="tablist" aria-label="Store admin sections">
        {TABS.map(item => (
          <button
            key={item.key}
            type="button"
            role="tab"
            id={`store-tab-${item.key}`}
            aria-selected={tab === item.key}
            aria-controls={`store-panel-${item.key}`}
            className={`cms-tab-btn${tab === item.key ? ' active' : ''}`}
            onClick={() => {
              setTab(item.key);
              setMessage(null);
            }}
          >
            {item.key === 'order' ? `${item.label} (${draft.length})` : item.label}
          </button>
        ))}
      </div>

      <div role="tabpanel" id={`store-panel-${tab}`} aria-labelledby={`store-tab-${tab}`}>
        {showSelectionTabs && (
          <div className="store-admin-savebar">
            <span className="store-admin-muted">
              {dirty ? 'You have unsaved changes.' : 'No unsaved changes.'} {draft.length} of {max} products in store.
            </span>
            <button
              type="button"
              className="cms-btn cms-btn-primary"
              disabled={!dirty || saving || selection === null}
              onClick={handleSave}
            >
              {saving ? 'Saving…' : 'Save selection'}
            </button>
          </div>
        )}

        {tab === 'browse' && (
          <CurationTab
            draft={draft}
            max={max}
            onAdd={handleAdd}
            onRemove={handleRemove}
            onSetFeatured={handleSetFeatured}
          />
        )}
        {tab === 'order' && (
          <OrderTab
            draft={draft}
            onMove={handleMove}
            onRemove={handleRemove}
            onSetFeatured={handleSetFeatured}
          />
        )}
        {tab === 'settlement' && <SettlementTab />}
        {tab === 'payments' && <PaymentsTab />}
      </div>
    </div>
  );
}

const STORE_ADMIN_CSS = `
.store-admin-filters { display: flex; flex-wrap: wrap; gap: 12px; align-items: flex-end; margin-bottom: 16px; }
.store-admin-filters label { display: flex; flex-direction: column; gap: 4px; font-size: 0.85rem; font-weight: 600; color: #475569; }
.store-admin-filters .cms-input { min-width: 180px; }
.store-admin-muted { color: #64748b; font-size: 0.85rem; }
.store-admin-savebar { display: flex; justify-content: space-between; align-items: center; gap: 16px; flex-wrap: wrap; margin-bottom: 16px; }
.store-admin-table-wrap { overflow-x: auto; background: #fff; border: 1px solid #e2e8f0; border-radius: 12px; }
.store-admin-table { width: 100%; border-collapse: collapse; font-size: 0.9rem; }
.store-admin-table th, .store-admin-table td { padding: 12px 14px; border-bottom: 1px solid #f1f5f9; text-align: left; vertical-align: middle; }
.store-admin-table th { font-size: 0.75rem; text-transform: uppercase; letter-spacing: 0.04em; color: #64748b; background: #f8fafc; }
.store-admin-product { display: flex; align-items: center; gap: 12px; }
.store-admin-stack { display: flex; flex-direction: column; gap: 2px; }
.store-admin-name { font-weight: 600; color: #0f172a; }
.store-admin-thumb { width: 44px; height: 44px; object-fit: cover; border-radius: 8px; background: #e2e8f0; flex-shrink: 0; }
.store-admin-badge { display: inline-block; padding: 2px 8px; border-radius: 999px; font-size: 0.75rem; font-weight: 600; width: fit-content; }
.store-admin-badge.is-ok { background: #dcfce7; color: #166534; }
.store-admin-badge.is-warn { background: #fef3c7; color: #92400e; }
.store-admin-actions { display: flex; gap: 6px; }
.store-admin-pager { display: flex; justify-content: center; align-items: center; gap: 16px; margin-top: 16px; }
.store-admin-totals { display: grid; grid-template-columns: repeat(auto-fit, minmax(180px, 1fr)); gap: 12px; margin-bottom: 20px; }
.store-admin-total .cms-panel-body { display: flex; flex-direction: column; gap: 6px; }
.store-admin-total-value { font-size: 1.5rem; font-weight: 700; color: #0f172a; }
`;
