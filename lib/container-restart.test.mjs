// node --test: which container restarts and heaps the application page shows (opngw ContainerView
// `restart` and `heap`, deployment warning `isolate_heap_oom`).
import assert from "node:assert/strict"
import { test } from "node:test"

import {
  containerRestarts,
  exitCodeMeaning,
  formatBytes,
  headlineReason,
  heapPercent,
  heapUsage,
  heapWarning,
} from "./container-restart.ts"

const MIB = 1024 ** 2
const container = (component, replica, restart, extra = {}) => ({
  component,
  replica,
  state: "healthy",
  current: true,
  exit_code: null,
  message: null,
  ...(restart ? { restart } : {}),
  updated_at: "2026-12-08T04:25:21.118Z",
  ...extra,
})

test("only running containers with a restart count, the newest per component", () => {
  const shown = containerRestarts({
    containers: [
      container("web", 0, {
        at: "2026-12-08T04:25:07Z",
        reason: "memory",
        count: 1,
      }),
      container("web", 1, {
        at: "2026-12-08T04:26:00Z",
        reason: "memory",
        count: 2,
      }),
      container("api", 0, null),
      container(
        "old",
        0,
        {
          at: "2026-12-08T04:00:00Z",
          reason: "crashed",
          count: 1,
          exit_code: 1,
        },
        { current: false }
      ),
      container("worker", 0, {
        at: "2026-12-08T04:10:00Z",
        reason: "crashed",
        count: 1,
        exit_code: 137,
      }),
    ],
  })
  assert.deepEqual(
    shown.map((r) => [r.component, r.restart.count]),
    [
      ["web", 2],
      ["worker", 1],
    ]
  )
  assert.equal(shown[1].restart.exit_code, 137)
  assert.deepEqual(containerRestarts(null), [])
})

test("the title names memory, then heap, then the process limit", () => {
  const r = (reason) => ({ restart: { at: "x", reason, count: 1 } })
  assert.equal(headlineReason([r("crashed"), r("pids_limit")]), "pids_limit")
  assert.equal(headlineReason([r("heap"), r("pids_limit")]), "heap")
  assert.equal(headlineReason([r("heap"), r("memory")]), "memory")
  assert.equal(headlineReason([r("stalled"), r("crashed")]), "stalled")
})

test("exit codes 137 and 139 are explained", () => {
  assert.equal(exitCodeMeaning(137), "killed")
  assert.equal(exitCodeMeaning(139), "segfault")
  assert.equal(exitCodeMeaning(1), "other")
})

test("heap usage is the largest share per component", () => {
  const usage = heapUsage({
    containers: [
      container("api", 0, null, {
        heap: { used_peak_bytes: 40 * MIB, limit_bytes: 128 * MIB },
      }),
      container("api", 1, null, {
        heap: { used_peak_bytes: 120 * MIB, limit_bytes: 128 * MIB },
      }),
      container("web", 0, null),
    ],
  })
  assert.deepEqual(
    usage.map((u) => [u.component, heapPercent(u.heap)]),
    [["api", 94]]
  )
  assert.equal(
    heapPercent({ used_peak_bytes: 300 * MIB, limit_bytes: 256 * MIB }),
    100
  )
  assert.equal(formatBytes(128 * MIB), "128 MiB")
  assert.equal(formatBytes(1536 * MIB), "1.5 GiB")
})

test("a heap warning names its components and the recommended budget", () => {
  assert.deepEqual(
    heapWarning({
      entries: ["component:api"],
      message: "isolate heap exhausted in api; set resources.memory: 256Mi",
    }),
    { components: ["api"], recommended: "256Mi" }
  )
  assert.deepEqual(
    heapWarning({
      entries: ["component:api"],
      message: "isolate heap exhausted at the largest budget (512Mi)",
    }),
    { components: ["api"], recommended: null }
  )
})
