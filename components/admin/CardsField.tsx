'use client';

import type { CardItemFieldDef } from '@/lib/cms/pageRegistry';
import { moveItem, removeAt } from './arrayUtils';
import ImageField from './ImageField';

export type CardItem = Record<string, string> & { id: string };

interface CardsFieldProps {
  value: CardItem[];
  itemFields: CardItemFieldDef[];
  itemLabel: string;
  newItem: Record<string, string>;
  uploadKey: string;
  // Functional updates: an image upload finishing later must apply to the
  // latest list, not the one captured when the upload started.
  onChange: (update: (prev: CardItem[]) => CardItem[]) => void;
}

function newId(existing: CardItem[]): string {
  const ids = new Set(existing.map(item => item.id));
  let id = `item-${Date.now().toString(36)}`;
  for (let n = 2; ids.has(id); n++) id = `item-${Date.now().toString(36)}-${n}`;
  return id;
}

function moveById(items: CardItem[], id: string, delta: -1 | 1): CardItem[] {
  const index = items.findIndex(item => item.id === id);
  return index < 0 ? items : moveItem(items, index, delta);
}

function removeById(items: CardItem[], id: string): CardItem[] {
  const index = items.findIndex(item => item.id === id);
  return index < 0 ? items : removeAt(items, index);
}

function patchItem(items: CardItem[], id: string, key: string, value: string): CardItem[] {
  return items.map(item => (item.id === id ? { ...item, [key]: value } : item));
}

// Editable list of cards (flyers, news cards, ...). Each card is a small
// form built from `itemFields`; cards can be added, reordered and removed.
export default function CardsField({ value, itemFields, itemLabel, newItem, uploadKey, onChange }: CardsFieldProps) {
  return (
    <div className="cms-repeat-list">
      {value.length === 0 && <div className="cms-empty-note">No {itemLabel.toLowerCase()}s yet — the section will be empty.</div>}
      <div className="cms-cards-grid">
        {value.map((item, index) => (
          <div key={item.id} className="cms-item-card">
            <div className="cms-item-card-head">
              <h3>{itemLabel} {index + 1}</h3>
              <div className="cms-block-controls">
                <button type="button" className="cms-btn-icon" title="Move earlier" aria-label={`Move ${itemLabel} ${index + 1} earlier`} disabled={index === 0} onClick={() => onChange(prev => moveById(prev, item.id, -1))}>↑</button>
                <button type="button" className="cms-btn-icon" title="Move later" aria-label={`Move ${itemLabel} ${index + 1} later`} disabled={index === value.length - 1} onClick={() => onChange(prev => moveById(prev, item.id, 1))}>↓</button>
                <button type="button" className="cms-btn-icon cms-btn-danger" title="Remove" aria-label={`Remove ${itemLabel} ${index + 1}`} onClick={() => onChange(prev => removeById(prev, item.id))}>✕</button>
              </div>
            </div>
            <div className="cms-item-card-body">
              {itemFields.map(field => {
                const inputId = `${uploadKey}-${item.id}-${field.key}`;
                const setValue = (v: string) => onChange(prev => patchItem(prev, item.id, field.key, v));
                return (
                  <div key={field.key} className="cms-form-group">
                    <label htmlFor={field.type === 'text' ? inputId : undefined}>{field.label}</label>
                    {field.help && <p className="cms-help">{field.help}</p>}
                    {field.type === 'image' ? (
                      // Names the upload button's group so screen readers hear
                      // "Flyer image", not just "Replace image".
                      <div role="group" aria-label={`${itemLabel} ${index + 1} ${field.label}`}>
                        <ImageField value={item[field.key] ?? ''} uploadKey={`${uploadKey}-${item.id}`} onChange={setValue} />
                      </div>
                    ) : (
                      <input id={inputId} className="cms-input" value={item[field.key] ?? ''} onChange={e => setValue(e.target.value)} />
                    )}
                  </div>
                );
              })}
            </div>
          </div>
        ))}
      </div>
      <div>
        <button type="button" className="cms-btn-text" onClick={() => onChange(prev => [...prev, { ...newItem, id: newId(prev) }])}>
          + Add {itemLabel.toLowerCase()}
        </button>
      </div>
    </div>
  );
}
