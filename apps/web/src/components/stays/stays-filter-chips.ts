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

export interface FilterChangePatch {
  propertyType?: string;
  verifiedOnly?: boolean;
  starClass?: string;
  minRating?: string;
  minBedrooms?: string;
  minPriceRupees?: string;
  maxPriceRupees?: string;
  amenities?: string[];
}

export function toSearchUrlPatch(patch: FilterChangePatch): Record<string, string | number | boolean | undefined> {
  return {
    ...(patch.propertyType !== undefined ? { propertyType: patch.propertyType || undefined } : {}),
    ...(patch.verifiedOnly !== undefined ? { verifiedOnly: patch.verifiedOnly } : {}),
    ...(patch.starClass !== undefined ? { starClass: patch.starClass || undefined } : {}),
    ...(patch.minRating !== undefined ? { minRating: patch.minRating || undefined } : {}),
    ...(patch.minBedrooms !== undefined ? { minBedrooms: patch.minBedrooms || undefined } : {}),
    ...(patch.minPriceRupees !== undefined
      ? { minPricePaise: patch.minPriceRupees ? Number(patch.minPriceRupees) * 100 : undefined }
      : {}),
    ...(patch.maxPriceRupees !== undefined
      ? { maxPricePaise: patch.maxPriceRupees ? Number(patch.maxPriceRupees) * 100 : undefined }
      : {}),
    ...(patch.amenities !== undefined ? { amenities: patch.amenities.join(',') || undefined } : {}),
  };
}

export interface ParsedStaysParams {
  q: string;
  type: 'HOURLY' | 'DAILY';
  date: string;
  startTime: string;
  hours: number;
  checkIn: string;
  checkOut: string;
  guests: number;
  propertyType: string;
  verifiedOnly: boolean;
  starClass: string;
  minRating: string;
  minBedrooms: string;
  minPricePaise: string;
  maxPricePaise: string;
  amenitiesStr: string;
  selectedAmenities: string[];
  sort: string;
  page: number;
  lat: number | undefined;
  lng: number | undefined;
}

export function parseStaysSearchParams(sp: Pick<URLSearchParams, 'get'>): ParsedStaysParams {
  const amenitiesStr = sp.get('amenities') ?? '';
  return {
    q: sp.get('q') ?? sp.get('city') ?? '',
    type: sp.get('type') === 'DAILY' ? 'DAILY' : 'HOURLY',
    date: sp.get('date') ?? '',
    startTime: sp.get('startTime') ?? '14:00',
    hours: Number(sp.get('hours') ?? 3) || 3,
    checkIn: sp.get('checkIn') ?? '',
    checkOut: sp.get('checkOut') ?? '',
    guests: Number(sp.get('guests') ?? 2) || 2,
    propertyType: sp.get('propertyType') ?? '',
    verifiedOnly: sp.get('verifiedOnly') === 'true',
    starClass: sp.get('starClass') ?? '',
    minRating: sp.get('minRating') ?? '',
    minBedrooms: sp.get('minBedrooms') ?? '',
    minPricePaise: sp.get('minPricePaise') ?? '',
    maxPricePaise: sp.get('maxPricePaise') ?? '',
    amenitiesStr,
    selectedAmenities: amenitiesStr ? amenitiesStr.split(',').filter(Boolean) : [],
    sort: sp.get('sort') ?? (sp.get('lat') ? 'nearest' : 'featured'),
    page: Math.max(1, Number(sp.get('page') ?? 1) || 1),
    lat: sp.get('lat') ? Number(sp.get('lat')) : undefined,
    lng: sp.get('lng') ? Number(sp.get('lng')) : undefined,
  };
}

export function restoreStaysScrollPosition(): void {
  if (typeof window === 'undefined') return;
  try {
    const allowRestore = sessionStorage.getItem('lgh_allow_stays_restore') === '1';
    const raw = sessionStorage.getItem('lgh_stays_scroll');
    if (!allowRestore) {
      if (raw) sessionStorage.removeItem('lgh_stays_scroll');
      return;
    }
    sessionStorage.removeItem('lgh_allow_stays_restore');
    if (!raw) return;
    const saved = JSON.parse(raw) as { url?: string; y?: number };
    const currentUrl = `${window.location.pathname}${window.location.search}`;
    if (saved.url === currentUrl && typeof saved.y === 'number') {
      sessionStorage.removeItem('lgh_stays_scroll');
      requestAnimationFrame(() => window.scrollTo({ top: saved.y!, left: 0, behavior: 'auto' }));
    }
  } catch {
    // Ignore storage errors
  }
}
