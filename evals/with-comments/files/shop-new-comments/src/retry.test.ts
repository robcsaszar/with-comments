import assert from "node:assert/strict";
import { test } from "node:test";
import { BACKOFF_CAP_MS, delay } from "./retry";

test("delay doubles from 250 ms", () => {
  assert.equal(delay(0), 250);
  assert.equal(delay(3), 2000);
});

test("delay stops at the cap", () => {
  assert.equal(delay(20), BACKOFF_CAP_MS);
});
