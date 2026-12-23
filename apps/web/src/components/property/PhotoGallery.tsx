'use client';

import { ChevronLeft, ChevronRight, Images, X } from 'lucide-react';
import { useEffect, useRef, useState } from 'react';
import { DemoImage } from '../shared/DemoImage';

interface PhotoGalleryProps {
  photos: Array<{ id: string; url: string; caption?: string | null }>;
  propertyName: string;
}

export function PhotoGallery({ photos, propertyName }: PhotoGalleryProps) {
  const safePhotos = photos.length > 0 ? photos : [{ id: 'placeholder', url: '', caption: propertyName }];
  const [lightboxOpen, setLightboxOpen] = useState(false);
  const [idx, setIdx] = useState(0);
  const triggerRef = useRef<HTMLButtonElement | null>(null);
  const closeBtnRef = useRef<HTMLButtonElement | null>(null);

  const primary = safePhotos[0];
  const secondary = safePhotos.slice(1, 5);
  const current = safePhotos[idx] ?? primary;

  function openLightbox(startIndex: number) {
    setIdx(startIndex);
    setLightboxOpen(true);
  }

  function closeLightbox() {
    setLightboxOpen(false);
    requestAnimationFrame(() => triggerRef.current?.focus());
  }

  useEffect(() => {
    if (!lightboxOpen) return;
    closeBtnRef.current?.focus();
    function onKeyDown(e: KeyboardEvent) {
      if (e.key === 'Escape') {
        e.preventDefault();
        closeLightbox();
      } else if (e.key === 'ArrowRight' && safePhotos.length > 1) {
        setIdx((i) => (i + 1) % safePhotos.length);
      } else if (e.key === 'ArrowLeft' && safePhotos.length > 1) {
        setIdx((i) => (i === 0 ? safePhotos.length - 1 : i - 1));
      }
    }
    window.addEventListener('keydown', onKeyDown);
    return () => window.removeEventListener('keydown', onKeyDown);
  }, [lightboxOpen, safePhotos.length]);

  return (
    <>
      <div className="relative overflow-hidden rounded-2xl border border-[var(--color-card-border)] bg-[var(--color-cream-page)]">
        <div className="grid grid-cols-1 gap-2 md:grid-cols-4 md:grid-rows-2">
          <button
            type="button"
            onClick={() => openLightbox(0)}
            className="relative h-64 w-full overflow-hidden bg-gradient-to-br from-[#6E5C49] to-[#4A3D30] text-left md:col-span-2 md:row-span-2 md:h-[360px]"
            aria-label={`Open photo 1 of ${safePhotos.length} for ${propertyName}`}
          >
            <DemoImage src={primary.url || null} alt={primary.caption || `${propertyName} main view`} className="object-cover" />
          </button>

          {secondary.map((p, i) => (
            <button
              key={p.id}
              type="button"
              onClick={() => openLightbox(i + 1)}
              aria-label={`Open photo ${i + 2} of ${safePhotos.length} for ${propertyName}`}
              className="relative hidden h-[176px] overflow-hidden bg-gradient-to-br from-[#EFE6D8] to-[#D6C3A8] md:block"
            >
              <DemoImage src={p.url || null} alt={p.caption || `${propertyName} photo ${i + 2}`} sizes="320px" className="object-cover" />
            </button>
          ))}

          {Array.from({ length: Math.max(0, 4 - secondary.length) }).map((_, emptyIdx) => (
            <div key={`slot-${emptyIdx}`} className="hidden h-[176px] bg-gradient-to-br from-[#EFE6D8] to-[#DFD0BA] md:block" aria-hidden="true" />
          ))}
        </div>

        <button
          ref={triggerRef}
          type="button"
          onClick={() => openLightbox(0)}
          className="absolute bottom-3 right-3 inline-flex min-h-[40px] items-center gap-2 rounded-lg border border-[var(--color-card-border)] bg-white/95 px-3.5 text-xs font-bold text-[var(--color-ink)] shadow-sm hover:bg-white"
        >
          <Images className="h-4 w-4 text-[var(--color-brand-orange)]" aria-hidden="true" />
          <span>See all photos ({safePhotos.length})</span>
        </button>
      </div>

      {lightboxOpen && (
        <div
          role="dialog"
          aria-modal="true"
          aria-label={`${propertyName} photo gallery`}
          className="fixed inset-0 z-50 flex flex-col justify-between bg-black/90 p-4 text-white"
        >
          <div className="flex items-center justify-between gap-3">
            <span className="text-sm font-semibold">
              {idx + 1} / {safePhotos.length} — {current.caption || propertyName}
            </span>
            <button
              ref={closeBtnRef}
              type="button"
              onClick={closeLightbox}
              aria-label="Close gallery"
              className="inline-flex h-11 w-11 items-center justify-center rounded-full bg-white/15 text-white hover:bg-white/25"
            >
              <X className="h-5 w-5" />
            </button>
          </div>

          <div className="relative mx-auto my-auto flex h-[62vh] w-full max-w-4xl items-center justify-center overflow-hidden rounded-xl bg-black/40">
            <DemoImage src={current.url || null} alt={current.caption || `${propertyName} photo ${idx + 1}`} className="object-contain" />
            {safePhotos.length > 1 && (
              <>
                <button
                  type="button"
                  onClick={() => setIdx((i) => (i === 0 ? safePhotos.length - 1 : i - 1))}
                  aria-label="Previous photo"
                  className="absolute left-3 top-1/2 flex h-11 w-11 -translate-y-1/2 items-center justify-center rounded-full bg-black/60 text-white hover:bg-black/80"
                >
                  <ChevronLeft className="h-6 w-6" />
                </button>
                <button
                  type="button"
                  onClick={() => setIdx((i) => (i + 1) % safePhotos.length)}
                  aria-label="Next photo"
                  className="absolute right-3 top-1/2 flex h-11 w-11 -translate-y-1/2 items-center justify-center rounded-full bg-black/60 text-white hover:bg-black/80"
                >
                  <ChevronRight className="h-6 w-6" />
                </button>
              </>
            )}
          </div>

          {safePhotos.length > 1 && (
            <div className="mx-auto flex max-w-4xl gap-2 overflow-x-auto pb-1">
              {safePhotos.map((p, i) => (
                <button
                  key={p.id}
                  type="button"
                  onClick={() => setIdx(i)}
                  aria-label={`Select photo ${i + 1}`}
                  className={`relative h-14 w-20 shrink-0 overflow-hidden rounded-lg border-2 ${
                    i === idx ? 'border-[var(--color-brand-orange)]' : 'border-transparent opacity-60'
                  }`}
                >
                  <DemoImage src={p.url || null} alt={p.caption || `${propertyName} thumbnail ${i + 1}`} sizes="80px" className="object-cover" />
                </button>
              ))}
            </div>
          )}
        </div>
      )}
    </>
  );
}
