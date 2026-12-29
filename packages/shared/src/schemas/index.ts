/**
 * Shared Zod 4 schemas used by both Express API request validation and Next.js React Hook Form validation.
 * Using .strict() on write schemas prevents mass-assignment of protected server fields.
 */
import { z } from 'zod';
import {
  AMENITIES_ALLOWLIST,
  BOOKING_STATUSES,
  DEFAULT_PAGE_SIZE,
  LISTING_SORT_OPTIONS,
  LISTING_STATUSES,
  LISTING_TYPES,
  MAX_PAGE_SIZE,
  USER_ROLES,
} from '../constants/index.js';

export const objectIdSchema = z
  .string()
  .regex(/^[a-f\d]{24}$/i, 'Invalid resource identifier');

const isoDateStringSchema = z
  .string()
  .regex(/^\d{4}-\d{2}-\d{2}$/, 'Date must use YYYY-MM-DD format');

function utf8ByteLength(str: string): number {
  let bytes = 0;
  for (let i = 0; i < str.length; i++) {
    const code = str.charCodeAt(i);
    if (code <= 0x7f) bytes += 1;
    else if (code <= 0x7ff) bytes += 2;
    else if (code >= 0xd800 && code <= 0xdbff) {
      bytes += 4;
      i++;
    } else bytes += 3;
  }
  return bytes;
}

/** Password policy: 8 to 72 UTF-8 bytes (guards bcrypt 72-byte silent truncation). */
export const passwordSchema = z
  .string()
  .min(8, 'Password must be at least 8 characters')
  .max(72, 'Password must be at most 72 characters')
  .refine((val) => utf8ByteLength(val) <= 72, {
    message: 'Password exceeds 72 bytes',
  });

// --- Auth Schemas ---

export const registerSchema = z
  .object({
    name: z.string().trim().min(2, 'Name must be at least 2 characters').max(80),
    email: z.string().trim().toLowerCase().email('Enter a valid email address').max(160),
    password: passwordSchema,
  })
  .strict();

export const loginSchema = z
  .object({
    email: z.string().trim().toLowerCase().email('Enter a valid email address').max(160),
    password: z.string().min(1, 'Password is required').max(72),
  })
  .strict();

export const updateProfileSchema = z
  .object({
    name: z.string().trim().min(2).max(80).optional(),
    avatar: z
      .string()
      .trim()
      .max(300)
      .refine(
        (v) => v === '' || v.startsWith('/images/') || v.startsWith('https://res.cloudinary.com/'),
        'Avatar must be a valid local or approved storage path'
      )
      .nullable()
      .optional(),
  })
  .strict();

export const changePasswordSchema = z
  .object({
    currentPassword: z.string().min(1, 'Current password is required').max(72),
    newPassword: passwordSchema,
  })
  .strict();

// --- Listing Schemas ---

export const listingImageInputSchema = z
  .object({
    url: z
      .string()
      .trim()
      .min(1)
      .max(400)
      .refine(
        (v) => v.startsWith('/images/') || v.startsWith('https://res.cloudinary.com/'),
        'Only local licensed assets or approved Cloudinary URLs are allowed'
      ),
    alt: z.string().trim().min(2).max(160),
    storageProvider: z.enum(['local', 'cloudinary']).default('local'),
    publicId: z.string().trim().max(200).optional(),
    isPrimary: z.boolean().default(false),
  })
  .strict();

export const geoPointInputSchema = z
  .object({
    type: z.literal('Point').default('Point'),
    coordinates: z.tuple([
      z.number().min(-180).max(180),
      z.number().min(-90).max(90),
    ]),
  })
  .strict();

export const createListingSchema = z
  .object({
    title: z.string().trim().min(5, 'Title must be at least 5 characters').max(120),
    description: z
      .string()
      .trim()
      .min(20, 'Description must be at least 20 characters')
      .max(3000),
    type: z.enum(LISTING_TYPES),
    pricePerNight: z
      .number()
      .int('Price must be a whole number in PKR')
      .min(1000, 'Minimum nightly rate is PKR 1,000')
      .max(1_000_000, 'Maximum nightly rate is PKR 1,000,000'),
    address: z.string().trim().min(4).max(250),
    city: z.string().trim().min(2).max(80),
    neighborhood: z.string().trim().max(100).optional().default(''),
    location: geoPointInputSchema.optional(),
    images: z.array(listingImageInputSchema).min(1, 'At least one image is required').max(8),
    amenities: z.array(z.enum(AMENITIES_ALLOWLIST)).max(16).default([]),
    guests: z.number().int().min(1).max(20),
    bedrooms: z.number().int().min(0).max(15),
    bathrooms: z.number().min(0.5).max(15).default(1),
  })
  .strict();

export const updateListingSchema = createListingSchema.partial().strict();

export const listingQuerySchema = z.object({
  q: z.string().trim().max(120).optional(),
  city: z.string().trim().max(80).optional(),
  type: z.enum(LISTING_TYPES).optional(),
  minPrice: z.coerce.number().int().min(0).max(1_000_000).optional(),
  maxPrice: z.coerce.number().int().min(0).max(1_000_000).optional(),
  guests: z.coerce.number().int().min(1).max(20).optional(),
  bedrooms: z.coerce.number().int().min(0).max(15).optional(),
  amenities: z
    .union([z.string(), z.array(z.string())])
    .optional()
    .transform((val) => {
      if (!val) return undefined;
      const list = Array.isArray(val) ? val : val.split(',');
      const filtered = list
        .map((s) => s.trim())
        .filter((s): s is (typeof AMENITIES_ALLOWLIST)[number] =>
          (AMENITIES_ALLOWLIST as readonly string[]).includes(s)
        );
      return filtered.length > 0 ? filtered : undefined;
    }),
  bbox: z
    .string()
    .regex(/^-?\d+(\.\d+)?,-?\d+(\.\d+)?,-?\d+(\.\d+)?,-?\d+(\.\d+)?$/, 'Invalid map bounds')
    .optional(),
  checkIn: isoDateStringSchema.optional(),
  checkOut: isoDateStringSchema.optional(),
  sort: z.enum(LISTING_SORT_OPTIONS).default('newest'),
  page: z.coerce.number().int().min(1).default(1),
  limit: z.coerce.number().int().min(1).max(MAX_PAGE_SIZE).default(DEFAULT_PAGE_SIZE),
});

export const geocodeRequestSchema = z
  .object({
    address: z.string().trim().min(3).max(200),
    city: z.string().trim().min(2).max(80),
  })
  .strict();

// --- Booking Schemas ---

export const createBookingSchema = z
  .object({
    listingId: objectIdSchema,
    checkIn: isoDateStringSchema,
    checkOut: isoDateStringSchema,
    guestCount: z.number().int().min(1).max(20),
    guestNote: z.string().trim().max(500).optional().default(''),
  })
  .strict()
  .refine((data) => data.checkOut > data.checkIn, {
    message: 'Check-out date must be after check-in date',
    path: ['checkOut'],
  });

export const bookingDecisionSchema = z
  .object({
    note: z.string().trim().max(500).optional().default(''),
  })
  .strict();

export const bookingListQuerySchema = z.object({
  as: z.enum(['guest', 'host']).default('guest'),
  status: z.enum(BOOKING_STATUSES).optional(),
  page: z.coerce.number().int().min(1).default(1),
  limit: z.coerce.number().int().min(1).max(MAX_PAGE_SIZE).default(DEFAULT_PAGE_SIZE),
});

// --- Review Schemas ---

export const createReviewSchema = z
  .object({
    rating: z.number().int().min(1).max(5),
    comment: z.string().trim().min(10, 'Review must be at least 10 characters').max(1500),
  })
  .strict();

// --- Admin Schemas ---

export const adminRejectListingSchema = z
  .object({
    reason: z.string().trim().min(5, 'Provide a clear rejection reason').max(500),
  })
  .strict();

export const adminBlockUserSchema = z
  .object({
    isBlocked: z.boolean(),
    reason: z.string().trim().max(300).optional().default(''),
  })
  .strict();

export const adminListingQuerySchema = z.object({
  status: z.enum(LISTING_STATUSES).optional(),
  city: z.string().trim().max(80).optional(),
  q: z.string().trim().max(120).optional(),
  page: z.coerce.number().int().min(1).default(1),
  limit: z.coerce.number().int().min(1).max(MAX_PAGE_SIZE).default(20),
});

export const adminUserQuerySchema = z.object({
  q: z.string().trim().max(120).optional(),
  role: z.enum(USER_ROLES).optional(),
  isBlocked: z
    .enum(['true', 'false'])
    .transform((v) => v === 'true')
    .optional(),
  page: z.coerce.number().int().min(1).default(1),
  limit: z.coerce.number().int().min(1).max(MAX_PAGE_SIZE).default(20),
});

// --- AI Schemas ---

export const aiChatRequestSchema = z
  .object({
    agent: z.enum(['concierge', 'search_concierge', 'help_assistant']),
    message: z.string().trim().min(2, 'Enter a question or search query').max(500),
    sessionId: objectIdSchema.optional(),
    listingContext: z
      .object({
        listingId: objectIdSchema.optional(),
        slug: z.string().trim().min(2).max(160).optional(),
      })
      .strict()
      .optional(),
  })
  .strict();

export const aiCreateSessionSchema = z
  .object({
    agent: z.enum(['concierge', 'search_concierge', 'help_assistant']).default('concierge'),
    title: z.string().trim().min(1).max(100).optional(),
  })
  .strict();

export const aiListingDraftRequestSchema = z
  .object({
    type: z.enum(LISTING_TYPES),
    city: z.string().trim().min(2).max(80),
    neighborhood: z.string().trim().max(100).optional().default(''),
    guests: z.number().int().min(1).max(20),
    bedrooms: z.number().int().min(0).max(15),
    bathrooms: z.number().min(0.5).max(15).default(1),
    pricePerNight: z.number().int().min(1000).max(1_000_000),
    amenities: z.array(z.enum(AMENITIES_ALLOWLIST)).max(16).default([]),
    highlights: z.string().trim().max(500).optional().default(''),
    houseRules: z.string().trim().max(300).optional().default(''),
    tone: z.enum(['warm', 'modern', 'minimal']).optional().default('warm'),
  })
  .strict();

export const aiModerateRequestSchema = z
  .object({
    listingId: objectIdSchema,
  })
  .strict();

export const aiFeedbackRequestSchema = z
  .object({
    runId: objectIdSchema,
    rating: z.enum(['helpful', 'unhelpful']),
    comment: z.string().trim().max(300).optional().default(''),
  })
  .strict();

// --- Contact Form Schema ---

export const CONTACT_CATEGORIES = [
  'general',
  'booking_help',
  'hosting',
  'safety_report',
  'feedback',
] as const;

export const contactMessageSchema = z
  .object({
    name: z.string().trim().min(2, 'Please enter your name').max(80),
    email: z.string().trim().toLowerCase().email('Enter a valid email address').max(160),
    category: z.enum(CONTACT_CATEGORIES).default('general'),
    subject: z.string().trim().min(4, 'Subject must be at least 4 characters').max(140),
    message: z
      .string()
      .trim()
      .min(15, 'Please write at least 15 characters so we can help')
      .max(2000),
  })
  .strict();
