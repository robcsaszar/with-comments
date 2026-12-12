// The cap used to be 60 s. It dropped to 30 s after the gateway started closing
// idle connections at 35 s: a longer wait reconnects from cold every time.
export const BACKOFF_CAP_MS = 30_000;

// exported for tests
export function delay(attempt: number): number {
  // no jitter for now: Math.random made retry.test.ts flaky, revisit later
  return Math.min(BACKOFF_CAP_MS, 250 * 2 ** attempt);
}
