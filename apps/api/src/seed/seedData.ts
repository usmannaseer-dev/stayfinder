/**
 * Exactly 50 original, clearly marked StayFinder demo listings across Pakistan.
 * Uses plausible Pakistani GeoJSON coordinates, whole-rupee PKR prices, local licensed demo
 * imagery, and ZERO fabricated reviews, ratings, or verified badges.
 */
import type { Amenity, ListingType } from '@stayfinder/shared';

export interface SeedListingBlueprint {
  seedKey: string;
  slug: string;
  title: string;
  type: ListingType;
  city: string;
  neighborhood: string;
  address: string;
  coordinates: [number, number]; // [lng, lat]
  pricePerNight: number;
  guests: number;
  bedrooms: number;
  bathrooms: number;
  amenities: Amenity[];
  imagePool: string[];
  description: string;
}

const IMAGE_SETS = {
  lahore: [
    '/images/listings/lahore-courtyard.jpg',
    '/images/listings/islamabad-modern.jpg',
    '/images/listings/multan-heritage.jpg',
  ],
  islamabad: [
    '/images/listings/islamabad-modern.jpg',
    '/images/listings/lahore-courtyard.jpg',
    '/images/listings/murree-chalet.jpg',
  ],
  karachi: [
    '/images/listings/karachi-penthouse.jpg',
    '/images/listings/islamabad-modern.jpg',
    '/images/listings/lahore-courtyard.jpg',
  ],
  hunza: [
    '/images/listings/hunza-cabin.jpg',
    '/images/listings/skardu-guesthouse.jpg',
    '/images/listings/swat-cottage.jpg',
  ],
  murree: [
    '/images/listings/murree-chalet.jpg',
    '/images/listings/hunza-cabin.jpg',
    '/images/listings/swat-cottage.jpg',
  ],
  skardu: [
    '/images/listings/skardu-guesthouse.jpg',
    '/images/listings/hunza-cabin.jpg',
    '/images/listings/murree-chalet.jpg',
  ],
  swat: [
    '/images/listings/swat-cottage.jpg',
    '/images/listings/murree-chalet.jpg',
    '/images/listings/hunza-cabin.jpg',
  ],
  multan: [
    '/images/listings/multan-heritage.jpg',
    '/images/listings/lahore-courtyard.jpg',
    '/images/listings/islamabad-modern.jpg',
  ],
} as const;

type RawRow = [
  title: string,
  type: ListingType,
  city: string,
  neighborhood: string,
  address: string,
  lng: number,
  lat: number,
  pricePerNight: number,
  guests: number,
  bedrooms: number,
  bathrooms: number,
  amenities: Amenity[],
  imgKey: keyof typeof IMAGE_SETS,
  blurb: string,
];

const RAW_FIFTY_STAYS: RawRow[] = [
  // --- LAHORE (12) ---
  ['Sunlit Courtyard Villa in Gulberg III', 'villa', 'Lahore', 'Gulberg III', 'Street 14, Block K, Gulberg III, Lahore', 74.3487, 31.5102, 24500, 6, 3, 3, ['wifi', 'ac', 'kitchen', 'parking', 'generator_backup', 'garden', 'family_friendly'], 'lahore', 'Spacious brick-and-plaster courtyard residence steps from MM Alam Road cafes with calm indoor seating and reliable power backup.'],
  ['Minimalist Executive Apartment near Liberty', 'apartment', 'Lahore', 'Gulberg II', 'Main Boulevard Side Lane, Gulberg II, Lahore', 74.3451, 31.5146, 13500, 4, 2, 2, ['wifi', 'ac', 'kitchen', 'workspace', 'generator_backup', 'tv'], 'lahore', 'Quiet two-bedroom apartment designed for business travelers and small families visiting central Lahore.'],
  ['DHA Phase 5 Contemporary Family Residence', 'house', 'Lahore', 'DHA Phase 5', 'Sector G, DHA Phase 5, Lahore', 74.4052, 31.4664, 28000, 8, 4, 4, ['wifi', 'ac', 'kitchen', 'parking', 'generator_backup', 'security_gate', 'family_friendly', 'washer'], 'lahore', 'Bright four-bedroom family house in a quiet gated DHA street with a landscaped lawn and dedicated dining lounge.'],
  ['Model Town Parkside Guest House Suite', 'guesthouse', 'Lahore', 'Model Town', 'Block C, Model Town, Lahore', 74.3248, 31.4831, 9500, 3, 1, 1, ['wifi', 'ac', 'parking', 'garden', 'hot_water', 'family_friendly'], 'lahore', 'Peaceful ground-floor guest suite overlooking mature neem trees near Model Town Central Park.'],
  ['Old City Terrace Studio near Food Street', 'studio', 'Lahore', 'Walled City Rim', 'Circular Road Heritage Quarter, Lahore', 74.3145, 31.5881, 8200, 2, 1, 1, ['wifi', 'ac', 'terrace', 'hot_water', 'tv'], 'multan', 'Compact architectural studio with an open rooftop terrace offering evening breezes and easy access to historic Lahore landmarks.'],
  ['DHA Phase 6 Designer Loft Apartment', 'apartment', 'Lahore', 'DHA Phase 6', 'MB Commercial Lane, DHA Phase 6, Lahore', 74.4422, 31.4719, 16500, 4, 2, 2, ['wifi', 'ac', 'kitchen', 'parking', 'workspace', 'generator_backup', 'washer'], 'islamabad', 'Modern open-plan apartment with ergonomic desk setup, fiber internet, and covered basement parking.'],
  ['Johar Town Quiet Work-Ready Studio', 'studio', 'Lahore', 'Johar Town', 'Block G1, Johar Town, Lahore', 74.2728, 31.4697, 7800, 2, 1, 1, ['wifi', 'ac', 'workspace', 'generator_backup', 'hot_water'], 'lahore', 'Clean, practical studio tailored for remote workers and university visitors near Expo Centre Lahore.'],
  ['Cantt Veranda Bungalow with Lawn', 'house', 'Lahore', 'Lahore Cantt', 'Sarwar Road Enclave, Cantt, Lahore', 74.3826, 31.5311, 32000, 8, 4, 4, ['wifi', 'ac', 'kitchen', 'parking', 'garden', 'security_gate', 'generator_backup', 'bbq'], 'lahore', 'Classic high-ceilinged bungalow featuring a shaded veranda, generous lawn, and private courtyard parking.'],
  ['Bedian Road Weekend Farmhouse Retreat', 'farmhouse', 'Lahore', 'Bedian Road', 'Green Belt Lane, Bedian Road, Lahore', 74.4581, 31.4215, 42000, 12, 4, 4, ['wifi', 'ac', 'kitchen', 'parking', 'garden', 'bbq', 'family_friendly', 'generator_backup'], 'lahore', 'Private countryside farmhouse surrounded by orchards for family gatherings and relaxed weekend stays outside city traffic.'],
  ['Bahria Town Sector C Family Villa', 'villa', 'Lahore', 'Bahria Town', 'Jasmine Block, Sector C, Bahria Town, Lahore', 74.1844, 31.3679, 21000, 6, 3, 3, ['wifi', 'ac', 'kitchen', 'parking', 'security_gate', 'family_friendly', 'tv'], 'lahore', 'Well-appointed three-bedroom villa in a walkable Bahria Town neighborhood with park access and backup power.'],
  ['Canal Bank Tree-Lined Private Room', 'room', 'Lahore', 'Muslim Town', 'Canal View Street, Muslim Town, Lahore', 74.3212, 31.5194, 5800, 2, 1, 1, ['wifi', 'ac', 'workspace', 'hot_water'], 'lahore', 'Clean private en-suite room with separate entrance along a shaded street beside the Lahore Canal.'],
  ['Cavalry Ground Boutique 2BR Flat', 'apartment', 'Lahore', 'Cavalry Ground', 'Street 7, Cavalry Ground, Lahore', 74.3665, 31.5008, 14200, 4, 2, 2, ['wifi', 'ac', 'kitchen', 'parking', 'generator_backup', 'tv', 'washer'], 'islamabad', 'Central apartment with sunlit living space, full kitchen, and quick links to Gulberg and Cantt.'],

  // --- ISLAMABAD (10) ---
  ['Margalla Foothills Modern Apartment in F-7', 'apartment', 'Islamabad', 'Sector F-7/2', 'Street 18, Sector F-7/2, Islamabad', 73.0551, 33.7215, 19500, 4, 2, 2, ['wifi', 'ac', 'heating', 'kitchen', 'parking', 'workspace', 'mountain_view', 'generator_backup'], 'islamabad', 'Airy second-floor apartment with floor-to-ceiling Margalla Hills views, fast Wi-Fi, and easy walks to Jinnah Super.'],
  ['E-7 Hillside Architectural Villa', 'villa', 'Islamabad', 'Sector E-7', 'Hillside Road, Sector E-7, Islamabad', 73.0442, 33.7318, 45000, 8, 4, 4, ['wifi', 'ac', 'heating', 'kitchen', 'parking', 'mountain_view', 'garden', 'terrace', 'security_gate'], 'islamabad', 'Serene contemporary villa nestled directly below Trail 3 with stone terraces and uninterrupted hillside mornings.'],
  ['F-6 Quiet Diplomatic-Edge Guest House', 'guesthouse', 'Islamabad', 'Sector F-6/3', 'Street 5, Sector F-6/3, Islamabad', 73.0762, 33.7321, 15500, 3, 1, 1, ['wifi', 'ac', 'heating', 'parking', 'workspace', 'hot_water', 'security_gate'], 'islamabad', 'Refined guest house suite on a tree-lined F-6 avenue near Super Market and Trail 5 trailhead.'],
  ['F-8 Family Home with Sunroom & Garden', 'house', 'Islamabad', 'Sector F-8/3', 'Street 32, Sector F-8/3, Islamabad', 73.0365, 33.7112, 29500, 6, 3, 3, ['wifi', 'ac', 'heating', 'kitchen', 'parking', 'garden', 'family_friendly', 'washer'], 'islamabad', 'Warm three-bedroom home with a glass-walled winter sunroom, mature lawn, and quiet residential surroundings.'],
  ['F-10 Parkside Contemporary Studio', 'studio', 'Islamabad', 'Sector F-10/3', 'Street 21, Sector F-10/3, Islamabad', 73.0114, 33.6929, 9800, 2, 1, 1, ['wifi', 'ac', 'heating', 'workspace', 'hot_water', 'tv'], 'islamabad', 'Smartly laid-out studio minutes from Fatima Jinnah Park, ideal for solo consultants and short city trips.'],
  ['Chak Shahzad Orchard Farmhouse', 'farmhouse', 'Islamabad', 'Chak Shahzad', 'Orchard Avenue, Chak Shahzad, Islamabad', 73.1492, 33.6719, 48000, 10, 4, 4, ['wifi', 'ac', 'heating', 'kitchen', 'parking', 'garden', 'bbq', 'family_friendly', 'security_gate'], 'lahore', 'Expansive private orchard estate with outdoor dining pergola, firepit lawn, and peaceful country air.'],
  ['G-6 Civic Center Executive Suite', 'apartment', 'Islamabad', 'Sector G-6/3', 'Embassy Link Street, G-6/3, Islamabad', 73.0848, 33.7224, 14800, 3, 1, 1, ['wifi', 'ac', 'heating', 'kitchen', 'workspace', 'generator_backup'], 'islamabad', 'Clean one-bedroom apartment situated close to Blue Area offices and Melody dining streets.'],
  ['F-11 Terrace Apartment with Sunset View', 'apartment', 'Islamabad', 'Sector F-11/3', 'Markaz Perimeter, Sector F-11, Islamabad', 72.9889, 33.6841, 13200, 4, 2, 2, ['wifi', 'ac', 'heating', 'kitchen', 'parking', 'terrace', 'tv'], 'islamabad', 'Bright upper-level apartment featuring a generous west-facing balcony and modern kitchen appliances.'],
  ['Bahria Enclave Calm Family Villa', 'villa', 'Islamabad', 'Bahria Enclave', 'Sector B, Bahria Enclave, Islamabad', 73.2141, 33.6915, 22500, 6, 3, 3, ['wifi', 'ac', 'heating', 'kitchen', 'parking', 'security_gate', 'family_friendly', 'mountain_view'], 'islamabad', 'Quiet hillside-edge villa in a gated enclave offering fresh air, family parks, and reliable utilities.'],
  ['D-12 Foothill Private Guest Room', 'room', 'Islamabad', 'Sector D-12', 'Street 12, Sector D-12/2, Islamabad', 72.9522, 33.7068, 6500, 2, 1, 1, ['wifi', 'ac', 'heating', 'mountain_view', 'hot_water'], 'islamabad', 'Crisp private room overlooking the western Margalla ridge with easy access to Shah Allah Ditta heritage trails.'],

  // --- KARACHI (10) ---
  ['Clifton Block 4 Coastal Breeze Penthouse', 'apartment', 'Karachi', 'Clifton Block 4', 'Marine Promenade Lane, Clifton Block 4, Karachi', 67.0324, 24.8138, 26000, 5, 2, 2, ['wifi', 'ac', 'kitchen', 'parking', 'terrace', 'generator_backup', 'security_gate', 'tv'], 'karachi', 'Sun-drenched top-floor apartment with a breezy wraparound terrace minutes from Clifton dining and art galleries.'],
  ['DHA Phase 6 Calm Coastal Villa', 'villa', 'Karachi', 'DHA Phase 6', 'Khayaban-e-Shahbaz Side Street, DHA Phase 6, Karachi', 67.0642, 24.7995, 36000, 8, 4, 4, ['wifi', 'ac', 'kitchen', 'parking', 'generator_backup', 'garden', 'security_gate', 'family_friendly'], 'karachi', 'Refined coastal residence featuring whitewashed walls, shaded courtyard seating, and full standby power.'],
  ['DHA Phase 8 Modern Sea-Air Apartment', 'apartment', 'Karachi', 'DHA Phase 8', 'Emaar Crescent Approach, DHA Phase 8, Karachi', 67.0819, 24.7782, 22000, 4, 2, 2, ['wifi', 'ac', 'kitchen', 'parking', 'workspace', 'generator_backup', 'security_gate'], 'karachi', 'Bright contemporary flat near the Arabian Sea promenade with quiet double-glazed windows and dedicated desk.'],
  ['Clifton Block 5 Minimalist Studio', 'studio', 'Karachi', 'Clifton Block 5', 'Boat Basin Avenue, Clifton Block 5, Karachi', 67.0241, 24.8211, 10500, 2, 1, 1, ['wifi', 'ac', 'workspace', 'generator_backup', 'tv', 'hot_water'], 'karachi', 'Smartly styled studio apartment steps from Boat Basin eateries and central Clifton offices.'],
  ['PECHS Block 6 Heritage Veranda House', 'house', 'Karachi', 'PECHS Block 6', 'Nursery Lane, PECHS Block 6, Karachi', 67.0631, 24.8644, 19000, 6, 3, 3, ['wifi', 'ac', 'kitchen', 'parking', 'generator_backup', 'family_friendly', 'washer'], 'karachi', 'Spacious mid-century Karachi house thoughtfully updated with modern bathrooms and central connectivity to Shahrah-e-Faisal.'],
  ['DHA Phase 5 Courtyard Guest House', 'guesthouse', 'Karachi', 'DHA Phase 5', 'Khayaban-e-Badar, DHA Phase 5, Karachi', 67.0485, 24.8058, 12800, 3, 1, 1, ['wifi', 'ac', 'parking', 'generator_backup', 'security_gate', 'hot_water'], 'karachi', 'Private guest house wing with serene potted courtyard and easy walks to Zamzama boutiques.'],
  ['Bahadurabad Central Family Apartment', 'apartment', 'Karachi', 'Bahadurabad', 'Alamgir Road Side Street, Bahadurabad, Karachi', 67.0695, 24.8812, 13800, 5, 2, 2, ['wifi', 'ac', 'kitchen', 'generator_backup', 'family_friendly', 'tv'], 'karachi', 'Comfortable two-bedroom apartment in a lively family district close to markets, bakeries, and clinics.'],
  ['DHA Phase 2 Business-Ready Loft', 'studio', 'Karachi', 'DHA Phase 2', 'Sunset Lane, DHA Phase 2, Karachi', 67.0558, 24.8315, 11200, 2, 1, 1, ['wifi', 'ac', 'workspace', 'generator_backup', 'parking', 'hot_water'], 'karachi', 'Streamlined work-friendly studio with high-speed fiber, quiet AC, and 15-minute access to I.I. Chundrigar Road.'],
  ['Clifton Block 2 Sunlit 3BR Residence', 'apartment', 'Karachi', 'Clifton Block 2', 'Bilawal Chowrangi Street, Clifton Block 2, Karachi', 67.0195, 24.8124, 24000, 6, 3, 3, ['wifi', 'ac', 'kitchen', 'parking', 'generator_backup', 'security_gate', 'washer'], 'karachi', 'Generous three-bedroom apartment catching coastal evening winds with full family kitchen and gated parking.'],
  ['KDA Scheme 1 Garden Private Room', 'room', 'Karachi', 'KDA Scheme 1', 'Mirza Adam Khan Lane, KDA Scheme 1, Karachi', 67.0882, 24.8768, 7200, 2, 1, 1, ['wifi', 'ac', 'garden', 'generator_backup', 'workspace'], 'karachi', 'Quiet private room opening onto a shaded frangipani garden in one of Karachi’s leafiest neighborhoods.'],

  // --- HUNZA (4) ---
  ['Karimabad Stone & Timber Valley Cabin', 'cabin', 'Hunza', 'Karimabad', 'Baltit Fort Trail, Karimabad, Hunza', 74.6662, 36.3228, 17500, 4, 2, 2, ['wifi', 'heating', 'mountain_view', 'terrace', 'hot_water', 'parking'], 'hunza', 'Handcrafted stone-and-cedar cabin framed by Rakaposhi and Ultar peaks with a sunny apricot-orchard terrace.'],
  ['Duikar Eagle Ridge Panoramic Chalet', 'cabin', 'Hunza', 'Duikar', 'Upper Duikar Ridge, Hunza', 74.6821, 36.3264, 23000, 4, 2, 2, ['wifi', 'heating', 'mountain_view', 'terrace', 'hot_water', 'family_friendly'], 'hunza', 'High-altitude mountain chalet offering dramatic sunrise panoramas over Ladyfinger Peak and the Hunza Valley.'],
  ['Passu Cones Riverside Guest House', 'guesthouse', 'Hunza', 'Passu', 'Karakoram Highway Terrace, Passu, Upper Hunza', 74.8891, 36.4622, 12500, 3, 1, 1, ['wifi', 'heating', 'mountain_view', 'parking', 'hot_water'], 'skardu', 'Warm Gojal Valley guest house facing the iconic Passu Cathedral spires with home-style hearth warmth.'],
  ['Altit Heritage Orchard Courtyard Home', 'house', 'Hunza', 'Altit', 'Royal Garden Lane, Altit, Hunza', 74.6815, 36.3145, 19000, 6, 3, 2, ['wifi', 'heating', 'kitchen', 'garden', 'mountain_view', 'family_friendly', 'hot_water'], 'hunza', 'Restored traditional valley residence nestled among cherry and apricot trees beside historic Altit Fort.'],

  // --- MURREE (4) ---
  ['Bhurban Pine-Canopy Timber Chalet', 'cabin', 'Murree', 'Bhurban', 'Chinar Golf Road, Bhurban, Murree', 73.4512, 33.9554, 24000, 6, 3, 3, ['wifi', 'heating', 'kitchen', 'parking', 'mountain_view', 'terrace', 'bbq', 'family_friendly'], 'murree', 'Elevated pine-wood chalet surrounded by deodar forest with a wrap-around deck and crisp mountain air.'],
  ['Kashmiri Point Forest View Villa', 'villa', 'Murree', 'Kashmiri Point', 'Upper Ridge Road, Kashmiri Point, Murree', 73.4041, 33.9142, 29000, 7, 3, 3, ['wifi', 'heating', 'kitchen', 'parking', 'mountain_view', 'garden', 'hot_water'], 'murree', 'Quiet colonial-inspired hillside villa away from Mall Road crowds, overlooking misty cedar valleys.'],
  ['Patriata Ridge Cozy 2BR Cottage', 'house', 'Murree', 'New Murree', 'Patriata Forest Loop, Murree', 73.4748, 33.8542, 15500, 4, 2, 2, ['wifi', 'heating', 'kitchen', 'parking', 'mountain_view', 'bbq'], 'swat', 'Warm stone-and-timber cottage set on a quiet forested slope with wood-stove lounge and private parking.'],
  ['Nathia Gali Cedar Trail Mountain Cabin', 'cabin', 'Nathia Gali', 'Pipeline Track', 'Governor House Approach, Nathia Gali', 73.3818, 34.0736, 26500, 5, 2, 2, ['wifi', 'heating', 'kitchen', 'mountain_view', 'terrace', 'hot_water', 'family_friendly'], 'murree', 'Peaceful mountain retreat steps from the famous Pipeline Walk with cedar paneling and valley-facing porch.'],

  // --- SKARDU (3) ---
  ['Upper Kachura Lakeview Stone Guest House', 'guesthouse', 'Skardu', 'Kachura', 'Lower Kachura Link, Skardu', 75.4512, 35.4241, 14500, 4, 2, 2, ['wifi', 'heating', 'mountain_view', 'garden', 'parking', 'hot_water'], 'skardu', 'Tranquil Balti stone guest house tucked amid willow groves near Kachura lakes with crisp Karakoram views.'],
  ['Shigar Valley Orchard Boutique Villa', 'villa', 'Skardu', 'Shigar', 'Shigar Fort Road, Skardu', 75.7365, 35.4258, 27500, 6, 3, 3, ['wifi', 'heating', 'kitchen', 'garden', 'mountain_view', 'terrace', 'family_friendly'], 'skardu', 'Architectural granite-and-poplar villa overlooking terraced Shigar orchards and towering cold-desert peaks.'],
  ['Skardu Kharpocho Ridge Family Lodge', 'house', 'Skardu', 'Kharpocho', 'Fort Base Road, Skardu', 75.6295, 35.3025, 16800, 5, 2, 2, ['wifi', 'heating', 'kitchen', 'parking', 'mountain_view', 'hot_water'], 'skardu', 'Bright family lodge offering panoramic Indus River vistas and comfortable basecamp amenities for Deosai trips.'],

  // --- SWAT (3) ---
  ['Kalam Riverside Cedar Cottage', 'cabin', 'Swat', 'Kalam', 'Ushu River Bank, Kalam, Swat', 72.5892, 35.4902, 16000, 4, 2, 2, ['wifi', 'heating', 'mountain_view', 'terrace', 'hot_water', 'parking'], 'swat', 'Peaceful riverside timber cottage where you fall asleep to the sound of the glacial Swat River.'],
  ['Malam Jabba Alpine Slope Chalet', 'cabin', 'Swat', 'Malam Jabba', 'Pine Ridge Road, Malam Jabba, Swat', 72.5718, 34.7995, 21500, 5, 2, 2, ['wifi', 'heating', 'kitchen', 'mountain_view', 'parking', 'family_friendly'], 'swat', 'Cozy high-altitude chalet minutes from alpine trails with insulated windows and warm wooden interiors.'],
  ['Mingora Swat Valley Garden Guest House', 'guesthouse', 'Swat', 'Fizagat', 'Fizagat River Road, Mingora, Swat', 72.3712, 34.7965, 10800, 4, 2, 2, ['wifi', 'ac', 'heating', 'garden', 'parking', 'family_friendly', 'hot_water'], 'swat', 'Welcoming family guest house with a lush lawn alongside Fizagat park and easy access to Swat Museum.'],

  // --- MULTAN (2) ---
  ['Multan Cantt Heritage Courtyard Residence', 'house', 'Multan', 'Multan Cantt', 'Sher Shah Road Enclave, Cantt, Multan', 71.4521, 30.1842, 14500, 6, 3, 3, ['wifi', 'ac', 'kitchen', 'parking', 'garden', 'generator_backup', 'family_friendly'], 'multan', 'Cool, high-ceilinged residence inspired by Multani blue-tile craft with shaded courtyard and full AC backup.'],
  ['Bosan Road Modern Executive Apartment', 'apartment', 'Multan', 'Bosan Road', 'Model Town Link, Bosan Road, Multan', 71.4882, 30.2285, 9200, 3, 1, 1, ['wifi', 'ac', 'kitchen', 'workspace', 'parking', 'generator_backup'], 'multan', 'Clean contemporary apartment near BZU and Bosan Road dining with reliable cooling and fiber Wi-Fi.'],

  // --- RAWALPINDI (2) ---
  ['Bahria Town Phase 7 Calm Family Home', 'house', 'Rawalpindi', 'Bahria Phase 7', 'Spring North Street, Bahria Phase 7, Rawalpindi', 73.1128, 33.5245, 16500, 6, 3, 3, ['wifi', 'ac', 'heating', 'kitchen', 'parking', 'security_gate', 'family_friendly'], 'islamabad', 'Modern three-bedroom family house near cafes and walking trails with quick expressway access to Islamabad.'],
  ['Chaklala Scheme III Bright 2BR Apartment', 'apartment', 'Rawalpindi', 'Chaklala Scheme III', 'Commercial Market Avenue, Chaklala III, Rawalpindi', 73.0954, 33.5912, 11400, 4, 2, 2, ['wifi', 'ac', 'heating', 'kitchen', 'parking', 'workspace', 'tv'], 'islamabad', 'Well-connected two-bedroom apartment offering calm interiors, fast internet, and convenient access to twin cities.'],
];

export const FIFTY_SEED_LISTINGS: SeedListingBlueprint[] = RAW_FIFTY_STAYS.map(
  (row, index) => {
    const num = String(index + 1).padStart(2, '0');
    const seedKey = `seed-stay-${num}`;
    const [
      title,
      type,
      city,
      neighborhood,
      address,
      lng,
      lat,
      pricePerNight,
      guests,
      bedrooms,
      bathrooms,
      amenities,
      imgKey,
      blurb,
    ] = row;

    const slugBase = title
      .toLowerCase()
      .replace(/[^a-z0-9]+/g, '-')
      .replace(/^-+|-+$/g, '')
      .slice(0, 56);

    return {
      seedKey,
      slug: `${slugBase}-${num}`,
      title,
      type,
      city,
      neighborhood,
      address,
      coordinates: [lng, lat],
      pricePerNight,
      guests,
      bedrooms,
      bathrooms,
      amenities,
      imagePool: [...IMAGE_SETS[imgKey]],
      description: `${blurb} (Demo listing ${num}/50 on StayFinder — prices shown in PKR; booking requests do not process payments.)`,
    };
  }
);
