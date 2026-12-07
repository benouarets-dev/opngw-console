// node --test: the deletion countdown's formatting (opngw ADR-0164 addendum).
import assert from "node:assert/strict"
import { test } from "node:test"

import {
  localToRfc3339,
  remaining,
  rfc3339ToLocal,
  secondsUntil,
} from "./deletion-view.ts"

test("remaining shows days only from one day on", () => {
  assert.equal(remaining(0), "00:00:00")
  assert.equal(remaining(-5), "00:00:00")
  assert.equal(remaining(3661), "01:01:01")
  assert.equal(remaining(86400 * 3 + 4 * 3600 + 5 * 60 + 6), "3d 04:05:06")
})

test("secondsUntil counts down to the run and stops at zero", () => {
  const at = "2026-12-08T10:00:00Z"
  assert.equal(secondsUntil(at, Date.parse(at) - 90_500), 90)
  assert.equal(secondsUntil(at, Date.parse(at) + 1000), 0)
})

test("local date-time values round-trip to the minute", () => {
  const ms = Date.parse("2026-12-08T10:30:00Z")
  assert.equal(Date.parse(localToRfc3339(rfc3339ToLocal(ms))), ms)
  assert.equal(localToRfc3339(""), "")
  assert.equal(localToRfc3339("nope"), "")
})
