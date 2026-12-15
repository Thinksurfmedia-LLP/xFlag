'use client';

import { useState, type ReactNode } from 'react';
import ProductGallery from '@/components/store/ProductGallery';
import ProductHeaderActions from '@/components/store/ProductHeaderActions';
import ProductOptions, { type OptionsChange, type ProductOptionsSettings } from '@/components/store/ProductOptions';
import type { StoreProduct } from '@/lib/store/types';
import { colorImageFor, type Selection } from '@/lib/store/catalogUtils';

export type ProductDetailViewProps = {
  product: StoreProduct;
  initial: Selection;
  settings: ProductOptionsSettings;
  tags: ReactNode;
  intro: ReactNode;
  children: ReactNode;
};

/**
 * Gallery column + `.product-details-wrap` of the product page. Owns the colour/size
 * selection that the gallery (colour photo) and the wishlist heart both follow.
 * Server-rendered pieces come in as slots: `tags` (ul.tag), `intro` (New, name,
 * subtitle, price row) and `children` (description + accordion).
 */
export default function ProductDetailView({ product, initial, settings, tags, intro, children }: ProductDetailViewProps) {
  const [selection, setSelection] = useState({ color: initial.color, size: initial.size });
  const activeImage = selection.color ? colorImageFor(product, selection.color) : '';

  const onOptionsChange = ({ color, size }: OptionsChange) => {
    if (color !== selection.color || size !== selection.size) setSelection({ color, size });
  };

  return (
    <>
      <div className="col-lg-7">
        <ProductGallery images={product.images} name={product.name} activeImage={activeImage || undefined} />
      </div>
      <div className="col-lg-5">
        <div className="product-details-wrap">
          <div className="row justify-content-between">
            <div className="col">{tags}</div>
            <div className="col-auto">
              <ProductHeaderActions slug={product.slug} name={product.name} size={selection.size} color={selection.color} />
            </div>
          </div>
          {intro}
          <ProductOptions product={product} initial={initial} settings={settings} onChange={onOptionsChange} />
          {children}
        </div>
      </div>
    </>
  );
}
