/**
 * StayFinder domain constants shared across frontend, backend, seeders, and AI tools.
 * Keeping allowlists in a single package prevents validation drift between UI forms and API controllers.
 */

export const APP_NAME = 'StayFinder';
export const CURRENCY = 'PKR' as const;
export const DEFAULT_PAGE_SIZE = 12;
export const MAX_PAGE_SIZE = 50;

export const USER_ROLES = ['user', 'admin'] as const;
export type UserRole = (typeof USER_ROLES)[number];

export const LISTING_TYPES = [
  'apartment',
  'house',
  'villa',
  'guesthouse',
  'cabin',
  'studio',
  'room',
  'farmhouse',
] as const;
export type ListingType = (typeof LISTING_TYPES)[number];

export const LISTING_TYPE_LABELS: Record<ListingType, string> = {
  apartment: 'Apartments',
  house: 'Homes',
  villa: 'Villas',
  guesthouse: 'Guest Houses',
  cabin: 'Mountain Cabins',
  studio: 'Studios',
  room: 'Private Rooms',
  farmhouse: 'Farmhouses',
};

export const LISTING_STATUSES = ['pending', 'approved', 'rejected', 'archived'] as const;
export type ListingStatus = (typeof LISTING_STATUSES)[number];

export const BOOKING_STATUSES = [
  'requested',
  'confirmed',
  'declined',
  'cancelled',
  'completed',
] as const;
export type BookingStatus = (typeof BOOKING_STATUSES)[number];

export const AMENITIES_ALLOWLIST = [
  'wifi',
  'ac',
  'heating',
  'kitchen',
  'parking',
  'workspace',
  'generator_backup',
  'mountain_view',
  'garden',
  'terrace',
  'washer',
  'tv',
  'family_friendly',
  'security_gate',
  'hot_water',
  'bbq',
] as const;
export type Amenity = (typeof AMENITIES_ALLOWLIST)[number];

export const AMENITY_LABELS: Record<Amenity, string> = {
  wifi: 'High-speed Wi-Fi',
  ac: 'Air Conditioning',
  heating: 'Heating',
  kitchen: 'Full Kitchen',
  parking: 'Free Parking',
  workspace: 'Dedicated Workspace',
  generator_backup: 'UPS / Generator Backup',
  mountain_view: 'Mountain View',
  garden: 'Private Garden',
  terrace: 'Rooftop / Terrace',
  washer: 'Washing Machine',
  tv: 'Smart TV',
  family_friendly: 'Family Friendly',
  security_gate: 'Gated Security',
  hot_water: '24/7 Hot Water',
  bbq: 'Outdoor BBQ Area',
};

export const LISTING_SORT_OPTIONS = [
  'newest',
  'price_asc',
  'price_desc',
  'rating_desc',
] as const;
export type ListingSortOption = (typeof LISTING_SORT_OPTIONS)[number];

export const AI_AGENTS = [
  'search_concierge',
  'help_assistant',
  'listing_writer',
  'moderation_assistant',
] as const;
export type AiAgentType = (typeof AI_AGENTS)[number];

export interface CityInfo {
  name: string;
  province: string;
  /** GeoJSON [longitude, latitude] centroid used as a non-fatal geocoding fallback */
  coordinates: [number, number];
}

export const PAKISTAN_CITIES: readonly CityInfo[] = [
  { name: 'Lahore', province: 'Punjab', coordinates: [74.3587, 31.5204] },
  { name: 'Islamabad', province: 'ICT', coordinates: [73.0479, 33.6844] },
  { name: 'Karachi', province: 'Sindh', coordinates: [67.0011, 24.8607] },
  { name: 'Hunza', province: 'Gilgit-Baltistan', coordinates: [74.65, 36.3167] },
  { name: 'Murree', province: 'Punjab', coordinates: [73.3903, 33.907] },
  { name: 'Skardu', province: 'Gilgit-Baltistan', coordinates: [75.6333, 35.2971] },
  { name: 'Swat', province: 'Khyber Pakhtunkhwa', coordinates: [72.3602, 35.2227] },
  { name: 'Multan', province: 'Punjab', coordinates: [71.5249, 30.1575] },
  { name: 'Rawalpindi', province: 'Punjab', coordinates: [73.0169, 33.5651] },
  { name: 'Nathia Gali', province: 'Khyber Pakhtunkhwa', coordinates: [73.3812, 34.0731] },
] as const;

export const PAKISTAN_CITY_NAMES = PAKISTAN_CITIES.map((c) => c.name);

export function findCityCentroid(cityName: string): [number, number] {
  const normalized = cityName.trim().toLowerCase();
  const found = PAKISTAN_CITIES.find((c) => c.name.toLowerCase() === normalized);
  return found ? found.coordinates : [73.0479, 33.6844]; // Default: Islamabad
}
