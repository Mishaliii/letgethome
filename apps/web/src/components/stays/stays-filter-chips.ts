export interface StaysChip {
  key: string;
  label: string;
  clear: () => void;
}

export function buildStaysFilterChips(
  params: {
    q: string;
    propertyType: string;
    verifiedOnly: boolean;
    starClass: string;
    minRating: string;
    minBedrooms: string;
    minPricePaise: string;
    maxPricePaise: string;
    selectedAmenities: string[];
  },
  updateUrl: (patch: Record<string, string | number | boolean | undefined>) => void,
): StaysChip[] {
  const chips: StaysChip[] = [];
  if (params.q) chips.push({ key: 'q', label: `Location: ${params.q}`, clear: () => updateUrl({ q: undefined }) });
  if (params.propertyType) chips.push({ key: 'type', label: params.propertyType, clear: () => updateUrl({ propertyType: undefined }) });
  if (params.verifiedOnly) chips.push({ key: 'ver', label: 'Verified only', clear: () => updateUrl({ verifiedOnly: false }) });
  if (params.starClass) chips.push({ key: 'star', label: `${params.starClass}★`, clear: () => updateUrl({ starClass: undefined }) });
  if (params.minRating) chips.push({ key: 'rat', label: `${params.minRating}+ rating`, clear: () => updateUrl({ minRating: undefined }) });
  if (params.minBedrooms) chips.push({ key: 'bed', label: `${params.minBedrooms}+ bedrooms`, clear: () => updateUrl({ minBedrooms: undefined }) });
  if (params.minPricePaise) {
    chips.push({
      key: 'min',
      label: `Min ₹${Math.round(Number(params.minPricePaise) / 100)}`,
      clear: () => updateUrl({ minPricePaise: undefined }),
    });
  }
  if (params.maxPricePaise) {
    chips.push({
      key: 'max',
      label: `Max ₹${Math.round(Number(params.maxPricePaise) / 100)}`,
      clear: () => updateUrl({ maxPricePaise: undefined }),
    });
  }
  for (const code of params.selectedAmenities) {
    chips.push({
      key: `am-${code}`,
      label: `Amenity: ${code}`,
      clear: () => updateUrl({ amenities: params.selectedAmenities.filter((a) => a !== code).join(',') || undefined }),
    });
  }
  return chips;
}

export function restoreStaysScrollPosition(): void {
  if (typeof window === 'undefined') return;
  try {
    const raw = sessionStorage.getItem('lgh_stays_scroll');
    if (!raw) return;
    const saved = JSON.parse(raw) as { url?: string; y?: number };
    const currentUrl = `${window.location.pathname}${window.location.search}`;
    if (saved.url === currentUrl && typeof saved.y === 'number') {
      sessionStorage.removeItem('lgh_stays_scroll');
      requestAnimationFrame(() => window.scrollTo(0, saved.y!));
    }
  } catch {
    // Ignore storage errors
  }
}
