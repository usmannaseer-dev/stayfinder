/**
 * MongoDB ACID transaction retry helper for transient WriteConflict (112) errors
 * raised during serialized booking creation and confirmation.
 */
import mongoose, { type ClientSession } from 'mongoose';

interface RetryOptions {
  maxRetries?: number;
  baseDelayMs?: number;
}

function isRetryableTransactionError(err: unknown): boolean {
  if (!err || typeof err !== 'object') return false;
  const mongoErr = err as {
    code?: number;
    errorLabels?: string[];
    hasErrorLabel?: (label: string) => boolean;
  };
  if (mongoErr.code === 112) return true; // WriteConflict
  if (typeof mongoErr.hasErrorLabel === 'function') {
    if (
      mongoErr.hasErrorLabel('TransientTransactionError') ||
      mongoErr.hasErrorLabel('UnknownTransactionCommitResult')
    ) {
      return true;
    }
  }
  if (Array.isArray(mongoErr.errorLabels)) {
    return (
      mongoErr.errorLabels.includes('TransientTransactionError') ||
      mongoErr.errorLabels.includes('UnknownTransactionCommitResult')
    );
  }
  return false;
}

function sleep(ms: number): Promise<void> {
  return new Promise((resolve) => setTimeout(resolve, ms));
}

export async function runWithTransactionRetry<T>(
  work: (session: ClientSession) => Promise<T>,
  options: RetryOptions = {}
): Promise<T> {
  const maxRetries = options.maxRetries ?? 5;
  const baseDelayMs = options.baseDelayMs ?? 25;

  let lastError: unknown;
  for (let attempt = 0; attempt <= maxRetries; attempt++) {
    const session = await mongoose.startSession();
    try {
      session.startTransaction({
        readConcern: { level: 'snapshot' },
        writeConcern: { w: 'majority' },
        readPreference: 'primary',
      });
      const result = await work(session);
      await session.commitTransaction();
      return result;
    } catch (err) {
      lastError = err;
      if (session.inTransaction()) {
        await session.abortTransaction().catch(() => {});
      }
      if (attempt < maxRetries && isRetryableTransactionError(err)) {
        const jitter = Math.floor(Math.random() * 20);
        await sleep(baseDelayMs * Math.pow(2, attempt) + jitter);
        continue;
      }
      throw err;
    } finally {
      await session.endSession();
    }
  }

  throw lastError;
}
