/**
 * End-to-end Express 5 API integration, security, RBAC, seeder, and ACID booking concurrency suite
 * backed by an in-memory MongoDB replica set (MongoMemoryReplSet) — $0, zero Atlas credentials needed.
 */
import { MongoMemoryReplSet } from 'mongodb-memory-server';
import mongoose from 'mongoose';
import request from 'supertest';
import { afterAll, beforeAll, describe, expect, it } from 'vitest';
import { createApp } from '../../src/app.js';
import { resetEnvCacheForTests } from '../../src/config/env.js';
import { createRateLimiter } from '../../src/middlewares/rateLimit.middleware.js';
import express from 'express';
import { BookingModel } from '../../src/models/Booking.model.js';
import { ListingModel } from '../../src/models/Listing.model.js';
import { UserModel } from '../../src/models/User.model.js';
import { bootstrapAdminUser, seedFiftyListings } from '../../src/seed/seedListings.js';

let replSet: MongoMemoryReplSet;
let app: ReturnType<typeof createApp>;

function futureIsoDate(daysAhead: number): string {
  const d = new Date(Date.now() + daysAhead * 24 * 60 * 60 * 1000);
  return d.toISOString().slice(0, 10);
}

describe('StayFinder API Integration, Security & Concurrency Suite', () => {
  beforeAll(async () => {
    process.env.NODE_ENV = 'test';
    process.env.CLIENT_URL = 'http://localhost:3000';
    process.env.LLM_PROVIDER = 'mock';
    process.env.EMBEDDING_PROVIDER = 'mock';
    process.env.ADMIN_EMAIL = 'admin@stayfinder.local';
    process.env.ADMIN_PASSWORD = 'AdminPassword123!';
    resetEnvCacheForTests();

    replSet = await MongoMemoryReplSet.create({
      replSet: { count: 1, storageEngine: 'wiredTiger' },
    });
    const uri = replSet.getUri('stayfinder_integration_test');
    await mongoose.connect(uri);
    await Promise.all([
      UserModel.syncIndexes(),
      ListingModel.syncIndexes(),
      BookingModel.syncIndexes(),
    ]);

    app = createApp();
  }, 60_000);

  afterAll(async () => {
    await mongoose.disconnect();
    if (replSet) await replSet.stop();
  });

  it('serves /api/v1/health/live and /api/v1/health/ready', async () => {
    const live = await request(app).get('/api/v1/health/live');
    expect(live.status).toBe(200);
    expect(live.body.data.status).toBe('ok');

    const ready = await request(app).get('/api/v1/health/ready');
    expect(ready.status).toBe(200);
    expect(ready.body.data.database).toBe('connected');
  });

  it('seeds exactly 50 idempotent demo listings without duplicating or deleting user listings', async () => {
    await bootstrapAdminUser();
    const first = await seedFiftyListings();
    expect(first.seedCount).toBe(50);

    // Create a user-owned listing before re-running seed
    const demoUser = await UserModel.findOne({ email: 'admin@stayfinder.local' }).lean();
    await ListingModel.create({
      owner: demoUser!._id,
      slug: 'user-owned-preserved-stay',
      title: 'User Created Stay Preserved Across Seeds',
      description: 'This custom listing must never be deleted by the idempotent seeder.',
      type: 'apartment',
      pricePerNight: 15000,
      currency: 'PKR',
      address: 'Street 1, Sector F-7, Islamabad',
      city: 'Islamabad',
      location: { type: 'Point', coordinates: [73.05, 33.72] },
      images: [{ url: '/images/listings/islamabad-modern.jpg', alt: 'Test', isPrimary: true }],
      amenities: ['wifi'],
      guests: 2,
      bedrooms: 1,
      bathrooms: 1,
      status: 'approved',
      isSeed: false,
    });

    const second = await seedFiftyListings();
    expect(second.seedCount).toBe(50);
    expect(second.totalCount).toBe(51);

    const preserved = await ListingModel.findOne({ slug: 'user-owned-preserved-stay' }).lean();
    expect(preserved).not.toBeNull();
  });

  it('supports registration, login, /auth/me, refresh rotation, reuse family revocation, and logout', async () => {
    const agent = request.agent(app);

    const reg = await agent.post('/api/v1/auth/register').send({
      name: 'Ayesha Guest',
      email: 'ayesha@example.com',
      password: 'StrongPassword123!',
    });
    expect(reg.status).toBe(201);
    expect(reg.body.data.user.role).toBe('user');
    const initialCookies = reg.headers['set-cookie'] as unknown as string[];
    expect(initialCookies.some((c) => c.includes('sf_access=') && c.includes('HttpOnly'))).toBe(true);
    expect(initialCookies.some((c) => c.includes('sf_refresh=') && c.includes('HttpOnly'))).toBe(true);

    // Verify invalid login returns generic 401
    const badLogin = await request(app).post('/api/v1/auth/login').send({
      email: 'ayesha@example.com',
      password: 'WrongPassword999!',
    });
    expect(badLogin.status).toBe(401);
    expect(badLogin.body.error.message).toBe('Invalid email or password');

    // Rotate refresh token once
    const refresh1 = await agent.post('/api/v1/auth/refresh');
    expect(refresh1.status).toBe(200);

    // Replay the OLD rotated refresh cookie -> must trigger reuse detection & revoke whole family
    const replay = await request(app)
      .post('/api/v1/auth/refresh')
      .set('Cookie', initialCookies);
    expect(replay.status).toBe(401);
    expect(replay.body.error.code).toBe('REFRESH_REUSE_DETECTED');

    // Now the newer token from the same family must ALSO be revoked!
    const afterRevoke = await agent.post('/api/v1/auth/refresh');
    expect(afterRevoke.status).toBe(401);
  });

  it('enforces CSRF Origin validation, RBAC 403 on admin routes, and user blocking', async () => {
    const userAgent = request.agent(app);
    await userAgent.post('/api/v1/auth/register').send({
      name: 'Bilal User',
      email: 'bilal@example.com',
      password: 'StrongPassword123!',
    });

    // Cross-site Origin on cookie-authenticated mutation must be rejected with 403
    const csrfRes = await userAgent
      .patch('/api/v1/auth/me')
      .set('Origin', 'https://evil-attacker.example')
      .send({ name: 'Hacked' });
    expect(csrfRes.status).toBe(403);
    expect(csrfRes.body.error.code).toBe('CSRF_REJECTED');

    // Normal user gets 403 on admin endpoints & admin AI moderation
    const adminStatsAttempt = await userAgent.get('/api/v1/admin/stats');
    expect(adminStatsAttempt.status).toBe(403);

    const anyListing = await ListingModel.findOne({ isSeed: true }).lean();
    const aiModAttempt = await userAgent
      .post('/api/v1/ai/moderate')
      .send({ listingId: anyListing!._id.toString() });
    expect(aiModAttempt.status).toBe(403);

    // Admin signs in, blocks Bilal, verifies Bilal is immediately cut off
    const adminAgent = request.agent(app);
    const adminLogin = await adminAgent.post('/api/v1/auth/login').send({
      email: 'admin@stayfinder.local',
      password: 'AdminPassword123!',
    });
    expect(adminLogin.status).toBe(200);

    const bilal = await UserModel.findOne({ email: 'bilal@example.com' }).lean();
    const blockRes = await adminAgent
      .patch(`/api/v1/admin/users/${bilal!._id}/block`)
      .send({ isBlocked: true, reason: 'Policy test' });
    expect(blockRes.status).toBe(200);
    expect(blockRes.body.data.isBlocked).toBe(true);

    const blockedMe = await userAgent.get('/api/v1/auth/me');
    expect(blockedMe.status).toBe(403);
  });

  it('supports listing filters, map bounds query, host CRUD, admin approval, and cross-user denial', async () => {
    const filtered = await request(app).get('/api/v1/listings?city=Lahore&limit=12&page=1');
    expect(filtered.status).toBe(200);
    expect(filtered.body.data.length).toBe(12);
    expect(filtered.body.meta.total).toBe(12);

    // Map bounds query around Lahore
    const boundsRes = await request(app).get(
      '/api/v1/listings?bbox=74.1,31.3,74.5,31.65'
    );
    expect(boundsRes.status).toBe(200);
    expect(boundsRes.body.data.length).toBeGreaterThan(0);

    // Host creates a listing (must start pending)
    const hostAgent = request.agent(app);
    await hostAgent.post('/api/v1/auth/register').send({
      name: 'Sana Host',
      email: 'sana.host@example.com',
      password: 'HostPassword123!',
    });

    const created = await hostAgent.post('/api/v1/listings').send({
      title: 'Sana Private Islamabad Villa',
      description: 'A quiet architectural family villa in Sector F-8 Islamabad with private lawn.',
      type: 'villa',
      pricePerNight: 25000,
      address: 'Street 9, Sector F-8, Islamabad',
      city: 'Islamabad',
      neighborhood: 'Sector F-8',
      guests: 6,
      bedrooms: 3,
      bathrooms: 3,
      amenities: ['wifi', 'ac', 'parking'],
      images: [
        {
          url: '/images/listings/islamabad-modern.jpg',
          alt: 'Living room view',
          storageProvider: 'local',
          isPrimary: true,
        },
      ],
    });
    expect(created.status).toBe(201);
    expect(created.body.data.status).toBe('pending');
    const listingId = created.body.data.id as string;

    // Another user cannot edit Sana's listing
    const otherAgent = request.agent(app);
    await otherAgent.post('/api/v1/auth/register').send({
      name: 'Intruder User',
      email: 'intruder@example.com',
      password: 'OtherPassword123!',
    });
    const forbiddenEdit = await otherAgent
      .patch(`/api/v1/listings/${listingId}`)
      .send({ title: 'Stolen Listing Title' });
    expect(forbiddenEdit.status).toBe(403);

    // Admin approves Sana's listing
    const adminAgent = request.agent(app);
    await adminAgent.post('/api/v1/auth/login').send({
      email: 'admin@stayfinder.local',
      password: 'AdminPassword123!',
    });
    const approveRes = await adminAgent.patch(`/api/v1/admin/listings/${listingId}/approve`);
    expect(approveRes.status).toBe(200);
    expect(approveRes.body.data.status).toBe('approved');
  });

  it('prevents concurrent overlapping booking confirmations via ACID bookingVersion lock and enforces review eligibility', async () => {
    const hostAgent = request.agent(app);
    await hostAgent.post('/api/v1/auth/login').send({
      email: 'sana.host@example.com',
      password: 'HostPassword123!',
    });

    const listing = await ListingModel.findOne({ title: 'Sana Private Islamabad Villa' }).lean();
    const listingId = listing!._id.toString();

    const guest1 = request.agent(app);
    await guest1.post('/api/v1/auth/register').send({
      name: 'Guest One',
      email: 'guest1@example.com',
      password: 'GuestPassword123!',
    });
    const guest2 = request.agent(app);
    await guest2.post('/api/v1/auth/register').send({
      name: 'Guest Two',
      email: 'guest2@example.com',
      password: 'GuestPassword123!',
    });

    const checkIn = futureIsoDate(10);
    const checkOut = futureIsoDate(14);

    // Idempotency check on booking creation
    const idemKey = 'idem-booking-test-0001';
    const req1a = await guest1
      .post('/api/v1/bookings')
      .set('Idempotency-Key', idemKey)
      .send({ listingId, checkIn, checkOut, guestCount: 2 });
    expect(req1a.status).toBe(201);

    const req1b = await guest1
      .post('/api/v1/bookings')
      .set('Idempotency-Key', idemKey)
      .send({ listingId, checkIn, checkOut, guestCount: 2 });
    expect(req1b.status).toBe(200);
    expect(req1b.body.data.id).toBe(req1a.body.data.id);

    // Guest 2 submits overlapping request for same dates (allowed while req1 is still requested)
    const req2 = await guest2
      .post('/api/v1/bookings')
      .send({ listingId, checkIn: futureIsoDate(11), checkOut: futureIsoDate(15), guestCount: 2 });
    expect(req2.status).toBe(201);

    // CONCURRENCY TEST: Host attempts to confirm BOTH overlapping bookings simultaneously
    const [c1, c2] = await Promise.all([
      hostAgent.post(`/api/v1/bookings/${req1a.body.data.id}/confirm`).send({}),
      hostAgent.post(`/api/v1/bookings/${req2.body.data.id}/confirm`).send({}),
    ]);

    const statuses = [c1.status, c2.status].sort();
    expect(statuses).toEqual([200, 409]);

    const confirmedCount = await BookingModel.countDocuments({
      listing: listingId,
      status: 'confirmed',
    });
    expect(confirmedCount).toBe(1);

    // New booking request overlapping the now-confirmed stay must fail with 409 DATE_CONFLICT
    const overlapAttempt = await guest2
      .post('/api/v1/bookings')
      .send({ listingId, checkIn, checkOut, guestCount: 2 });
    expect(overlapAttempt.status).toBe(409);

    // Favorites uniqueness
    const fav1 = await guest1.post(`/api/v1/favorites/${listingId}`);
    expect(fav1.status).toBe(201);
    const fav2 = await guest1.post(`/api/v1/favorites/${listingId}`);
    expect(fav2.status).toBe(200);

    // Review eligibility & uniqueness
    const winnerId = c1.status === 200 ? req1a.body.data.id : req2.body.data.id;
    const winnerAgent = c1.status === 200 ? guest1 : guest2;
    const loserAgent = c1.status === 200 ? guest2 : guest1;

    // Loser without completed stay is denied review
    const deniedRev = await loserAgent
      .post(`/api/v1/listings/${listingId}/reviews`)
      .send({ rating: 5, comment: 'Trying to review without staying here.' });
    expect(deniedRev.status).toBe(403);

    // Complete winner booking -> eligible to submit exactly 1 review
    const comp = await hostAgent.post(`/api/v1/bookings/${winnerId}/complete`);
    expect(comp.status).toBe(200);

    const revOk = await winnerAgent
      .post(`/api/v1/listings/${listingId}/reviews`)
      .send({ rating: 5, comment: 'Spotless villa with calm lawn and punctual host.' });
    expect(revOk.status).toBe(201);

    // Duplicate review prevented
    const revDup = await winnerAgent
      .post(`/api/v1/listings/${listingId}/reviews`)
      .send({ rating: 4, comment: 'Second duplicate review should be rejected.' });
    expect(revDup.status).toBe(409);

    const updatedListing = await ListingModel.findById(listingId).lean();
    expect(updatedListing?.ratingCount).toBe(1);
    expect(updatedListing?.ratingAvg).toBe(5);
  });

  it('enforces MongoDB TTL atomic rate limiter returning HTTP 429 + Retry-After and populates listing embeddings', async () => {
    const seededWithEmbed = await ListingModel.countDocuments({
      isSeed: true,
      embeddingStatus: 'ready',
    });
    expect(seededWithEmbed).toBe(50);

    // Mount a dedicated strict rate-limited route backed by MongoDB RateLimitBucket
    const rlApp = express();
    const tightLimiter = createRateLimiter({
      tier: 'integration_test_tight',
      maxRequests: 2,
      windowSeconds: 60,
      scope: 'ip',
      failClosed: true,
    });
    rlApp.get('/limited', tightLimiter, (_req, res) => {
      res.status(200).json({ ok: true });
    });
    rlApp.use(
      (
        err: { statusCode?: number; code?: string; message?: string },
        _req: express.Request,
        res: express.Response,
        _next: express.NextFunction
      ) => {
        res.status(err.statusCode || 500).json({ error: { code: err.code, message: err.message } });
      }
    );

    const r1 = await request(rlApp).get('/limited');
    const r2 = await request(rlApp).get('/limited');
    const r3 = await request(rlApp).get('/limited');

    expect(r1.status).toBe(200);
    expect(r2.status).toBe(200);
    expect(r3.status).toBe(429);
    expect(r3.headers['retry-after']).toBeDefined();
    expect(r3.body.error.code).toBe('RATE_LIMITED');
  });
});
