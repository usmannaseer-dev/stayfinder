/**
 * Authentication service implementing bcryptjs hashing, short-lived Access JWTs,
 * and atomic rotating opaque Refresh Tokens with family-wide reuse revocation.
 */
import crypto from 'node:crypto';
import type { PublicUserDto } from '@stayfinder/shared';
import { RefreshTokenModel } from '../models/RefreshToken.model.js';
import type { IUser } from '../models/User.model.js';
import { auditLogRepository } from '../repositories/auditLog.repository.js';
import { userRepository } from '../repositories/user.repository.js';
import {
  ConflictError,
  ForbiddenError,
  UnauthorizedError,
} from '../utils/errors.js';
import { passwordHasher } from '../utils/password.js';
import {
  generateOpaqueRefreshToken,
  hashIp,
  REFRESH_TOKEN_TTL_SECONDS,
  sha256Hex,
  signAccessToken,
} from '../utils/tokens.js';

export function toPublicUser(
  user: Pick<IUser, '_id' | 'name' | 'email' | 'role' | 'avatar' | 'isBlocked' | 'createdAt'>
): PublicUserDto {
  return {
    id: user._id.toString(),
    name: user.name,
    email: user.email,
    role: user.role,
    avatar: user.avatar ?? null,
    isBlocked: user.isBlocked,
    createdAt: new Date(user.createdAt).toISOString(),
  };
}

interface SessionMeta {
  userAgent?: string;
  ip?: string;
  requestId?: string;
}

async function issueSessionTokens(
  user: Pick<IUser, '_id' | 'role'>,
  meta: SessionMeta,
  existingFamilyId?: string
) {
  const familyId = existingFamilyId || crypto.randomUUID();
  const rawRefresh = generateOpaqueRefreshToken();
  const tokenHash = sha256Hex(rawRefresh);
  const accessToken = signAccessToken(user._id.toString(), user.role);

  await RefreshTokenModel.create({
    user: user._id,
    tokenHash,
    familyId,
    userAgent: (meta.userAgent || '').slice(0, 250),
    ipHash: hashIp(meta.ip || 'unknown'),
    expiresAt: new Date(Date.now() + REFRESH_TOKEN_TTL_SECONDS * 1000),
  });

  return { accessToken, refreshToken: rawRefresh, tokenHash, familyId };
}

export const authService = {
  async register(
    input: { name: string; email: string; password: string },
    meta: SessionMeta
  ) {
    const normalizedEmail = input.email.trim().toLowerCase();
    const existing = await userRepository.findByEmail(normalizedEmail);
    if (existing) {
      throw new ConflictError(
        'An account with this email already exists',
        'EMAIL_IN_USE'
      );
    }

    const passwordHash = await passwordHasher.hash(input.password);
    const created = await userRepository.create({
      name: input.name.trim(),
      email: normalizedEmail,
      passwordHash,
      role: 'user',
      isBlocked: false,
      avatar: null,
    });

    const tokens = await issueSessionTokens(created, meta);
    return { user: toPublicUser(created), ...tokens };
  },

  async login(
    input: { email: string; password: string },
    meta: SessionMeta
  ) {
    const normalizedEmail = input.email.trim().toLowerCase();
    const user = await userRepository.findByEmailWithPassword(normalizedEmail);
    if (!user) {
      await passwordHasher.dummyVerify(input.password);
      throw new UnauthorizedError('Invalid email or password', 'INVALID_CREDENTIALS');
    }

    const valid = await passwordHasher.verify(input.password, user.passwordHash);
    if (!valid) {
      throw new UnauthorizedError('Invalid email or password', 'INVALID_CREDENTIALS');
    }

    if (user.isBlocked) {
      throw new ForbiddenError('Your account access has been suspended', 'ACCOUNT_BLOCKED');
    }

    const tokens = await issueSessionTokens(user, meta);
    return { user: toPublicUser(user), ...tokens };
  },

  async refresh(rawRefreshToken: string | undefined, meta: SessionMeta) {
    if (!rawRefreshToken) {
      throw new UnauthorizedError('Refresh session missing', 'REFRESH_MISSING');
    }

    const presentedHash = sha256Hex(rawRefreshToken);
    const stored = await RefreshTokenModel.findOne({ tokenHash: presentedHash }).lean();
    if (!stored) {
      throw new UnauthorizedError('Invalid refresh session', 'REFRESH_INVALID');
    }

    const now = new Date();

    // Reuse detection: if token was already rotated or revoked, revoke entire family immediately
    if (stored.revokedAt !== null || stored.replacedByHash !== null) {
      await RefreshTokenModel.updateMany(
        { familyId: stored.familyId, revokedAt: null },
        { $set: { revokedAt: now, revokedReason: 'reuse_detected' } }
      );
      await auditLogRepository.record({
        actorId: stored.user.toString(),
        actorRole: 'user',
        action: 'auth.refresh.reuse_detected',
        targetType: 'User',
        targetId: stored.user.toString(),
        requestId: meta.requestId,
        metadata: { familyId: stored.familyId },
      });
      throw new UnauthorizedError(
        'Session security alert: please sign in again',
        'REFRESH_REUSE_DETECTED'
      );
    }

    if (stored.expiresAt <= now) {
      throw new UnauthorizedError('Refresh session expired', 'REFRESH_EXPIRED');
    }

    const user = await userRepository.findById(stored.user.toString());
    if (!user) {
      throw new UnauthorizedError('Account not found');
    }
    if (user.isBlocked) {
      await RefreshTokenModel.updateMany(
        { user: user._id, revokedAt: null },
        { $set: { revokedAt: now, revokedReason: 'user_blocked' } }
      );
      throw new ForbiddenError('Your account has been suspended', 'ACCOUNT_BLOCKED');
    }

    const nextRawRefresh = generateOpaqueRefreshToken();
    const nextHash = sha256Hex(nextRawRefresh);

    // Atomic claim prevents parallel double-refresh race condition
    const claimed = await RefreshTokenModel.findOneAndUpdate(
      { _id: stored._id, revokedAt: null, replacedByHash: null },
      {
        $set: {
          revokedAt: now,
          revokedReason: 'rotated',
          replacedByHash: nextHash,
        },
      },
      { returnDocument: 'after' }
    ).lean();

    if (!claimed) {
      await RefreshTokenModel.updateMany(
        { familyId: stored.familyId, revokedAt: null },
        { $set: { revokedAt: now, revokedReason: 'reuse_detected' } }
      );
      throw new UnauthorizedError(
        'Concurrent refresh conflict detected; please sign in again',
        'REFRESH_REUSE_DETECTED'
      );
    }

    await RefreshTokenModel.create({
      user: user._id,
      tokenHash: nextHash,
      familyId: stored.familyId,
      userAgent: (meta.userAgent || '').slice(0, 250),
      ipHash: hashIp(meta.ip || 'unknown'),
      expiresAt: new Date(Date.now() + REFRESH_TOKEN_TTL_SECONDS * 1000),
    });

    const accessToken = signAccessToken(user._id.toString(), user.role);
    return {
      user: toPublicUser(user),
      accessToken,
      refreshToken: nextRawRefresh,
    };
  },

  async logout(rawRefreshToken: string | undefined): Promise<void> {
    if (!rawRefreshToken) return;
    const hash = sha256Hex(rawRefreshToken);
    const stored = await RefreshTokenModel.findOne({ tokenHash: hash }).lean();
    if (!stored) return;
    await RefreshTokenModel.updateMany(
      { familyId: stored.familyId, revokedAt: null },
      { $set: { revokedAt: new Date(), revokedReason: 'logout' } }
    );
  },

  async getMe(userId: string): Promise<PublicUserDto> {
    const user = await userRepository.findById(userId);
    if (!user) throw new UnauthorizedError('Account not found');
    return toPublicUser(user);
  },

  async updateProfile(
    userId: string,
    input: { name?: string; avatar?: string | null }
  ): Promise<PublicUserDto> {
    const update: Record<string, unknown> = {};
    if (input.name !== undefined) update.name = input.name.trim();
    if (input.avatar !== undefined) update.avatar = input.avatar || null;
    const updated = await userRepository.updateById(userId, { $set: update });
    if (!updated) throw new UnauthorizedError('Account not found');
    return toPublicUser(updated);
  },

  async changePassword(
    userId: string,
    input: { currentPassword: string; newPassword: string },
    meta: SessionMeta
  ) {
    const user = await userRepository.findByIdWithPassword(userId);
    if (!user) throw new UnauthorizedError('Account not found');

    const valid = await passwordHasher.verify(input.currentPassword, user.passwordHash);
    if (!valid) {
      throw new UnauthorizedError('Current password is incorrect', 'INVALID_CREDENTIALS');
    }

    user.passwordHash = await passwordHasher.hash(input.newPassword);
    await user.save();

    // Revoke all existing refresh sessions and issue a fresh session for current device
    await RefreshTokenModel.updateMany(
      { user: user._id, revokedAt: null },
      { $set: { revokedAt: new Date(), revokedReason: 'password_changed' } }
    );

    const tokens = await issueSessionTokens(user, meta);
    return { user: toPublicUser(user), ...tokens };
  },
};
