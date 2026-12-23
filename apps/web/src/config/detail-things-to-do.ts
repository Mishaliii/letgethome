// Curated local discovery & journey add-ons for /stays/[id] (TODO-confirm with Kerala operations lead)

export interface CuratedThingItem {
  id: string;
  title: string;
  category: string;
  duration: string;
  summary: string;
  cityFocus: 'kochi' | 'trivandrum' | 'kollam' | 'all';
}

export const CURATED_THINGS_TO_DO: CuratedThingItem[] = [
  {
    id: 'backwater-cruise',
    title: 'Ashtamudi & Vembanad Backwater Cruise',
    category: 'Backwaters',
    duration: 'Half day',
    summary: 'Relax on a traditional shikara or sunset boat through palm-fringed canals and quiet lagoons.',
    cityFocus: 'kollam',
  },
  {
    id: 'fort-kochi-walk',
    title: 'Fort Kochi Heritage & Chinese Fishing Nets Walk',
    category: 'Heritage',
    duration: '2–3 hours',
    summary: 'Stroll cobblestone lanes past colonial spice warehouses, street murals, and waterfront nets.',
    cityFocus: 'kochi',
  },
  {
    id: 'tea-hills-trip',
    title: 'Munnar & Ponmudi Tea Hills Day Trip',
    category: 'Hill country',
    duration: 'Full day',
    summary: 'Escape to misty tea estates, cardamom viewpoints, and roadside chai stalls in the Western Ghats.',
    cityFocus: 'all',
  },
  {
    id: 'kovalam-sunset-walk',
    title: 'Lighthouse Beach & Cliffside Sunset Promenade',
    category: 'Coastline',
    duration: '2 hours',
    summary: 'Catch golden-hour Arabian Sea views, red-and-white lighthouse steps, and fresh coastal cafes.',
    cityFocus: 'trivandrum',
  },
  {
    id: 'kathakali-spice-evening',
    title: 'Spice Market Trail & Classical Kathakali Show',
    category: 'Culture',
    duration: 'Evening',
    summary: 'Explore aromatic pepper and cardamom markets before an evening classical dance performance.',
    cityFocus: 'all',
  },
];

export const JOURNEY_OPTIONS = [
  {
    id: 'airport-transfer',
    title: 'Airport transfer',
    subtitle: 'Pre-arranged pickup or drop-off with verified local drivers.',
    topicPrefix: 'Airport transfer request',
  },
  {
    id: 'rent-a-car',
    title: 'Rent a car',
    subtitle: 'Flexible self-drive or chauffeur-driven day rentals across Kerala.',
    topicPrefix: 'Car rental enquiry',
  },
] as const;

export function getCuratedThingsForCity(citySlug: string): CuratedThingItem[] {
  const norm = citySlug.toLowerCase();
  const prioritized = [
    ...CURATED_THINGS_TO_DO.filter((t) => t.cityFocus === norm),
    ...CURATED_THINGS_TO_DO.filter((t) => t.cityFocus !== norm),
  ];
  return prioritized.slice(0, 5);
}
