'use client';

import { useEffect, useRef, type CSSProperties, type KeyboardEvent } from 'react';
import { createPortal } from 'react-dom';

const FOCUSABLE = 'button:not([disabled])';

const overlayStyle: CSSProperties = {
  position: 'fixed',
  inset: 0,
  zIndex: 100000,
  background: 'rgba(12, 13, 17, 0.94)',
  display: 'flex',
  alignItems: 'center',
  justifyContent: 'center',
  padding: '60px 70px',
  outline: 'none',
};
const roundBtn: CSSProperties = {
  position: 'absolute',
  width: 44,
  height: 44,
  borderRadius: '50%',
  border: '1px solid rgba(255, 255, 255, 0.3)',
  background: 'rgba(0, 0, 0, 0.5)',
  color: '#fff',
  display: 'flex',
  alignItems: 'center',
  justifyContent: 'center',
  fontSize: 18,
};
const counterStyle: CSSProperties = { position: 'absolute', top: 22, left: 24, color: '#fff', fontSize: 14 };

export type ImageLightboxProps = {
  images: string[];
  index: number;
  name: string;
  onIndexChange: (index: number) => void;
  onClose: () => void;
};

/**
 * Full-screen image viewer (stands in for the template's fancybox gallery).
 */
export default function ImageLightbox({ images, index, name, onIndexChange, onClose }: ImageLightboxProps) {
  const dialogRef = useRef<HTMLDivElement>(null);
  const closeRef = useRef<HTMLButtonElement>(null);
  const count = images.length;

  useEffect(() => {
    const previous = document.activeElement;
    const { overflow } = document.body.style;
    document.body.style.overflow = 'hidden';
    closeRef.current?.focus();
    return () => {
      document.body.style.overflow = overflow;
      if (previous instanceof HTMLElement) previous.focus();
    };
  }, []);

  const go = (delta: number) => onIndexChange((index + delta + count) % count);

  const trapTab = (event: KeyboardEvent<HTMLDivElement>) => {
    const nodes = [...(dialogRef.current?.querySelectorAll<HTMLButtonElement>(FOCUSABLE) ?? [])];
    if (nodes.length === 0) return;
    const firstNode = nodes[0];
    const lastNode = nodes[nodes.length - 1];
    const active = document.activeElement;
    // Focus sits on the dialog itself after a click on the image or backdrop.
    if (active === dialogRef.current) {
      event.preventDefault();
      (event.shiftKey ? lastNode : firstNode).focus();
    } else if (event.shiftKey && active === firstNode) {
      event.preventDefault();
      lastNode.focus();
    } else if (!event.shiftKey && active === lastNode) {
      event.preventDefault();
      firstNode.focus();
    }
  };

  const onKeyDown = (event: KeyboardEvent<HTMLDivElement>) => {
    // React events bubble through portals; keep the gallery's own arrow keys out of it.
    event.stopPropagation();
    if (event.key === 'Escape') {
      event.preventDefault();
      onClose();
    } else if (event.key === 'ArrowRight' && count > 1) {
      event.preventDefault();
      go(1);
    } else if (event.key === 'ArrowLeft' && count > 1) {
      event.preventDefault();
      go(-1);
    } else if (event.key === 'Tab') {
      trapTab(event);
    }
  };

  return createPortal(
    <div
      ref={dialogRef}
      role="dialog"
      tabIndex={-1}
      aria-modal="true"
      aria-label={`${name} images`}
      style={overlayStyle}
      onKeyDown={onKeyDown}
      onClick={(e) => e.target === e.currentTarget && onClose()}
    >
      <span style={counterStyle} aria-live="polite">{index + 1} / {count}</span>
      {/* eslint-disable-next-line @next/next/no-img-element */}
      <img
        src={images[index]}
        alt={`${name} — image ${index + 1} of ${count}`}
        style={{ maxWidth: '100%', maxHeight: '100%', objectFit: 'contain', borderRadius: 10 }}
      />
      <button ref={closeRef} type="button" aria-label="Close" onClick={onClose} style={{ ...roundBtn, top: 12, right: 16 }}>
        <i className="fa-solid fa-xmark"></i>
      </button>
      {count > 1 && (
        <>
          <button type="button" aria-label="Previous image" onClick={() => go(-1)} style={{ ...roundBtn, left: 12, top: '50%', transform: 'translateY(-50%)' }}>
            <i className="fa-solid fa-chevron-left"></i>
          </button>
          <button type="button" aria-label="Next image" onClick={() => go(1)} style={{ ...roundBtn, right: 12, top: '50%', transform: 'translateY(-50%)' }}>
            <i className="fa-solid fa-chevron-right"></i>
          </button>
        </>
      )}
    </div>,
    document.body
  );
}
