'use client';

import { ChevronLeft, ChevronRight } from 'lucide-react';
import { useState } from 'react';
import { DemoImage } from '../shared/DemoImage';

interface PhotoGalleryProps {
  photos: Array<{ id: string; url: string; caption?: string | null }>;
  propertyName: string;
}

export function PhotoGallery({ photos, propertyName }: PhotoGalleryProps) {
  const [idx, setIdx] = useState(0);
  const safePhotos = photos.length > 0 ? photos : [{ id: 'placeholder', url: '', caption: propertyName }];
  const current = safePhotos[idx] ?? safePhotos[0];

  return (
    <div>
      <div className="relative h-72 overflow-hidden rounded-2xl bg-gradient-to-br from-[#6E5C49] to-[#4A3D30] sm:h-96">
        <DemoImage
          src={current.url || null}
          alt={current.caption || propertyName}
          className="h-full w-full object-cover"
        />
        {safePhotos.length > 1 && (
          <>
            <button
              type="button"
              onClick={() => setIdx((i) => (i === 0 ? safePhotos.length - 1 : i - 1))}
              className="absolute left-3 top-1/2 flex h-11 w-11 -translate-y-1/2 items-center justify-center rounded-full bg-black/45 text-white hover:bg-black/65"
              aria-label="Previous photo"
            >
              <ChevronLeft className="h-5 w-5" />
            </button>
            <button
              type="button"
              onClick={() => setIdx((i) => (i + 1) % safePhotos.length)}
              className="absolute right-3 top-1/2 flex h-11 w-11 -translate-y-1/2 items-center justify-center rounded-full bg-black/45 text-white hover:bg-black/65"
              aria-label="Next photo"
            >
              <ChevronRight className="h-5 w-5" />
            </button>
          </>
        )}
      </div>

      {safePhotos.length > 1 && (
        <div className="mt-3 flex gap-2 overflow-x-auto pb-1">
          {safePhotos.map((p, i) => (
            <button
              key={p.id}
              type="button"
              onClick={() => setIdx(i)}
              aria-label={`View photo ${i + 1}`}
              className={`relative h-16 w-24 shrink-0 overflow-hidden rounded-lg border-2 bg-gradient-to-br from-[#EFE6D8] to-[#D6C3A8] ${
                i === idx ? 'border-[var(--color-brand-orange)]' : 'border-transparent opacity-75'
              }`}
            >
              <DemoImage src={p.url || null} alt={p.caption || `${propertyName} thumbnail ${i + 1}`} sizes="96px" className="object-cover" />
            </button>
          ))}
        </div>
      )}
    </div>
  );
}
