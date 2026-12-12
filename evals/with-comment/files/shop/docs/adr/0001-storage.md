# 0001 Storage

Decisions about how the shop talks to the object store.

## Decisions

### `src/storage.ts`

- `putPart` sends each part with `PUT` to the part's own URL and reads the `etag` response header, because the store returns no body for a part and the commit call needs every etag.
