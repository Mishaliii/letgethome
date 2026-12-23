'use client';

import { Upload } from 'lucide-react';

interface PhotoItem {
  id: string;
  url: string;
  isCover: boolean;
}

interface PropertyPhotoUploaderProps {
  existingPhotos: PhotoItem[];
  pendingFiles: File[];
  onFilesSelected: (files: File[]) => void;
  onSetCover: (photoId: string) => void;
}

export function PropertyPhotoUploader({
  existingPhotos,
  pendingFiles,
  onFilesSelected,
  onSetCover,
}: PropertyPhotoUploaderProps) {
  return (
    <div>
      <label className="flex cursor-pointer items-center gap-2 rounded-lg border border-dashed border-[var(--color-brand-orange)] bg-white p-4 text-sm font-medium text-[var(--color-ink)]">
        <Upload className="h-4 w-4 text-[var(--color-brand-orange)]" aria-hidden="true" />
        <span>Upload property photos (JPEG, PNG, WebP — max 5 MB each)</span>
        <input
          type="file"
          multiple
          accept="image/jpeg,image/png,image/webp"
          aria-label="Property photos"
          onChange={(e) => onFilesSelected(Array.from(e.target.files ?? []))}
          className="sr-only"
        />
      </label>
      {pendingFiles.length > 0 && (
        <p className="mt-1 text-xs font-semibold text-green-700">
          {pendingFiles.length} {pendingFiles.length === 1 ? 'photo' : 'photos'} queued for upload
        </p>
      )}
      {existingPhotos.length > 0 && (
        <div className="mt-3 flex flex-wrap gap-2">
          {existingPhotos.map((ph) => (
            <div key={ph.id} className="relative rounded-lg border border-[var(--color-card-border)] bg-white p-1.5 text-center">
              <img src={ph.url} alt="Property" className="h-16 w-24 rounded object-cover" />
              {ph.isCover ? (
                <span className="mt-1 block text-[10px] font-bold text-[var(--color-brand-orange)]">Cover</span>
              ) : (
                <button type="button" onClick={() => onSetCover(ph.id)} className="mt-1 text-[10px] underline">
                  Set cover
                </button>
              )}
            </div>
          ))}
        </div>
      )}
    </div>
  );
}
