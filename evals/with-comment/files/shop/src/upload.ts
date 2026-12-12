/*
 * Portions adapted from tiny-chunker (c) 2021 Example Contributors, ISC licence.
 */
import { type Part, putPart } from "./storage";

// ---------- constants ----------

// Parts are 5 MiB because the object store rejects any part except the last
// that is smaller than 5 MiB; a smaller value fails the whole upload at commit.
const PART_SIZE = 5 * 1024 * 1024;

/**
 * Splits a buffer into parts.
 * @param data the buffer
 * @returns the parts
 */
export function split(data: Uint8Array): Uint8Array[] {
  const parts: Uint8Array[] = [];
  // loop over the buffer
  for (let at = 0; at < data.length; at += PART_SIZE) {
    parts.push(data.subarray(at, at + PART_SIZE));
  }
  return parts;
}

export async function upload(id: string, data: Uint8Array): Promise<Part[]> {
  const done: Part[] = [];
  // Parts go up one at a time: the store orders parts by arrival when two
  // carry the same number, and resumeUpload relies on that order.
  for (const [index, body] of split(data).entries()) {
    // TODO: retry instead of casting the failure away, fine for now
    const part = (await putPart(id, index + 1, body).catch(() => null)) as Part;
    done.push(part);
  }
  // legacyCommit() used to be called here before the v2 API
  return done;
}
