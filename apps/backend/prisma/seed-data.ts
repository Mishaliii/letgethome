export const CITIES_SEED = [
  { name: 'Kochi', slug: 'kochi', areaName: 'Marine Drive', areaSlug: 'marine-drive' },
  { name: 'Trivandrum', slug: 'trivandrum', areaName: 'Kovalam', areaSlug: 'kovalam' },
  { name: 'Kollam', slug: 'kollam', areaName: 'Ashtamudi', areaSlug: 'ashtamudi' },
];

export const AMENITIES_SEED = [
  { code: 'wifi', label: 'High-speed Wi-Fi', icon: 'wifi', category: 'Internet', sortOrder: 1 },
  { code: 'wired_lan', label: 'LAN workspace port', icon: 'globe', category: 'Internet', sortOrder: 2 },
  { code: 'pool', label: 'Swimming pool', icon: 'waves', category: 'Things to do and relax', sortOrder: 10 },
  { code: 'garden', label: 'Garden lounge', icon: 'trees', category: 'Things to do and relax', sortOrder: 11 },
  { code: 'breakfast', label: 'Breakfast option', icon: 'coffee', category: 'Dining', sortOrder: 20 },
  { code: 'kettle', label: 'Tea & coffee kettle', icon: 'cup', category: 'Dining', sortOrder: 21 },
  { code: 'kitchenette', label: 'Kitchenette', icon: 'utensils', category: 'Dining', sortOrder: 22 },
  { code: 'luggage', label: 'Luggage storage', icon: 'briefcase', category: 'Services and conveniences', sortOrder: 30 },
  { code: 'laundry', label: 'Laundry service', icon: 'sparkles', category: 'Services and conveniences', sortOrder: 31 },
  { code: 'cctv', label: 'CCTV common areas', icon: 'shield', category: 'Access and safety', sortOrder: 40 },
  { code: 'first_aid', label: 'First-aid kit', icon: 'heart', category: 'Access and safety', sortOrder: 41 },
  { code: 'family_room', label: 'Family rooms', icon: 'users', category: 'For kids', sortOrder: 50 },
  { code: 'parking', label: 'Free parking', icon: 'car', category: 'Getting around', sortOrder: 60 },
  { code: 'ac', label: 'Air conditioning', icon: 'wind', category: 'In the room', sortOrder: 70 },
  { code: 'tv', label: 'Smart TV', icon: 'tv', category: 'In the room', sortOrder: 71 },
  { code: 'workspace', label: 'Work desk', icon: 'laptop', category: 'In the room', sortOrder: 72 },
  { code: 'hot_water', label: '24h hot water', icon: 'droplets', category: 'In the room', sortOrder: 73 },
  { code: 'balcony', label: 'Private balcony', icon: 'sun', category: 'In the room', sortOrder: 74 },
];

export const PROPERTIES_SEED = [
  {
    ref: 'LGH-KOC-001', ownerIdx: 0, citySlug: 'kochi', areaSlug: 'marine-drive',
    name: 'Marina Residency Suite', type: 'HOTEL' as const, lat: 9.9784, lng: 76.2764,
    address: 'Marine Drive Walkway, Ernakulam, Kochi', verified: true,
    checkinTime: '12:00', checkoutTime: '11:00',
    houseRules: 'Valid government ID required at check-in. Quiet hours after 10:30 PM. No smoking inside rooms.',
    description: 'Set steps from the Marine Drive promenade, Marina Residency Suite pairs crisp contemporary rooms with effortless transit access across Ernakulam. Business travellers and day-use guests enjoy fast Wi-Fi, ergonomic workspaces, and blackout curtains for daytime rest. Dining, ferries, and MG Road metro are all within a ten-minute radius.',
    amenities: ['wifi', 'wired_lan', 'ac', 'parking', 'tv', 'workspace', 'hot_water', 'cctv', 'breakfast', 'luggage'],
    hourly3hPaise: 59900, dailyPaise: 199900, photoUrl: '/demo/stay-lgh-koc-001-1.webp', mode: 'BOTH' as const,
  },
  {
    ref: 'LGH-KOC-002', ownerIdx: 1, citySlug: 'kochi', areaSlug: 'marine-drive',
    name: 'Palm Court Villa', type: 'VILLA' as const, lat: 9.9658, lng: 76.2421,
    address: 'Princess Street, Fort Kochi, Kochi', verified: true,
    checkinTime: '13:00', checkoutTime: '11:00',
    houseRules: 'Valid photo ID required for all adult guests. Pool access is open 7 AM to 9 PM. No outside events.',
    description: 'Tucked along heritage-lined Princess Street in Fort Kochi, Palm Court Villa blends shaded verandas with spacious air-conditioned suites. Guests can stroll to Fort Kochi beach, art cafes, and spice markets or unwind beside the courtyard pool. Both compact hourly rest rooms and multi-guest suites are tailored for relaxed coastal stays.',
    amenities: ['wifi', 'ac', 'parking', 'tv', 'hot_water', 'cctv', 'balcony', 'pool', 'garden', 'family_room', 'breakfast'],
    hourly3hPaise: 99900, dailyPaise: 349900, photoUrl: '/demo/stay-lgh-koc-002-1.webp', mode: 'BOTH' as const,
  },
  {
    ref: 'LGH-KOC-003', ownerIdx: 0, citySlug: 'kochi', areaSlug: 'marine-drive',
    name: 'Willingdon Harbour Resort', type: 'RESORT' as const, lat: 9.9542, lng: 76.2651,
    address: 'Harbour Road, Willingdon Island, Kochi', verified: true,
    checkinTime: '14:00', checkoutTime: '12:00',
    houseRules: 'Government ID verification at reception. Swimwear required in the pool area. Pets are not permitted.',
    description: 'Overlooking Kochi harbour from leafy Willingdon Island, this waterfront resort offers calm garden rooms far from city traffic. Guests enjoy landscaped walkways, a resort pool, and breezy private balconies facing passing ferries. Designed for unhurried overnight escapes and full-day harbour retreats.',
    amenities: ['wifi', 'ac', 'parking', 'tv', 'workspace', 'hot_water', 'cctv', 'balcony', 'pool', 'breakfast', 'laundry'],
    hourly3hPaise: null, dailyPaise: 429900, photoUrl: '/demo/stay-lgh-koc-003-1.webp', mode: 'DAILY' as const,
  },
  {
    ref: 'LGH-TRV-001', ownerIdx: 0, citySlug: 'trivandrum', areaSlug: 'kovalam',
    name: 'Kovalam Breeze Hotel', type: 'HOTEL' as const, lat: 8.4004, lng: 76.9787,
    address: 'Lighthouse Road, Kovalam, Trivandrum', verified: true,
    checkinTime: '12:00', checkoutTime: '11:00',
    houseRules: 'Valid ID mandatory at check-in. Rinse beach sand before entering rooms. Quiet hours start 11 PM.',
    description: 'Located a short walk from Kovalam Lighthouse Beach, Kovalam Breeze Hotel offers bright coastal rooms built for short seaside layovers and overnight stays. Cool tiled floors, high-speed Wi-Fi, and private balconies let guests refresh after beach walks. Nearby cafes and coastal trails stay accessible throughout the day.',
    amenities: ['wifi', 'ac', 'parking', 'tv', 'hot_water', 'cctv', 'balcony', 'kettle', 'luggage'],
    hourly3hPaise: 49900, dailyPaise: 179900, photoUrl: '/demo/stay-lgh-trv-001-1.webp', mode: 'BOTH' as const,
  },
  {
    ref: 'LGH-TRV-002', ownerIdx: 1, citySlug: 'trivandrum', areaSlug: 'kovalam',
    name: 'City Centre Studio', type: 'APARTMENT' as const, lat: 8.5046, lng: 76.9571,
    address: 'Vazhuthacaud Main Road, Trivandrum', verified: false,
    checkinTime: '12:00', checkoutTime: '11:00',
    houseRules: 'Self-registered ID check at lobby desk. Kitchenette must be left tidy on departure. No parties.',
    description: 'Set in central Vazhuthacaud, City Centre Studio provides tidy serviced apartments suited for quick daytime work blocks and transit rests. Each unit includes a compact kitchenette, dedicated desk, and reliable fibre internet. Trivandrum Central station and government offices are reachable within fifteen minutes.',
    amenities: ['wifi', 'wired_lan', 'ac', 'parking', 'tv', 'workspace', 'hot_water', 'kitchenette', 'kettle'],
    hourly3hPaise: 64900, dailyPaise: null, photoUrl: '/demo/stay-lgh-trv-002-1.webp', mode: 'HOURLY' as const,
  },
  {
    ref: 'LGH-TRV-003', ownerIdx: 1, citySlug: 'trivandrum', areaSlug: 'kovalam',
    name: 'Samudra Cliff Resort', type: 'RESORT' as const, lat: 8.4148, lng: 76.9702,
    address: 'Samudra Beach Cliff, Kovalam, Trivandrum', verified: true,
    checkinTime: '13:00', checkoutTime: '11:00',
    houseRules: 'Photo ID required at check-in. No glass containers near pool deck. Smoking only in outdoor garden zones.',
    description: 'Perched above Samudra Beach in Kovalam, Samudra Cliff Resort pairs sea-breeze balconies with shaded coconut-grove lawns. Travellers book hourly day-rest rooms between coastal drives or settle into suites for multi-night stays. The resort pool and ocean viewpoints sit steps from every room block.',
    amenities: ['wifi', 'ac', 'parking', 'tv', 'hot_water', 'cctv', 'balcony', 'pool', 'garden', 'family_room'],
    hourly3hPaise: 89900, dailyPaise: 329900, photoUrl: '/demo/stay-lgh-trv-003-1.webp', mode: 'BOTH' as const,
  },
  {
    ref: 'LGH-KLM-001', ownerIdx: 0, citySlug: 'kollam', areaSlug: 'ashtamudi',
    name: 'Backwater Nest', type: 'HOMESTAY' as const, lat: 8.9285, lng: 76.5786,
    address: 'Ashtamudi Lakefront, Kollam', verified: true,
    checkinTime: '12:00', checkoutTime: '11:00',
    houseRules: 'ID required for all guests on arrival. Respect lakeside calm after 10 PM. Footwear off inside living areas.',
    description: 'Resting directly along the calm shores of Ashtamudi Lake, Backwater Nest welcomes guests into a warm family-run Kerala homestay. Airy timbered rooms open onto lakeside balconies where canoes drift past at dusk. Visitors choose between quiet three-hour refresh slots or relaxed overnight waterfront stays.',
    amenities: ['wifi', 'ac', 'parking', 'hot_water', 'cctv', 'balcony', 'kitchenette', 'family_room', 'garden'],
    hourly3hPaise: 74900, dailyPaise: 279900, photoUrl: '/demo/stay-lgh-klm-001-1.webp', mode: 'BOTH' as const,
  },
  {
    ref: 'LGH-KLM-002', ownerIdx: 1, citySlug: 'kollam', areaSlug: 'ashtamudi',
    name: 'Lakeside Cottage', type: 'VILLA' as const, lat: 8.8932, lng: 76.6141,
    address: 'Munroe Island Ferry Road, Kollam', verified: false,
    checkinTime: '13:00', checkoutTime: '11:00',
    houseRules: 'Government ID required at check-in. No loud speakers outdoors. Keep veranda doors closed after sunset.',
    description: 'Located near the Munroe Island canal ferries in Kollam, Lakeside Cottage offers private standalone villa rooms ringed by mangroves. Guests enjoy generous seating decks, quiet workspaces, and cool bedrooms ideal for digital breaks. Daily and hourly bookings include dedicated on-site vehicle parking.',
    amenities: ['wifi', 'ac', 'parking', 'tv', 'workspace', 'hot_water', 'balcony', 'garden', 'family_room'],
    hourly3hPaise: 84900, dailyPaise: 309900, photoUrl: '/demo/stay-lgh-klm-002-1.webp', mode: 'BOTH' as const,
  },
  {
    ref: 'LGH-KLM-003', ownerIdx: 0, citySlug: 'kollam', areaSlug: 'ashtamudi',
    name: 'Chinnakada Transit Hotel', type: 'HOTEL' as const, lat: 8.8879, lng: 76.5912,
    address: 'Main Road, Chinnakada, Kollam', verified: true,
    checkinTime: '12:00', checkoutTime: '11:00',
    houseRules: 'Valid ID required at reception. Early hourly extensions subject to room availability. No pets.',
    description: 'Minutes from Kollam Junction railway station, Chinnakada Transit Hotel gives rail and road travellers dependable short-stay comfort. Clean acoustic-insulated rooms feature fast Wi-Fi, smart TVs, and crisp linen refreshed between every slot. Perfect for morning freshen-ups, business stops, or overnight connections.',
    amenities: ['wifi', 'ac', 'parking', 'tv', 'workspace', 'hot_water', 'cctv', 'luggage', 'first_aid'],
    hourly3hPaise: 44900, dailyPaise: 159900, photoUrl: '/demo/stay-lgh-klm-003-1.webp', mode: 'BOTH' as const,
  },
];

export const COLLECTIONS_SEED = [
  { slug: 'trending', title: 'Trending', subtitle: 'Popular short stays across Kerala' },
  { slug: 'pool-stays', title: 'Pool stays', subtitle: 'Villas and stays with pool access' },
  { slug: 'couple-friendly', title: 'Couple friendly', subtitle: 'Private stays with verified check-in' },
  { slug: 'business-stays', title: 'Business stays', subtitle: 'Quiet rooms near city centres' },
  { slug: 'near-the-beach', title: 'Near the beach', subtitle: 'Coastal stays and cliffside retreats' },
];

export const FAQS_SEED = [
  { slug: 'hourly-slots', category: 'Bookings', question: 'What hourly slots can I book?', answer: 'Default hourly slots are 3, 6, and 12 hours depending on the room.' },
  { slug: 'daily-times', category: 'Bookings', question: 'What are daily check-in and check-out times?', answer: 'Daily check-in and check-out times are shown on every listing before payment.' },
  { slug: 'hold-window', category: 'Payments', question: 'How long is an unpaid booking held?', answer: 'Unpaid bookings are held briefly for checkout before expiring automatically.' },
  { slug: 'verified-badge', category: 'Trust', question: 'What does the Verified badge mean?', answer: 'It means an admin has checked the property verification documents.' },
  { slug: 'cancellation-hourly', category: 'Cancellations', question: 'Can I cancel an hourly booking?', answer: 'Cancellation windows are displayed on the property page before you confirm.' },
  { slug: 'cancellation-daily', category: 'Cancellations', question: 'Can I cancel a daily booking?', answer: 'Daily cancellation eligibility depends on the policy window before check-in.' },
  { slug: 'wallet-rules', category: 'Wallet', question: 'How does the Let Get Home wallet work?', answer: 'Your wallet holds cashback, eligible refunds, and redeemed gift cards for future bookings.' },
  { slug: 'gift-cards', category: 'Gift Cards', question: 'How do I redeem a gift card?', answer: 'Enter your gift card code in your account to credit your Let Get Home wallet.' },
  { slug: 'guest-id', category: 'Check-in', question: 'Do I need ID for check-in?', answer: 'Valid government ID details may be recorded after booking or at check-in.' },
  { slug: 'owner-listing', category: 'Owners', question: 'How do property owners list a stay?', answer: 'Use List your property to sign up, upload documents, and await admin approval.' },
];

export const SETTINGS_SEED = [
  { key: 'gst_rate_bps', value: 1200 },
  { key: 'hold_window_minutes', value: 10 },
  { key: 'cleaning_buffer_minutes', value: 60 },
  { key: 'commission_bps', value: 1500 },
  { key: 'daily_checkin_time', value: '12:00' },
  { key: 'daily_checkout_time', value: '11:00' },
  {
    key: 'reward_tiers',
    value: [
      { name: 'Silver', minBookings: 0, cashbackBps: 200 },
      { name: 'Gold', minBookings: 3, cashbackBps: 400 },
      { name: 'Platinum', minBookings: 8, cashbackBps: 600 },
    ],
  },
  { key: 'gift_card_amounts', value: [100000, 250000, 500000] },
  { key: 'gift_card_expiry_days', value: 365 },
  {
    key: 'sample_coupons_note',
    value: { status: 'TODO-confirm', note: 'SAMPLE3HR, SAMPLEDAILY, SAMPLEWEEKEND are demo placeholder coupons' },
  },
  {
    key: 'listing_v2_defaults_note',
    value: { status: 'TODO-confirm', note: 'Star class, specs, nearby distances, breakfast/wifi fees, and 5-point scale are demo placeholders' },
  },
];

export const SAMPLE_COUPONS_SEED = [
  {
    code: 'SAMPLE3HR', discountType: 'PERCENT' as const, value: 15, maxDiscountPaise: 25000,
    minBookingPaise: 40000, applicableType: 'HOURLY' as const, maxUses: 500, perUserLimit: 2,
  },
  {
    code: 'SAMPLEDAILY', discountType: 'FLAT_PAISE' as const, value: 30000, maxDiscountPaise: 30000,
    minBookingPaise: 150000, applicableType: 'DAILY' as const, maxUses: 500, perUserLimit: 2,
  },
  {
    code: 'SAMPLEWEEKEND', discountType: 'PERCENT' as const, value: 10, maxDiscountPaise: 50000,
    minBookingPaise: 50000, applicableType: null, maxUses: 500, perUserLimit: 2,
  },
];
