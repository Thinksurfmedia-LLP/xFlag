'use client';

import { useEffect, useMemo, useState, type FormEvent } from 'react';
import VisibilitySwitch from '@/components/admin/VisibilitySwitch';
import { formatPrice } from '@/lib/store/catalogUtils';
import type { CurationFilters, CurationProduct, ListMeta, SelectionItem } from '@/lib/store/types';

export type Message = { type: 'success' | 'error'; text: string };

/** One row of the working selection. Browse and Store order both edit this list. */
export type DraftItem = {
  productId: string;
  name: string;
  image: string;
  price: number;
  status: string;
  sortOrder: number;
  featured: boolean;
  sellable: boolean;
};

export function draftFromSelection(item: SelectionItem): DraftItem {
  return {
    productId: item.productId,
    name: item.product?.name ?? 'Product no longer available',
    image: item.product?.image ?? '',
    price: item.product?.price ?? 0,
    status: item.product?.status ?? 'missing',
    sortOrder: item.sortOrder,
    featured: item.featured,
    sellable: item.sellable,
  };
}

export function draftFromProduct(product: CurationProduct, sortOrder: number): DraftItem {
  return {
    productId: product._id,
    name: product.name,
    image: product.image,
    price: product.price,
    status: product.status,
    sortOrder,
    featured: false,
    sellable: product.status === 'active',
  };
}

export type StoreApiOk<B> = { ok: true; status: number; body: B };
export type StoreApiFail = { ok: false; status: number; code: string; error: string; body: Record<string, unknown> };
export type StoreApiResult<B> = StoreApiOk<B> | StoreApiFail;

const GENERIC_ERROR = 'Something went wrong. Please try again.';

/** Calls an admin store API and returns either the parsed success body or the error envelope. */
export async function callStoreApi<B>(url: string, init?: RequestInit): Promise<StoreApiResult<B>> {
  let res: Response;
  try {
    res = await fetch(url, { cache: 'no-store', ...init });
  } catch {
    return { ok: false, status: 0, code: 'network', error: 'Network error. Please try again.', body: {} };
  }
  const json = (await res.json().catch(() => null)) as Record<string, unknown> | null;
  if (res.ok && json?.success === true) {
    return { ok: true, status: res.status, body: json as B };
  }
  return {
    ok: false,
    status: res.status,
    code: typeof json?.code === 'string' ? json.code : '',
    error: typeof json?.error === 'string' ? json.error : GENERIC_ERROR,
    body: json ?? {},
  };
}

export function jsonInit(method: 'POST' | 'PUT', payload: unknown): RequestInit {
  return {
    method,
    headers: { 'Content-Type': 'application/json' },
    body: JSON.stringify(payload),
  };
}

/** Short local date and time for admin tables; empty string when missing or invalid. */
export function formatDateTime(iso: string | null | undefined): string {
  if (!iso) return '';
  const date = new Date(iso);
  return Number.isNaN(date.getTime()) ? '' : date.toLocaleString();
}

export function statusBadgeClass(status: string): string {
  return status === 'active' ? 'store-admin-badge is-ok' : 'store-admin-badge is-warn';
}

export function Thumb({ src }: { src: string }) {
  if (!src) return <span className="store-admin-thumb" aria-hidden="true" />;
  return <img className="store-admin-thumb" src={src} alt="" loading="lazy" />;
}

export function Pager({ page, pageCount, onPage }: { page: number; pageCount: number; onPage: (page: number) => void }) {
  return (
    <nav className="store-admin-pager" aria-label="Pagination">
      <button type="button" className="cms-btn cms-btn-outline" disabled={page <= 1} onClick={() => onPage(page - 1)}>
        Previous
      </button>
      <span>Page {page} of {pageCount}</span>
      <button type="button" className="cms-btn cms-btn-outline" disabled={page >= pageCount} onClick={() => onPage(page + 1)}>
        Next
      </button>
    </nav>
  );
}

type CatalogBody = { success: true; data: CurationProduct[]; meta: ListMeta; filters: CurationFilters };
type SelectedFilter = 'all' | 'yes' | 'no';
const UNASSIGNED = 'none';

type Props = {
  draft: DraftItem[];
  max: number;
  onAdd: (product: CurationProduct) => void;
  onRemove: (productId: string) => void;
  onSetFeatured: (productId: string, featured: boolean) => void;
};

export default function CurationTab({ draft, max, onAdd, onRemove, onSetFeatured }: Props) {
  const [organization, setOrganization] = useState('');
  const [category, setCategory] = useState('');
  const [selected, setSelected] = useState<SelectedFilter>('all');
  const [searchText, setSearchText] = useState('');
  const [query, setQuery] = useState('');
  const [page, setPage] = useState(1);
  const [products, setProducts] = useState<CurationProduct[]>([]);
  const [loaded, setLoaded] = useState(false);
  const [meta, setMeta] = useState<ListMeta | null>(null);
  const [filters, setFilters] = useState<CurationFilters | null>(null);
  const [setup, setSetup] = useState<string | null>(null);
  const [error, setError] = useState<string | null>(null);
  const [notice, setNotice] = useState<Message | null>(null);

  useEffect(() => {
    let ignore = false;
    const params = new URLSearchParams({ selected, page: String(page) });
    if (organization) params.set('organization', organization);
    if (category) params.set('category', category);
    if (query) params.set('q', query);
    callStoreApi<CatalogBody>(`/api/admin/store/catalog?${params.toString()}`).then(result => {
      if (ignore) return;
      setLoaded(true);
      if (result.ok) {
        setProducts(result.body.data);
        setMeta(result.body.meta);
        setFilters(result.body.filters);
        setSetup(null);
        setError(null);
        return;
      }
      if (result.status === 503) setSetup(result.error);
      else setError(result.error);
    });
    return () => {
      ignore = true;
    };
  }, [organization, category, selected, query, page]);

  const draftById = useMemo(() => new Map(draft.map(item => [item.productId, item])), [draft]);
  const organizations = filters?.organizations ?? [];
  const categories = filters?.categories ?? [];

  function handleSearch(event: FormEvent<HTMLFormElement>) {
    event.preventDefault();
    setQuery(searchText.trim());
    setPage(1);
  }

  function handleSelect(product: CurationProduct, checked: boolean) {
    if (!checked) {
      onRemove(product._id);
      return;
    }
    if (draft.length >= max) {
      setNotice({ type: 'error', text: `The store can hold at most ${max} products.` });
      return;
    }
    setNotice(null);
    onAdd(product);
  }

  return (
    <div>
      {setup && (
        <div className="cms-alert cms-alert-info" role="status">
          <span className="cms-alert-icon" aria-hidden="true">ℹ</span>
          {setup}
        </div>
      )}
      {error && (
        <div className="cms-alert cms-alert-error" role="alert">
          <span className="cms-alert-icon" aria-hidden="true">⚠</span>
          {error}
        </div>
      )}
      {notice && (
        <div className={`cms-alert cms-alert-${notice.type}`} role={notice.type === 'error' ? 'alert' : 'status'}>
          <span className="cms-alert-icon" aria-hidden="true">{notice.type === 'success' ? '✓' : '⚠'}</span>
          {notice.text}
        </div>
      )}

      <form className="store-admin-filters" onSubmit={handleSearch} role="search">
        <label>
          Organization
          <select
            className="cms-input"
            value={organization}
            onChange={event => {
              setOrganization(event.target.value);
              setPage(1);
            }}
          >
            <option value="">All organizations</option>
            {organizations.map(org => (
              <option key={org._id} value={org._id}>{org.name} ({org.count})</option>
            ))}
            <option value={UNASSIGNED}>Unassigned ({filters?.unassignedCount ?? 0})</option>
          </select>
        </label>
        <label>
          Category
          <select
            className="cms-input"
            value={category}
            onChange={event => {
              setCategory(event.target.value);
              setPage(1);
            }}
          >
            <option value="">All categories</option>
            {categories.map(cat => (
              <option key={cat._id} value={cat.slug}>{cat.name}</option>
            ))}
          </select>
        </label>
        <label>
          Show
          <select
            className="cms-input"
            value={selected}
            onChange={event => {
              setSelected(event.target.value as SelectedFilter);
              setPage(1);
            }}
          >
            <option value="all">All products</option>
            <option value="yes">In store</option>
            <option value="no">Not in store</option>
          </select>
        </label>
        <label>
          Search
          <input
            className="cms-input"
            type="search"
            value={searchText}
            onChange={event => setSearchText(event.target.value)}
            placeholder="Name, slug or description"
          />
        </label>
        <button type="submit" className="cms-btn cms-btn-outline">Search</button>
      </form>

      <p className="store-admin-muted">
        {meta ? `${meta.total} matching products.` : ''} Changes stay here until you press Save selection.
      </p>

      <div className="store-admin-table-wrap">
        <table className="store-admin-table">
          <thead>
            <tr>
              <th scope="col">Product</th>
              <th scope="col">Organization</th>
              <th scope="col">Category</th>
              <th scope="col">Price</th>
              <th scope="col">Stock</th>
              <th scope="col">In store</th>
              <th scope="col">Featured</th>
            </tr>
          </thead>
          <tbody>
            {products.map(product => {
              const item = draftById.get(product._id);
              return (
                <tr key={product._id}>
                  <td>
                    <div className="store-admin-product">
                      <Thumb src={product.image} />
                      <div className="store-admin-stack">
                        <span className="store-admin-name">{product.name}</span>
                        <span className="store-admin-muted">{product.slug}</span>
                        <span className={statusBadgeClass(product.status)}>{product.status}</span>
                      </div>
                    </div>
                  </td>
                  <td>{product.organization?.name ?? 'Unassigned'}</td>
                  <td>{product.category?.name ?? '—'}</td>
                  <td>{formatPrice(product.price)}</td>
                  <td>{product.totalStock}</td>
                  <td>
                    <VisibilitySwitch
                      checked={Boolean(item)}
                      onChange={checked => handleSelect(product, checked)}
                      onLabel="In store"
                      offLabel="Not in store"
                    />
                  </td>
                  <td>
                    {item ? (
                      <VisibilitySwitch
                        checked={item.featured}
                        onChange={checked => onSetFeatured(product._id, checked)}
                        onLabel="Featured"
                        offLabel="Not featured"
                      />
                    ) : (
                      <span className="store-admin-muted">Add to store first</span>
                    )}
                  </td>
                </tr>
              );
            })}
            {loaded && products.length === 0 && !error && !setup && (
              <tr>
                <td colSpan={7}>
                  <div className="cms-empty-note">No products match these filters.</div>
                </td>
              </tr>
            )}
          </tbody>
        </table>
      </div>

      {meta && meta.pageCount > 1 && (
        <Pager page={meta.page} pageCount={meta.pageCount} onPage={setPage} />
      )}
    </div>
  );
}
