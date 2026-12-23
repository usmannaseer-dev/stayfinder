/**
 * StorageProvider abstraction keeping image storage decoupled from Cloudinary.
 * Starts with local licensed demo assets (`STORAGE_PROVIDER=local`); Cloudinary signed uploads
 * remain disabled (501) unless explicitly verified and enabled via env.
 */
import crypto from 'node:crypto';
import { getEnv } from '../config/env.js';
import { AppError, ValidationError } from '../utils/errors.js';

export interface UploadSignatureResult {
  provider: 'cloudinary';
  cloudName: string;
  apiKey: string;
  timestamp: number;
  folder: string;
  signature: string;
  maxFileSize: number;
  allowedFormats: string[];
}

export interface StorageProvider {
  readonly id: 'local' | 'cloudinary';
  getPublicUrl(pathOrId: string): string;
  createSignedUpload(userId: string, mimeType: string, fileSize: number): UploadSignatureResult;
  deleteAsset(publicId: string): Promise<void>;
}

const ALLOWED_MIMES = new Set(['image/jpeg', 'image/png', 'image/webp']);
const MAX_UPLOAD_BYTES = 5 * 1024 * 1024; // 5 MB

class LocalStorageProvider implements StorageProvider {
  readonly id = 'local' as const;

  getPublicUrl(pathOrId: string): string {
    return pathOrId.startsWith('/') ? pathOrId : `/images/listings/${pathOrId}`;
  }

  createSignedUpload(): UploadSignatureResult {
    throw new AppError(
      'UPLOADS_DISABLED',
      501,
      'Remote image uploads are disabled. StayFinder currently uses local licensed demo assets.'
    );
  }

  async deleteAsset(): Promise<void> {
    // Local demo assets are static read-only files under apps/web/public/images/listings/
  }
}

class CloudinaryStorageProvider implements StorageProvider {
  readonly id = 'cloudinary' as const;

  getPublicUrl(pathOrId: string): string {
    if (pathOrId.startsWith('https://res.cloudinary.com/')) return pathOrId;
    const cloud = getEnv().CLOUDINARY_CLOUD_NAME;
    return `https://res.cloudinary.com/${cloud}/image/upload/${pathOrId}`;
  }

  createSignedUpload(
    userId: string,
    mimeType: string,
    fileSize: number
  ): UploadSignatureResult {
    const env = getEnv();
    if (!env.CLOUDINARY_CLOUD_NAME || !env.CLOUDINARY_API_KEY || !env.CLOUDINARY_API_SECRET) {
      throw new AppError('UPLOADS_MISCONFIGURED', 501, 'Cloudinary credentials are not configured');
    }
    if (!ALLOWED_MIMES.has(mimeType)) {
      throw new ValidationError('Only JPEG, PNG, and WebP images are supported');
    }
    if (fileSize <= 0 || fileSize > MAX_UPLOAD_BYTES) {
      throw new ValidationError('Image file size must be between 1 byte and 5 MB');
    }

    const timestamp = Math.floor(Date.now() / 1000);
    const folder = `stayfinder/listings/${userId}`;
    const allowedFormats = ['jpg', 'jpeg', 'png', 'webp'];
    const paramsToSign = `allowed_formats=${allowedFormats.join(',')}&folder=${folder}&timestamp=${timestamp}`;
    const signature = crypto
      .createHash('sha1')
      .update(`${paramsToSign}${env.CLOUDINARY_API_SECRET}`)
      .digest('hex');

    return {
      provider: 'cloudinary',
      cloudName: env.CLOUDINARY_CLOUD_NAME,
      apiKey: env.CLOUDINARY_API_KEY,
      timestamp,
      folder,
      signature,
      maxFileSize: MAX_UPLOAD_BYTES,
      allowedFormats,
    };
  }

  async deleteAsset(): Promise<void> {
    // Extension point for authenticated Cloudinary destroy API when enabled
  }
}

export function getStorageProvider(): StorageProvider {
  return getEnv().STORAGE_PROVIDER === 'cloudinary'
    ? new CloudinaryStorageProvider()
    : new LocalStorageProvider();
}
