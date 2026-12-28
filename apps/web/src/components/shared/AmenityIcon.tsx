import {
  BatteryCharging,
  Briefcase,
  Car,
  CircleDot,
  Coffee,
  Droplets,
  Globe,
  HeartPulse,
  Laptop,
  ShieldCheck,
  Sparkles,
  Sun,
  Trees,
  Tv,
  Users,
  Utensils,
  Waves,
  Wifi,
  Wind,
  type LucideIcon,
} from 'lucide-react';

interface AmenityIconProps {
  code?: string | null;
  icon?: string | null;
  label?: string | null;
  className?: string;
}

const EXACT_ICON_MAP: Record<string, LucideIcon> = {
  wifi: Wifi,
  wired_lan: Globe,
  globe: Globe,
  ac: Wind,
  wind: Wind,
  parking: Car,
  car: Car,
  tv: Tv,
  kitchen: Utensils,
  kitchenette: Utensils,
  utensils: Utensils,
  breakfast: Coffee,
  kettle: Coffee,
  coffee: Coffee,
  cup: Coffee,
  geyser: Droplets,
  hot_water: Droplets,
  droplets: Droplets,
  power_backup: BatteryCharging,
  generator: BatteryCharging,
  battery: BatteryCharging,
  pool: Waves,
  waves: Waves,
  garden: Trees,
  trees: Trees,
  luggage: Briefcase,
  briefcase: Briefcase,
  laundry: Sparkles,
  sparkles: Sparkles,
  cctv: ShieldCheck,
  shield: ShieldCheck,
  first_aid: HeartPulse,
  heart: HeartPulse,
  family_room: Users,
  users: Users,
  workspace: Laptop,
  laptop: Laptop,
  balcony: Sun,
  sun: Sun,
};

function pickAmenityIcon(code?: string | null, icon?: string | null, label?: string | null): LucideIcon {
  const keys = [code, icon].map((v) => (v ?? '').trim().toLowerCase()).filter(Boolean);
  for (const key of keys) {
    if (EXACT_ICON_MAP[key]) return EXACT_ICON_MAP[key];
  }

  const text = `${code ?? ''} ${icon ?? ''} ${label ?? ''}`.toLowerCase();
  if (/wi-?fi|internet/.test(text)) return Wifi;
  if (/lan|ethernet|wired/.test(text)) return Globe;
  if (/\bac\b|air[\s-]?cond/.test(text)) return Wind;
  if (/park|garage|valet/.test(text)) return Car;
  if (/\btv\b|television/.test(text)) return Tv;
  if (/kitchen/.test(text)) return Utensils;
  if (/breakfast|tea|coffee|kettle/.test(text)) return Coffee;
  if (/geyser|hot\s*water|heater/.test(text)) return Droplets;
  if (/power\s*backup|inverter|generator|ups/.test(text)) return BatteryCharging;
  if (/pool|swim/.test(text)) return Waves;
  if (/garden|lawn/.test(text)) return Trees;
  if (/luggage|baggage/.test(text)) return Briefcase;
  if (/laundry|wash/.test(text)) return Sparkles;
  if (/cctv|security|safe/.test(text)) return ShieldCheck;
  if (/first[\s-]?aid|medical/.test(text)) return HeartPulse;
  if (/family|kid|child/.test(text)) return Users;
  if (/desk|work/.test(text)) return Laptop;
  if (/balcony|terrace/.test(text)) return Sun;
  return CircleDot;
}

/** Semantic decorative icon for amenities with a neutral fallback. */
export function AmenityIcon({ code, icon, label, className = 'h-4 w-4 shrink-0 text-[var(--color-brand-orange)]' }: AmenityIconProps) {
  const Icon = pickAmenityIcon(code, icon, label);
  return <Icon className={className} aria-hidden="true" />;
}
