export const CITIES_SEED = [
  { name: 'Kochi', slug: 'kochi', areaName: 'Marine Drive', areaSlug: 'marine-drive' },
  { name: 'Trivandrum', slug: 'trivandrum', areaName: 'Kovalam', areaSlug: 'kovalam' },
  { name: 'Kollam', slug: 'kollam', areaName: 'Ashtamudi', areaSlug: 'ashtamudi' },
];

export const PROPERTIES_SEED = [
  {
    ref: 'LGH-KOC-001', ownerIdx: 0, citySlug: 'kochi', areaSlug: 'marine-drive',
    name: 'Marina Residency Suite', type: 'HOTEL' as const, lat: 9.9784, lng: 76.2764,
    address: 'Marine Drive Walkway, Ernakulam, Kochi', verified: true, roomCount: 3,
    hourly3hPaise: 59900, dailyPaise: 199900,
    photoUrl: '/demo/stay-1.jpg',
  },
  {
    ref: 'LGH-KOC-002', ownerIdx: 1, citySlug: 'kochi', areaSlug: 'marine-drive',
    name: 'Palm Court Villa', type: 'VILLA' as const, lat: 9.9658, lng: 76.2421,
    address: 'Princess Street, Fort Kochi, Kochi', verified: true, roomCount: 2,
    hourly3hPaise: 99900, dailyPaise: 349900,
    photoUrl: '/demo/stay-2.jpg',
  },
  {
    ref: 'LGH-TRV-001', ownerIdx: 0, citySlug: 'trivandrum', areaSlug: 'kovalam',
    name: 'Kovalam Breeze Room', type: 'HOTEL' as const, lat: 8.4004, lng: 76.9787,
    address: 'Lighthouse Road, Kovalam, Trivandrum', verified: true, roomCount: 3,
    hourly3hPaise: 49900, dailyPaise: 179900,
    photoUrl: '/demo/stay-3.jpg',
  },
  {
    ref: 'LGH-TRV-002', ownerIdx: 1, citySlug: 'trivandrum', areaSlug: 'kovalam',
    name: 'City Centre Studio', type: 'APARTMENT' as const, lat: 8.5046, lng: 76.9571,
    address: 'Vazhuthacaud Main Road, Trivandrum', verified: false, roomCount: 2,
    hourly3hPaise: 64900, dailyPaise: 219900,
    photoUrl: '/demo/stay-4.jpg',
  },
  {
    ref: 'LGH-KLM-001', ownerIdx: 0, citySlug: 'kollam', areaSlug: 'ashtamudi',
    name: 'Backwater Nest', type: 'HOMESTAY' as const, lat: 8.9285, lng: 76.5786,
    address: 'Ashtamudi Lakefront, Kollam', verified: true, roomCount: 2,
    hourly3hPaise: 74900, dailyPaise: 279900,
    photoUrl: '/demo/stay-5.jpg',
  },
  {
    ref: 'LGH-KLM-002', ownerIdx: 1, citySlug: 'kollam', areaSlug: 'ashtamudi',
    name: 'Lakeside Cottage', type: 'VILLA' as const, lat: 8.8932, lng: 76.6141,
    address: 'Munroe Island Ferry Road, Kollam', verified: false, roomCount: 2,
    hourly3hPaise: 84900, dailyPaise: 309900,
    photoUrl: '/demo/stay-6.jpg',
  },
];

export const COLLECTIONS_SEED = [
  { slug: 'trending', title: 'Trending', subtitle: 'Popular short stays across Kerala' },
  { slug: 'pool-stays', title: 'Pool stays', subtitle: 'Villas and stays with pool access' },
  { slug: 'couple-friendly', title: 'Couple friendly', subtitle: 'Private stays with verified check-in' },
  { slug: 'business-stays', title: 'Business stays', subtitle: 'Quiet rooms near city centres' },
  { slug: 'backwater-retreats', title: 'Backwater retreats', subtitle: 'Calm waterfront rooms and cottages' },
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
];

export const SAMPLE_COUPONS_SEED = [
  {
    code: 'SAMPLE3HR',
    discountType: 'PERCENT' as const,
    value: 15,
    maxDiscountPaise: 25000,
    minBookingPaise: 40000,
    applicableType: 'HOURLY' as const,
    maxUses: 500,
    perUserLimit: 2,
  },
  {
    code: 'SAMPLEDAILY',
    discountType: 'FLAT_PAISE' as const,
    value: 30000,
    maxDiscountPaise: 30000,
    minBookingPaise: 150000,
    applicableType: 'DAILY' as const,
    maxUses: 500,
    perUserLimit: 2,
  },
  {
    code: 'SAMPLEWEEKEND',
    discountType: 'PERCENT' as const,
    value: 10,
    maxDiscountPaise: 50000,
    minBookingPaise: 50000,
    applicableType: null,
    maxUses: 500,
    perUserLimit: 2,
  },
];
