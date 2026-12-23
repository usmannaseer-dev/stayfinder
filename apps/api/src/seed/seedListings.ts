/**
 * Idempotent 50-listing Pakistan seeder and env-driven Admin bootstrap.
 * - Upserts strictly records marked `isSeed: true` by deterministic `seedKey`.
 * - NEVER deletes or modifies user-created listings (`isSeed: false`).
 * - Asserts exactly 50 seed-owned records exist after completion.
 */
import { ragService } from '../ai/rag/rag.service.js';
import { getEnv } from '../config/env.js';
import { ListingModel } from '../models/Listing.model.js';
import { UserModel } from '../models/User.model.js';
import { passwordHasher } from '../utils/password.js';
import { FIFTY_SEED_LISTINGS } from './seedData.js';

export async function bootstrapAdminUser(resetPassword = false) {
  const env = getEnv();
  const normalizedEmail = env.ADMIN_EMAIL.trim().toLowerCase();
  const existing = await UserModel.findOne({ email: normalizedEmail });

  if (!existing) {
    const passwordHash = await passwordHasher.hash(env.ADMIN_PASSWORD);
    const created = await UserModel.create({
      name: 'StayFinder Admin',
      email: normalizedEmail,
      passwordHash,
      role: 'admin',
      isBlocked: false,
      avatar: null,
    });
    return { created: true, userId: created._id.toString() };
  }

  const update: Record<string, unknown> = { role: 'admin', isBlocked: false };
  if (resetPassword) {
    update.passwordHash = await passwordHasher.hash(env.ADMIN_PASSWORD);
  }
  await UserModel.findByIdAndUpdate(existing._id, { $set: update });
  return { created: false, userId: existing._id.toString() };
}

export async function ensureDemoHostUser() {
  const email = 'demo.host@stayfinder.local';
  const existing = await UserModel.findOne({ email });
  if (existing) return existing;

  const passwordHash = await passwordHasher.hash('DemoHostStayFinder2026!');
  return UserModel.create({
    name: 'StayFinder Demo Host',
    email,
    passwordHash,
    role: 'user',
    isBlocked: false,
    avatar: null,
  });
}

export async function seedFiftyListings() {
  const demoHost = await ensureDemoHostUser();
  const validKeys = FIFTY_SEED_LISTINGS.map((s) => s.seedKey);

  for (const item of FIFTY_SEED_LISTINGS) {
    const images = item.imagePool.map((url, idx) => ({
      url,
      alt: `${item.title} — photo ${idx + 1}`,
      storageProvider: 'local' as const,
      isPrimary: idx === 0,
    }));

    await ListingModel.updateOne(
      { seedKey: item.seedKey },
      {
        $set: {
          owner: demoHost._id,
          slug: item.slug,
          title: item.title,
          description: item.description,
          type: item.type,
          pricePerNight: item.pricePerNight,
          currency: 'PKR',
          address: item.address,
          city: item.city,
          neighborhood: item.neighborhood,
          location: {
            type: 'Point',
            coordinates: item.coordinates,
          },
          images,
          amenities: item.amenities,
          guests: item.guests,
          bedrooms: item.bedrooms,
          bathrooms: item.bathrooms,
          status: 'approved',
          isSeed: true,
          seedKey: item.seedKey,
        },
        $setOnInsert: {
          ratingAvg: 0,
          ratingCount: 0,
          bookingVersion: 0,
          embeddingStatus: 'stale',
        },
      },
      { upsert: true }
    );
  }

  // Remove only obsolete seed-owned records; never touch user-created listings
  await ListingModel.deleteMany({
    isSeed: true,
    seedKey: { $nin: validKeys },
  });

  const seedCount = await ListingModel.countDocuments({ isSeed: true });
  const totalCount = await ListingModel.countDocuments({});
  if (seedCount !== 50) {
    throw new Error(`Expected exactly 50 seed-owned listings, found ${seedCount}`);
  }

  // Populate embeddings for any stale seed listings (non-fatal on quota exhaustion)
  const staleSeeds = await ListingModel.find({
    isSeed: true,
    embeddingStatus: { $ne: 'ready' },
  })
    .select('_id')
    .lean();
  let embeddedCount = 0;
  for (const s of staleSeeds) {
    const ok = await ragService.embedListingById(s._id.toString());
    if (ok) embeddedCount++;
  }

  return { seedCount, totalCount, embeddedCount };
}
