import crypto from 'node:crypto';

export function slugifyTitle(title: string, suffix?: string): string {
  const base = title
    .toLowerCase()
    .replace(/[^a-z0-9]+/g, '-')
    .replace(/^-+|-+$/g, '')
    .slice(0, 64);
  const token = suffix ?? crypto.randomBytes(3).toString('hex');
  return `${base || 'stay'}-${token}`;
}
