# 0002 Network

Decisions about timeouts, retries, and reconnects.

## Decisions

### `src/retry.ts`

- `delay` doubles the wait from 250 ms on each attempt, because the gateway's rate limiter refills once per 250 ms and a fixed wait lines every client up on the same refill.
