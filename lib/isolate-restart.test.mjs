// node --test: which isolate host restarts the application page shows (opngw ContainerView `restart`).
import assert from "node:assert/strict"
import { test } from "node:test"

import { headlineReason, isolateRestarts } from "./isolate-restart.ts"

const container = (component, replica, restart, current = true) => ({
  component,
  replica,
  state: "healthy",
  current,
  exit_code: null,
  message: null,
  ...(restart ? { restart } : {}),
  updated_at: "2026-12-08T04:25:21.118Z",
})

test("only running containers with a restart count, the newest per component", () => {
  const shown = isolateRestarts({
    containers: [
      container("web", 0, {
        at: "2026-12-08T04:25:07.904Z",
        reason: "memory",
        count: 1,
      }),
      container("web", 1, {
        at: "2026-12-08T04:26:00.000Z",
        reason: "memory",
        count: 2,
      }),
      container("api", 0, null),
      container(
        "old",
        0,
        { at: "2026-12-08T04:00:00.000Z", reason: "crashed", count: 1 },
        false
      ),
      container("cron", 0, {
        at: "2026-12-08T04:10:00.000Z",
        reason: "stalled",
        count: 1,
      }),
    ],
  })
  assert.deepEqual(
    shown.map((s) => [s.component, s.restart.at, s.restart.count]),
    [
      ["cron", "2026-12-08T04:10:00.000Z", 1],
      ["web", "2026-12-08T04:26:00.000Z", 2],
    ]
  )
})

test("no deployment, no containers or no restart shows nothing", () => {
  assert.deepEqual(isolateRestarts(null), [])
  assert.deepEqual(isolateRestarts({ containers: undefined }), [])
  assert.deepEqual(
    isolateRestarts({ containers: [container("web", 0, null)] }),
    []
  )
})

test("the title names memory before stalled before crashed", () => {
  const r = (reason) => ({ restart: { at: "", reason, count: 1 } })
  assert.equal(headlineReason([r("crashed"), r("memory")]), "memory")
  assert.equal(headlineReason([r("crashed"), r("stalled")]), "stalled")
  assert.equal(headlineReason([r("crashed")]), "crashed")
})
