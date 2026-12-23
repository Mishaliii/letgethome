export interface HighlightSeed {
  iconKey: string;
  title: string;
  text: string;
}

export interface PropertyV2Meta {
  starClass: number | null;
  starClassConfirmed: boolean;
  bedrooms: number;
  bathrooms: number;
  areaSqft: number;
  yearOpened: number;
  totalRooms: number;
  languagesSpoken: string[];
  breakfastPricePaise: number | null;
  wifiFeePaise: number;
  announcements: string;
  policyNotes: string;
  about: string;
  highlights: HighlightSeed[];
  roomSizeSqm: [number, number];
  viewTags: string[];
  hasKitchen: boolean;
  hasBalcony: boolean;
  roomAmenityCodes: string[];
}

export interface LandmarkRef {
  name: string;
  type: 'LANDMARK' | 'TRANSPORT' | 'AIRPORT' | 'HOSPITAL';
  lat: number;
  lng: number;
}

export const CITY_LANDMARKS: Record<string, LandmarkRef[]> = {
  kochi: [
    { name: 'Marine Drive Promenade', type: 'LANDMARK', lat: 9.9786, lng: 76.2747 },
    { name: 'MG Road Metro Station', type: 'TRANSPORT', lat: 9.9722, lng: 76.2832 },
    { name: 'Cochin International Airport', type: 'AIRPORT', lat: 10.1518, lng: 76.393 },
    { name: 'Lisie Hospital Kochi', type: 'HOSPITAL', lat: 9.9889, lng: 76.2896 },
  ],
  trivandrum: [
    { name: 'Kovalam Lighthouse Beach', type: 'LANDMARK', lat: 8.3988, lng: 76.9782 },
    { name: 'Trivandrum Central Railway Station', type: 'TRANSPORT', lat: 8.4875, lng: 76.9525 },
    { name: 'Thiruvananthapuram International Airport', type: 'AIRPORT', lat: 8.4821, lng: 76.9201 },
    { name: 'KIMS Health Hospital', type: 'HOSPITAL', lat: 8.5105, lng: 76.9068 },
  ],
  kollam: [
    { name: 'Ashtamudi Backwater Boat Jetty', type: 'LANDMARK', lat: 8.8942, lng: 76.5825 },
    { name: 'Kollam Junction Railway Station', type: 'TRANSPORT', lat: 8.8855, lng: 76.5949 },
    { name: 'Kollam KSRTC Bus Stand', type: 'TRANSPORT', lat: 8.8936, lng: 76.5831 },
    { name: 'District Hospital Kollam', type: 'HOSPITAL', lat: 8.8902, lng: 76.5867 },
  ],
};

/** Computes rounded Haversine distance in km (approximate placeholder metric, TODO-confirm). */
export function approxDistanceKm(lat1: number, lng1: number, lat2: number, lng2: number): number {
  const rad = Math.PI / 180;
  const dLat = (lat2 - lat1) * rad;
  const dLng = (lng2 - lng1) * rad;
  const a =
    Math.sin(dLat / 2) ** 2 +
    Math.cos(lat1 * rad) * Math.cos(lat2 * rad) * Math.sin(dLng / 2) ** 2;
  const km = 6371 * 2 * Math.atan2(Math.sqrt(a), Math.sqrt(1 - a));
  return Math.round(km * 10) / 10;
}

export const PROPERTY_V2_META: Record<string, PropertyV2Meta> = {
  'LGH-KOC-001': {
    starClass: 3, starClassConfirmed: true, bedrooms: 1, bathrooms: 1, areaSqft: 420,
    yearOpened: 2021, totalRooms: 18, languagesSpoken: ['English', 'Malayalam', 'Hindi'],
    breakfastPricePaise: 25000, wifiFeePaise: 0,
    announcements: 'Metro shuttle directions available at front desk (TODO-confirm).',
    policyNotes: 'Government photo ID mandatory for all guests. Early hourly check-in subject to readiness (TODO-confirm).',
    about: 'Marina Residency Suite offers calm transit-friendly comfort minutes from Ernakulam waterfront walkways and MG Road offices. Designed for both short daytime layovers and multi-day stays, each room includes blackout drapery, ergonomic seating, and freshly sanitized linen between every booking.',
    highlights: [
      { iconKey: 'map-pin', title: 'Waterfront walkability', text: 'Steps from Marine Drive promenade and ferry terminals.' },
      { iconKey: 'wifi', title: 'Work-ready fibre', text: 'Complimentary high-speed Wi-Fi and dedicated desk lighting.' },
      { iconKey: 'clock', title: 'Flexible hourly slots', text: 'Book 3, 6, or 12 hours cleanly between travel schedules.' },
      { iconKey: 'shield', title: 'Verified listing', text: 'Document checks completed by Let Get Home admin.' },
    ],
    roomSizeSqm: [26, 38], viewTags: ['city', 'lake'], hasKitchen: false, hasBalcony: false,
    roomAmenityCodes: ['ac', 'wifi', 'tv', 'workspace', 'hot_water', 'kettle'],
  },
  'LGH-KOC-002': {
    starClass: 4, starClassConfirmed: true, bedrooms: 2, bathrooms: 2, areaSqft: 980,
    yearOpened: 2019, totalRooms: 10, languagesSpoken: ['English', 'Malayalam'],
    breakfastPricePaise: 35000, wifiFeePaise: 0,
    announcements: 'Courtyard pool is cleaned every morning between 6 AM and 7 AM (TODO-confirm).',
    policyNotes: 'Swimwear required in courtyard pool. Quiet hours start at 10:30 PM (TODO-confirm).',
    about: 'Palm Court Villa pairs Fort Kochi heritage proportions with bright indoor-outdoor living spaces around a landscaped plunge pool. Ideal for couples, families, and small creative retreats looking for calm shaded balconies within walking distance of coastal cafes.',
    highlights: [
      { iconKey: 'waves', title: 'Courtyard pool access', text: 'Shaded garden courtyard pool open daily to villa guests.' },
      { iconKey: 'sun', title: 'Private veranda breeze', text: 'Timber-shuttered suites with garden balcony seating.' },
      { iconKey: 'car', title: 'On-site parking', text: 'Complimentary private car bay off Princess Street.' },
      { iconKey: 'shield', title: 'Verified villa', text: 'Inspection documents verified for guest peace of mind.' },
    ],
    roomSizeSqm: [34, 52], viewTags: ['city', 'beach'], hasKitchen: false, hasBalcony: true,
    roomAmenityCodes: ['ac', 'wifi', 'tv', 'balcony', 'hot_water', 'kettle'],
  },
  'LGH-KOC-003': {
    starClass: 5, starClassConfirmed: true, bedrooms: 2, bathrooms: 2, areaSqft: 1150,
    yearOpened: 2020, totalRooms: 24, languagesSpoken: ['English', 'Malayalam', 'Hindi'],
    breakfastPricePaise: 45000, wifiFeePaise: 0,
    announcements: 'Daily-only resort check-in starts at 2:00 PM (TODO-confirm).',
    policyNotes: 'All adult guests require original government ID at check-in (TODO-confirm).',
    about: 'Set amid tranquil harbour lawns on Willingdon Island, Willingdon Harbour Resort features oversized daily suites overlooking passing ships and green palms. Guests enjoy resort leisure amenities, quiet work corners, and spacious balconies away from city congestion.',
    highlights: [
      { iconKey: 'waves', title: 'Resort pool deck', text: 'Full-length outdoor pool framed by tropical lawns.' },
      { iconKey: 'coffee', title: 'Breakfast optional', text: 'Fresh Kerala breakfast buffet available as an add-on.' },
      { iconKey: 'sun', title: 'Harbour balconies', text: 'Private sit-outs facing the Kochi shipping channel.' },
      { iconKey: 'car', title: 'Valet-ready bay', text: 'Gated island parking for self-drive visitors.' },
    ],
    roomSizeSqm: [40, 58], viewTags: ['lake'], hasKitchen: false, hasBalcony: true,
    roomAmenityCodes: ['ac', 'wifi', 'tv', 'workspace', 'balcony', 'hot_water'],
  },
  'LGH-TRV-001': {
    starClass: 3, starClassConfirmed: true, bedrooms: 1, bathrooms: 1, areaSqft: 460,
    yearOpened: 2018, totalRooms: 16, languagesSpoken: ['English', 'Malayalam', 'Tamil'],
    breakfastPricePaise: 22000, wifiFeePaise: 0,
    announcements: 'Beach towel rack available near ground lobby entrance (TODO-confirm).',
    policyNotes: 'Rinse beach sand before entering rooms. Valid photo ID required (TODO-confirm).',
    about: 'Steps from Kovalam Lighthouse Beach, Kovalam Breeze Hotel offers airy rooms designed for both daytime beach layovers and relaxing overnight coastal stays. Guests unwind with cooling air conditioning, balconies, and easy access to cliffside eateries.',
    highlights: [
      { iconKey: 'sun', title: 'Coastal walkability', text: 'Short stroll to Kovalam Lighthouse Beach.' },
      { iconKey: 'wind', title: 'Cool tiled rooms', text: 'Dedicated split AC and cross-ventilated balconies.' },
      { iconKey: 'clock', title: 'Hourly day-use option', text: 'Ideal 3-hour and 6-hour seaside refresh windows.' },
      { iconKey: 'shield', title: 'Verified stay', text: 'Admin-verified coastal hospitality.' },
    ],
    roomSizeSqm: [25, 36], viewTags: ['beach'], hasKitchen: false, hasBalcony: true,
    roomAmenityCodes: ['ac', 'wifi', 'tv', 'balcony', 'hot_water'],
  },
  'LGH-TRV-002': {
    starClass: 3, starClassConfirmed: false, bedrooms: 1, bathrooms: 1, areaSqft: 480,
    yearOpened: 2022, totalRooms: 12, languagesSpoken: ['English', 'Malayalam'],
    breakfastPricePaise: null, wifiFeePaise: 0,
    announcements: 'Hourly day-use slots available between 7 AM and 10 PM (TODO-confirm).',
    policyNotes: 'Keep kitchenette clean before check-out. No unregistered visitors inside rooms (TODO-confirm).',
    about: 'City Centre Studio in Vazhuthacaud gives remote professionals and short-stop travellers self-contained studio apartments with a kitchenette and dedicated fibre connection close to Secretariat and railway links.',
    highlights: [
      { iconKey: 'utensils', title: 'Compact kitchenette', text: 'Induction top, kettle, and essential prepware included.' },
      { iconKey: 'laptop', title: 'Quiet work zone', text: 'Dedicated desk chair built for focused daytime blocks.' },
      { iconKey: 'car', title: 'Central parking', text: 'Covered basement slot in central Trivandrum.' },
      { iconKey: 'wifi', title: 'Zero-fee Wi-Fi', text: 'Reliable high-speed fibre included in tariff.' },
    ],
    roomSizeSqm: [28, 39], viewTags: ['city'], hasKitchen: true, hasBalcony: false,
    roomAmenityCodes: ['ac', 'wifi', 'tv', 'workspace', 'kitchenette', 'kettle'],
  },
  'LGH-TRV-003': {
    starClass: 4, starClassConfirmed: true, bedrooms: 2, bathrooms: 2, areaSqft: 1050,
    yearOpened: 2017, totalRooms: 22, languagesSpoken: ['English', 'Malayalam', 'Hindi'],
    breakfastPricePaise: 39000, wifiFeePaise: 0,
    announcements: 'Sunset cliff viewpoint seating opens daily at 5:30 PM (TODO-confirm).',
    policyNotes: 'Pool deck closes at 9 PM. No glass containers outdoors (TODO-confirm).',
    about: 'Overlooking Samudra Beach from shaded coconut groves, Samudra Cliff Resort delivers calm ocean-breeze suites, an outdoor swimming pool, and family-friendly balconies suited for both day retreats and overnight seaside holidays.',
    highlights: [
      { iconKey: 'waves', title: 'Cliffside pool', text: 'Pool terrace surrounded by coastal palms.' },
      { iconKey: 'sun', title: 'Sea-breeze balconies', text: 'Expansive outdoor sit-outs with ocean horizon views.' },
      { iconKey: 'users', title: 'Family ready', text: 'Multi-bedroom layouts with connecting spaces.' },
      { iconKey: 'shield', title: 'Verified resort', text: 'Admin-checked property compliance and safety.' },
    ],
    roomSizeSqm: [36, 54], viewTags: ['beach'], hasKitchen: false, hasBalcony: true,
    roomAmenityCodes: ['ac', 'wifi', 'tv', 'balcony', 'hot_water', 'kettle'],
  },
  'LGH-KLM-001': {
    starClass: 4, starClassConfirmed: true, bedrooms: 2, bathrooms: 2, areaSqft: 860,
    yearOpened: 2020, totalRooms: 8, languagesSpoken: ['English', 'Malayalam'],
    breakfastPricePaise: 20000, wifiFeePaise: 0,
    announcements: 'Traditional Kerala breakfast available on pre-request (TODO-confirm).',
    policyNotes: 'Maintain peaceful lakefront volume after 10 PM (TODO-confirm).',
    about: 'Directly edging the tranquil waters of Ashtamudi Lake, Backwater Nest welcomes guests into handcrafted timber suites with wide lakeside verandas, home-style dining access, and serene canoe-watching mornings.',
    highlights: [
      { iconKey: 'sun', title: 'Lakefront verandas', text: 'Uninterrupted Ashtamudi water views from upper suites.' },
      { iconKey: 'utensils', title: 'Homely kitchenette', text: 'Tea prep and light dining conveniences on site.' },
      { iconKey: 'users', title: 'Family warm welcome', text: 'Hosts live on-site to assist with local boat trips.' },
      { iconKey: 'shield', title: 'Verified homestay', text: 'Tourism registration verified by admin.' },
    ],
    roomSizeSqm: [30, 46], viewTags: ['lake'], hasKitchen: true, hasBalcony: true,
    roomAmenityCodes: ['ac', 'wifi', 'balcony', 'kitchenette', 'hot_water', 'kettle'],
  },
  'LGH-KLM-002': {
    starClass: 4, starClassConfirmed: false, bedrooms: 3, bathrooms: 2, areaSqft: 1240,
    yearOpened: 2021, totalRooms: 6, languagesSpoken: ['English', 'Malayalam'],
    breakfastPricePaise: null, wifiFeePaise: 0,
    announcements: 'Guided Munroe canal boat pickup timings vary by tide (TODO-confirm).',
    policyNotes: 'Close veranda screens after dusk to keep insects out (TODO-confirm).',
    about: 'Ringed by Munroe Island greenery in Kollam, Lakeside Cottage offers spacious private villa rooms for groups, remote workers, and slow backwater breaks with quiet work desks and generous open-air decks.',
    highlights: [
      { iconKey: 'home', title: 'Three-bedroom space', text: 'Roomy layout suited for families and small groups.' },
      { iconKey: 'laptop', title: 'Quiet work retreat', text: 'Surrounded by greenery with steady fibre Wi-Fi.' },
      { iconKey: 'car', title: 'Dedicated parking', text: 'Complimentary private driveway beside the cottage.' },
      { iconKey: 'sun', title: 'Canal ferry nearby', text: 'Minutes from Munroe Island canoe boarding points.' },
    ],
    roomSizeSqm: [34, 50], viewTags: ['lake', 'mountain'], hasKitchen: false, hasBalcony: true,
    roomAmenityCodes: ['ac', 'wifi', 'tv', 'workspace', 'balcony', 'hot_water'],
  },
  'LGH-KLM-003': {
    starClass: 3, starClassConfirmed: true, bedrooms: 1, bathrooms: 1, areaSqft: 390,
    yearOpened: 2023, totalRooms: 20, languagesSpoken: ['English', 'Malayalam', 'Hindi'],
    breakfastPricePaise: 18000, wifiFeePaise: 0,
    announcements: 'Luggage locker service offered free at check-in desk (TODO-confirm).',
    policyNotes: 'Original photo ID required for every guest checking in (TODO-confirm).',
    about: 'Just off Kollam Junction in Chinnakada, Chinnakada Transit Hotel delivers crisp acoustic-insulated rooms tailored for rail passengers, corporate visitors, and reliable short daytime stays.',
    highlights: [
      { iconKey: 'map-pin', title: 'Rail transit hub', text: 'Minutes from Kollam Junction railway and KSRTC stops.' },
      { iconKey: 'clock', title: 'Express check-in', text: 'Prepared rooms ready for 3, 6, and 12-hour bookings.' },
      { iconKey: 'wifi', title: 'Included Wi-Fi', text: 'Free high-speed internet and work desk in every room.' },
      { iconKey: 'shield', title: 'Verified hotel', text: 'Admin-verified safety and clean transit hospitality.' },
    ],
    roomSizeSqm: [22, 32], viewTags: ['city'], hasKitchen: false, hasBalcony: false,
    roomAmenityCodes: ['ac', 'wifi', 'tv', 'workspace', 'hot_water', 'luggage'],
  },
};
