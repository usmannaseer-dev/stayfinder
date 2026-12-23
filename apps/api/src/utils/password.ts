/**
 * Pure-JS bcryptjs password hashing behind an interface to avoid native ABI drift
 * across Windows local development, GitHub Actions, and Vercel Linux serverless.
 */
import bcrypt from 'bcryptjs';

export interface PasswordHasher {
  hash(plain: string): Promise<string>;
  verify(plain: string, hashed: string): Promise<boolean>;
}

const BCRYPT_ROUNDS = process.env.NODE_ENV === 'test' ? 6 : 12;

/**
 * Constant pre-computed bcrypt hash used when login email does not exist,
 * equalizing response latency to reduce account enumeration signals.
 */
const DUMMY_HASH =
  '$2b$10$N9qo8uLOickgx2ZMRZoMyeIjZAgcfl7p92ldGxad68LJZdL17lhWy';

export class BcryptPasswordHasher implements PasswordHasher {
  async hash(plain: string): Promise<string> {
    return bcrypt.hash(plain, BCRYPT_ROUNDS);
  }

  async verify(plain: string, hashed: string): Promise<boolean> {
    return bcrypt.compare(plain, hashed);
  }

  async dummyVerify(plain: string): Promise<void> {
    await bcrypt.compare(plain, DUMMY_HASH);
  }
}

export const passwordHasher = new BcryptPasswordHasher();
