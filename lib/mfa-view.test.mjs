// node --test: the sign-in approval page's request states (opngw ADR-0163 §5).
import assert from "node:assert/strict"
import { test } from "node:test"

import {
  countdown,
  handoffOpenedKey,
  handoffOrder,
  isMobileAgent,
  requestView,
} from "./mfa-view.ts"

const base = {
  state: "challenge",
  enrolled: true,
  challenge: null,
  retry_after: null,
}

test("at the rate limit only the countdown shows, not 'no request yet'", () => {
  assert.deepEqual(requestView({ ...base, retry_after: 125 }), {
    kind: "retry",
    seconds: 125,
  })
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
  assert.deepEqual(requestView({ ...base, state: "enroll" }), {
    kind: "ask",
    reason: "first",
  })
})

test("a pending request waits; denied and enrolling without an app ask nothing", () => {
  assert.deepEqual(
    requestView({ ...base, challenge: { status: "pending" }, retry_after: 40 }),
    {
      kind: "waiting",
    }
  )
  assert.deepEqual(requestView({ ...base, state: "denied" }), { kind: "none" })
  assert.deepEqual(requestView({ ...base, state: "enroll", enrolled: false }), {
    kind: "none",
  })
})

test("the countdown is m:ss", () => {
  assert.equal(countdown(600), "10:00")
  assert.equal(countdown(65), "1:05")
  assert.equal(countdown(0.2), "0:01")
  assert.equal(countdown(-4), "0:00")
})

test("same-device approval only on phone and tablet browsers", () => {
  const iphone =
    "Mozilla/5.0 (iPhone; CPU iPhone OS 18_0 like Mac OS X) AppleWebKit/605.1.15 (KHTML, like Gecko) Version/18.0 Mobile/15E148 Safari/604.1"
  const android =
    "Mozilla/5.0 (Linux; Android 15; Pixel 9) AppleWebKit/537.36 (KHTML, like Gecko) Chrome/131.0 Mobile Safari/537.36"
  const mac =
    "Mozilla/5.0 (Macintosh; Intel Mac OS X 10_15_7) AppleWebKit/605.1.15 (KHTML, like Gecko) Version/18.0 Safari/605.1.15"
  assert.equal(isMobileAgent(iphone), true)
  assert.equal(isMobileAgent(android), true)
  assert.equal(isMobileAgent(mac), false)
  assert.equal(isMobileAgent(null), false)
  assert.equal(isMobileAgent(""), false)
})

test("the page opens each challenge's link at most once", () => {
  assert.equal(handoffOpenedKey("abc"), "opngw.mfa.handoff.abc")
  assert.notEqual(handoffOpenedKey("abc"), handoffOpenedKey("abd"))
})

test("the link opens the most recently used app first, else the opngw app", () => {
  assert.deepEqual(handoffOrder(["authenticator", "app"]), [
    "authenticator",
    "app",
  ])
  assert.deepEqual(handoffOrder(["authenticator"]), ["authenticator", "app"])
  assert.deepEqual(handoffOrder(["app", "authenticator"]), [
    "app",
    "authenticator",
  ])
  assert.deepEqual(handoffOrder([]), ["app", "authenticator"])
  assert.deepEqual(handoffOrder(undefined), ["app", "authenticator"])
})
