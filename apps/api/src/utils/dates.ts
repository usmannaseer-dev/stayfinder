/**
 * UTC midnight date helpers for half-open [checkIn, checkOut) booking intervals.
 */
import { ValidationError } from './errors.js';

const MS_PER_DAY = 24 * 60 * 60 * 1000;

export function parseUtcMidnight(isoDate: string): Date {
  const match = /^(\d{4})-(\d{2})-(\d{2})$/.exec(isoDate);
  if (!match) {
    throw new ValidationError('Invalid date format; expected YYYY-MM-DD');
  }
  const year = Number(match[1]);
  const month = Number(match[2]);
  const day = Number(match[3]);
  const date = new Date(Date.UTC(year, month - 1, day, 0, 0, 0, 0));
  if (
    date.getUTCFullYear() !== year ||
    date.getUTCMonth() !== month - 1 ||
    date.getUTCDate() !== day
  ) {
    throw new ValidationError('Invalid calendar date');
  }
  return date;
}

export function todayUtcMidnight(): Date {
  const now = new Date();
  return new Date(
    Date.UTC(now.getUTCFullYear(), now.getUTCMonth(), now.getUTCDate(), 0, 0, 0, 0)
  );
}

export function computeNights(checkIn: Date, checkOut: Date): number {
  const diff = Math.round((checkOut.getTime() - checkIn.getTime()) / MS_PER_DAY);
  if (diff < 1) {
    throw new ValidationError('Check-out date must be at least 1 night after check-in');
  }
  if (diff > 90) {
    throw new ValidationError('Bookings cannot exceed 90 consecutive nights');
  }
  return diff;
}

export function toIsoDate(date: Date): string {
  return date.toISOString().slice(0, 10);
}

export function utcDateKey(date = new Date()): string {
  return date.toISOString().slice(0, 10);
}

export function nextUtcMidnightIso(date = new Date()): string {
  const next = new Date(
    Date.UTC(date.getUTCFullYear(), date.getUTCMonth(), date.getUTCDate() + 1, 0, 0, 0, 0)
  );
  return next.toISOString();
}
