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

  const count = safePhotos.length;
  const current = safePhotos[idx] ?? safePhotos[0];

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
      } else if (e.key === 'ArrowRight' && count > 1) {
        setIdx((i) => (i + 1) % count);
      } else if (e.key === 'ArrowLeft' && count > 1) {
        setIdx((i) => (i === 0 ? count - 1 : i - 1));
      }
    }
    window.addEventListener('keydown', onKeyDown);
    return () => window.removeEventListener('keydown', onKeyDown);
  }, [lightboxOpen, count]);

  const gridClass =
    count === 1
      ? 'grid-cols-1'
      : count === 2
        ? 'grid-cols-1 md:grid-cols-2'
        : count === 3
          ? 'grid-cols-1 md:grid-cols-3 md:grid-rows-2'
          : 'grid-cols-1 md:grid-cols-4 md:grid-rows-2';

  const primaryClass =
    count === 1
      ? 'h-64 md:h-[380px]'
      : count === 2
        ? 'h-64 md:h-[340px]'
        : 'h-64 md:col-span-2 md:row-span-2 md:h-[360px]';

  const visibleSecondary = count === 1 ? [] : count === 2 ? safePhotos.slice(1, 2) : count === 3 ? safePhotos.slice(1, 3) : safePhotos.slice(1, 5);

  return (
    <>
      <div
        data-testid="photo-gallery"
        data-photo-count={count}
        className="relative overflow-hidden rounded-2xl border border-[var(--color-card-border)] bg-[var(--color-cream-page)]"
      >
        <div className={`grid gap-2 ${gridClass}`}>
          <button
            type="button"
            onClick={() => openLightbox(0)}
            className={`relative w-full overflow-hidden bg-gradient-to-br from-[#6E5C49] to-[#4A3D30] text-left ${primaryClass}`}
            aria-label={`Open photo 1 of ${count} for ${propertyName}`}
          >
            <DemoImage
              src={safePhotos[0].url || null}
              alt={safePhotos[0].caption || `${propertyName} main view`}
              className="object-cover"
            />
          </button>

          {visibleSecondary.map((p, i) => {
            const tileClass =
              count === 2
                ? 'hidden md:block md:h-[340px]'
                : count === 4 && i === 0
                  ? 'hidden md:col-span-2 md:block md:h-[176px]'
                  : 'hidden md:block md:h-[176px]';

            return (
              <button
                key={p.id}
                type="button"
                onClick={() => openLightbox(i + 1)}
                aria-label={`Open photo ${i + 2} of ${count} for ${propertyName}`}
                className={`relative overflow-hidden bg-gradient-to-br from-[#EFE6D8] to-[#D6C3A8] ${tileClass}`}
              >
                <DemoImage
                  src={p.url || null}
                  alt={p.caption || `${propertyName} photo ${i + 2}`}
                  sizes="400px"
                  className="object-cover"
                />
              </button>
            );
          })}
        </div>

        <button
          ref={triggerRef}
          type="button"
          onClick={() => openLightbox(0)}
          className="absolute bottom-3 right-3 inline-flex min-h-[40px] items-center gap-2 rounded-lg border border-[var(--color-card-border)] bg-white/95 px-3.5 text-xs font-bold text-[var(--color-ink)] shadow-sm hover:bg-white"
        >
          <Images className="h-4 w-4 text-[var(--color-brand-orange)]" aria-hidden="true" />
          <span>See all photos ({count})</span>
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
              {idx + 1} / {count} — {current.caption || propertyName}
            </span>
            <button
              ref={closeBtnRef}
              type="button"
              onClick={closeLightbox}
              aria-label="Close photo gallery"
              className="inline-flex min-h-[40px] min-w-[40px] items-center justify-center rounded-lg bg-white/15 hover:bg-white/25"
            >
              <X className="h-5 w-5" aria-hidden="true" />
            </button>
          </div>

          <div className="relative mx-auto my-4 h-[68vh] w-full max-w-5xl overflow-hidden rounded-xl bg-black/40">
            <DemoImage
              src={current.url || null}
              alt={current.caption || `${propertyName} photo ${idx + 1}`}
              sizes="100vw"
              className="object-contain"
            />
            {count > 1 && (
              <>
                <button
                  type="button"
                  onClick={() => setIdx((i) => (i === 0 ? count - 1 : i - 1))}
                  aria-label="Previous photo"
                  className="absolute left-3 top-1/2 flex h-11 w-11 -translate-y-1/2 items-center justify-center rounded-full bg-black/60 text-white hover:bg-black/80"
                >
                  <ChevronLeft className="h-6 w-6" aria-hidden="true" />
                </button>
                <button
                  type="button"
                  onClick={() => setIdx((i) => (i + 1) % count)}
                  aria-label="Next photo"
                  className="absolute right-3 top-1/2 flex h-11 w-11 -translate-y-1/2 items-center justify-center rounded-full bg-black/60 text-white hover:bg-black/80"
                >
                  <ChevronRight className="h-6 w-6" aria-hidden="true" />
                </button>
              </>
            )}
          </div>

          <div className="flex justify-center gap-2 overflow-x-auto pb-1">
            {safePhotos.map((p, i) => (
              <button
                key={p.id}
                type="button"
                onClick={() => setIdx(i)}
                aria-label={`View thumbnail ${i + 1}`}
                className={`relative h-12 w-16 shrink-0 overflow-hidden rounded-md border-2 ${
                  i === idx ? 'border-[var(--color-brand-orange)]' : 'border-transparent opacity-70'
                }`}
              >
                <DemoImage src={p.url || null} alt="" sizes="80px" className="object-cover" />
              </button>
            ))}
          </div>
        </div>
      )}
    </>
  );
}
