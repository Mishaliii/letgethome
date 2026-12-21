// TODO-confirm: All items in this file are unconfirmed placeholders pending lead approval.
// See ARCHITECTURE.md / docs/architecture/ui.md for flagged claims.

export const TRUST_STRIP_ITEMS = [
  { id: 'hourly-daily', label: 'Hourly & daily stays' },
  { id: 'verified', label: 'Verified properties' },
  { id: 'instant', label: 'Instant confirmation' },
  { id: 'secure', label: 'Secure payments' },
  { id: 'cancellation', label: 'Clear cancellation rules' },
  { id: 'support', label: 'Help when you need it' }, // TODO-confirm support SLA
] as const;

export const EXPLORE_TABS = [
  { id: 'city', label: 'By city', filterType: 'city' },
  { id: 'amenity', label: 'By amenity', filterType: 'amenity' },
  { id: 'couple-friendly', label: 'Couple friendly', filterType: 'tag' }, // TODO-confirm tagging
  { id: 'business', label: 'Business stays', filterType: 'tag' }, // TODO-confirm tagging
  { id: 'pool', label: 'Pool stays', filterType: 'tag' }, // TODO-confirm tagging
] as const;

export const POPULAR_TABS = [
  { id: 'hourly', label: 'HOURLY STAYS' },
  { id: 'daily', label: 'DAILY STAYS' },
  { id: 'near-beach', label: 'NEAR THE BEACH' }, // TODO-confirm tagging
] as const;

export const CITY_TILES = [
  { name: 'Kochi', slug: 'kochi', gradient: 'from-[#7A6855] to-[#3B3026]', imageUrl: '/demo/city-kochi.webp' },
  { name: 'Trivandrum', slug: 'trivandrum', gradient: 'from-[#7B8B92] to-[#364046]', imageUrl: '/demo/city-trivandrum.webp' },
  { name: 'Kollam', slug: 'kollam', gradient: 'from-[#6C8272] to-[#313D34]', imageUrl: '/demo/city-kollam.webp' },
] as const;

export const HERO_SLIDES = [
  {
    id: 'slide-1',
    title: 'FIND YOUR',
    subtitle: 'Perfect Stay',
    caption: 'Book a room by the hour or by the day across Kerala backwaters.',
    bgClass: 'from-[#6E5C49] to-[#4A3D30]',
    imageUrl: '/demo/hero-1.webp',
  },
  {
    id: 'slide-2',
    title: 'FLEXIBLE HOURS',
    subtitle: 'In Kochi & Beyond',
    caption: 'Choose 3, 6, or 12 hour slots—or stay the night near the harbour.',
    bgClass: 'from-[#56646B] to-[#333D42]',
    imageUrl: '/demo/hero-2.webp',
  },
  {
    id: 'slide-3',
    title: 'COASTS TO HILLS',
    subtitle: 'Handpicked Stays',
    caption: 'Clean rooms for business layovers, coastal breaks, and weekend escapes.',
    bgClass: 'from-[#4E6454] to-[#2C3A30]',
    imageUrl: '/demo/hero-3.webp',
  },
] as const;

export const REWARD_TEASER = {
  // TODO-confirm: Tier names, cashback percentages, and gift card amounts are placeholders
  tiers: ['Silver', 'Gold', 'Platinum'],
  headline: 'Earn wallet credit on completed stays',
  subtext: 'Reward tier thresholds and cashback percentages are configured in admin settings.',
  giftHeadline: 'Send a Let Get Home Gift Card',
  giftSubtext: 'Redeemable directly into the recipient wallet for hourly or daily stays.',
} as const;
