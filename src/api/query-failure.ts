import { type AppFailure, failureIn } from '@/core/app-error';

/** What is wrong with a query. `null` for no error, and for work that was given up. */
export function queryFailure(error: unknown): AppFailure | null {
  if (error === null || error === undefined) return null;
  try {
    return failureIn(error);
  } catch {
    return null;
  }
}
