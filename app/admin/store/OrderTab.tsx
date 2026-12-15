'use client';

import VisibilitySwitch from '@/components/admin/VisibilitySwitch';
import { formatPrice } from '@/lib/store/catalogUtils';
import { Thumb, type DraftItem } from './CurationTab';

type Props = {
  draft: DraftItem[];
  onMove: (index: number, delta: -1 | 1) => void;
  onRemove: (productId: string) => void;
  onSetFeatured: (productId: string, featured: boolean) => void;
};

export default function OrderTab({ draft, onMove, onRemove, onSetFeatured }: Props) {
  if (draft.length === 0) {
    return <div className="cms-empty-note">Nothing is in the store yet. Add products on the Browse tab.</div>;
  }

  return (
    <div className="store-admin-table-wrap">
      <table className="store-admin-table">
        <thead>
          <tr>
            <th scope="col">#</th>
            <th scope="col">Product</th>
            <th scope="col">Price</th>
            <th scope="col">Featured</th>
            <th scope="col">Move</th>
            <th scope="col">Remove</th>
          </tr>
        </thead>
        <tbody>
          {draft.map((item, index) => (
            <tr key={item.productId}>
              <td>{index + 1}</td>
              <td>
                <div className="store-admin-product">
                  <Thumb src={item.image} />
                  <div className="store-admin-stack">
                    <span className="store-admin-name">{item.name}</span>
                    {!item.sellable && <span className="store-admin-badge is-warn">Not sellable</span>}
                  </div>
                </div>
              </td>
              <td>{formatPrice(item.price)}</td>
              <td>
                <VisibilitySwitch
                  checked={item.featured}
                  onChange={checked => onSetFeatured(item.productId, checked)}
                  onLabel="Featured"
                  offLabel="Not featured"
                />
              </td>
              <td>
                <div className="store-admin-actions">
                  <button
                    type="button"
                    className="cms-btn cms-btn-outline"
                    disabled={index === 0}
                    aria-label={`Move ${item.name} up`}
                    onClick={() => onMove(index, -1)}
                  >
                    ↑
                  </button>
                  <button
                    type="button"
                    className="cms-btn cms-btn-outline"
                    disabled={index === draft.length - 1}
                    aria-label={`Move ${item.name} down`}
                    onClick={() => onMove(index, 1)}
                  >
                    ↓
                  </button>
                </div>
              </td>
              <td>
                <button
                  type="button"
                  className="cms-btn cms-btn-danger"
                  aria-label={`Remove ${item.name} from store`}
                  onClick={() => onRemove(item.productId)}
                >
                  Remove
                </button>
              </td>
            </tr>
          ))}
        </tbody>
      </table>
    </div>
  );
}
