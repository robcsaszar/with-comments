export const BACKOFF_CAP_MS = 30_000;

// exported for tests
export function delay(attempt: number): number {
  return Math.min(BACKOFF_CAP_MS, 250 * 2 ** attempt);
}
