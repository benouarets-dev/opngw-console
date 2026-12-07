// node --test: the sign-in approval page's request states (opngw ADR-0163 §5).
import assert from "node:assert/strict"
import { test } from "node:test"

import { countdown, requestView } from "./mfa-view.ts"

const base = { state: "challenge", enrolled: true, challenge: null, retry_after: null }

test("at the rate limit only the countdown shows, not 'no request yet'", () => {
  assert.deepEqual(requestView({ ...base, retry_after: 125 }), { kind: "retry", seconds: 125 })
  assert.deepEqual(
    requestView({ ...base, challenge: { status: "expired" }, retry_after: 3 }),
    { kind: "retry", seconds: 3 }
  )
  assert.deepEqual(requestView({ ...base, state: "enroll", retry_after: 9 }), {
    kind: "retry",
    seconds: 9,
  })
})

test("below the limit a request can be sent", () => {
  assert.deepEqual(requestView(base), { kind: "ask", reason: "none" })
  assert.deepEqual(requestView({ ...base, challenge: { status: "expired" } }), {
    kind: "ask",
    reason: "expired",
  })
  assert.deepEqual(requestView({ ...base, state: "enroll" }), { kind: "ask", reason: "first" })
})

test("a pending request waits; denied and enrolling without an app ask nothing", () => {
  assert.deepEqual(requestView({ ...base, challenge: { status: "pending" }, retry_after: 40 }), {
    kind: "waiting",
  })
  assert.deepEqual(requestView({ ...base, state: "denied" }), { kind: "none" })
  assert.deepEqual(requestView({ ...base, state: "enroll", enrolled: false }), { kind: "none" })
})

test("the countdown is m:ss", () => {
  assert.equal(countdown(600), "10:00")
  assert.equal(countdown(65), "1:05")
  assert.equal(countdown(0.2), "0:01")
  assert.equal(countdown(-4), "0:00")
})
