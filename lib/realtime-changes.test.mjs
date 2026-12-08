// node --test: realtime changes of an environment (opngw ADR-0170 §7): API calls of the Realtime
// page's actions, the mapping of the stream list, connection paging, apply outcomes and errors.
import assert from "node:assert/strict"
import { test } from "node:test"

import {
  appliedNotice,
  appliedParams,
  CONNECTIONS_LIMIT,
  connectionsPath,
  realtimeApi,
  realtimeCall,
  realtimeFailure,
  realtimeOverview,
  ruleText,
  trailOf,
} from "./realtime-changes.ts"

const base = realtimeApi("t1", "a1", "pr 7")

const stream = (resource, realtime, engine = "postgres") => ({
  resource,
  engine,
  tables: [],
  retention_seconds: 86400,
  status: "active",
  error: null,
  reset_at: null,
  head: null,
  pending: 0,
  oldest_pending_at: null,
  updated_at: null,
  webhooks: [],
  realtime,
})

// Echoes the key and its variables, so assertions see which message was picked.
const t = (key, vars) => (vars ? `${key} ${JSON.stringify(vars)}` : key)

test("the API base names the environment encoded", () => {
  assert.equal(
    base,
    "/tenants/t1/applications/a1/environments/pr%207/realtime/changes"
  )
})

test("every confirmed action calls its endpoint with its method", () => {
  assert.deepEqual(realtimeCall(base, { kind: "rotate" }), {
    path: `${base}/key`,
    method: "POST",
  })
  assert.deepEqual(realtimeCall(base, { kind: "revoke" }), {
    path: `${base}/tokens/revoke`,
    method: "POST",
  })
  assert.deepEqual(realtimeCall(base, { kind: "apply" }), {
    path: `${base}/apply`,
    method: "POST",
  })
  assert.deepEqual(
    realtimeCall(base, { kind: "kick", connection: "c/1" }),
    { path: `${base}/connections/c%2F1`, method: "DELETE" }
  )
})

test("connections are paged by the URL's cursor and trail", () => {
  assert.equal(
    connectionsPath(base),
    `${base}/connections?limit=${CONNECTIONS_LIMIT}`
  )
  assert.equal(
    connectionsPath(base, "abc"),
    `${base}/connections?limit=${CONNECTIONS_LIMIT}&cursor=abc`
  )
  assert.deepEqual(trailOf(undefined), [])
  assert.deepEqual(trailOf("x,,y"), ["x", "y"])
})

test("only streams with realtime are shown, with tables, deletes, rules and totals", () => {
  const overview = realtimeOverview([
    stream("plain", null),
    stream("db", {
      tables: ["todos", "messages"],
      deletes: { todos: "keys", messages: "none" },
      anon: false,
      rules: null,
      status: "active",
      error: null,
      head: "c42",
      connections: 3,
      subscriptions: 5,
    }),
    stream(
      "local",
      {
        tables: [],
        deletes: { notes: "none", items: "keys" },
        anon: true,
        rules: { items: "all", notes: { owner: "user_id" } },
        status: "error",
        error: "boom",
        head: null,
        connections: 1,
        subscriptions: 2,
      },
      "sqlite"
    ),
  ])
  assert.deepEqual(
    overview.streams.map((s) => s.resource),
    ["db", "local"]
  )
  assert.deepEqual(overview.streams[0].tables, [
    { name: "todos", deletes: "keys", rule: null },
    { name: "messages", deletes: "none", rule: null },
  ])
  // Without listed tables, the DELETE map names them, sorted.
  assert.deepEqual(overview.streams[1].tables, [
    { name: "items", deletes: "keys", rule: "all" },
    { name: "notes", deletes: "none", rule: "owner: user_id" },
  ])
  assert.equal(overview.streams[1].anon, true)
  assert.equal(overview.streams[1].error, "boom")
  assert.equal(overview.connections, 4)
  assert.equal(overview.subscriptions, 7)
})

test("no realtime anywhere is the empty state", () => {
  const overview = realtimeOverview([stream("db", null), stream("x")])
  assert.deepEqual(overview, { streams: [], connections: 0, subscriptions: 0 })
})

test("rules read as one line", () => {
  assert.equal(ruleText("all"), "all")
  assert.equal(ruleText({ scope: "todos:read" }), "scope: todos:read")
  assert.equal(ruleText(undefined), null)
})

test("runner_outdated is explained with the server's message", () => {
  const error = {
    status: 409,
    code: "runner_outdated",
    message: "runner r1 (agent 0.1.0) does not report query-claims",
  }
  for (const action of ["apply", "deploy"]) {
    assert.equal(
      realtimeFailure(error, action, t),
      `appRealtime.runnerOutdated ${JSON.stringify({ message: error.message })}`
    )
  }
})

test("other failures: not enabled, a gone connection, API messages, unknown errors", () => {
  assert.equal(
    realtimeFailure(
      { status: 409, code: "realtime_not_enabled", message: "x" },
      "apply",
      t
    ),
    "appRealtime.notEnabledApply"
  )
  assert.equal(
    realtimeFailure(
      { status: 404, code: "not_found", message: "not found" },
      "kick",
      t
    ),
    "appRealtime.connectionGone"
  )
  assert.equal(
    realtimeFailure(
      { status: 403, code: "forbidden", message: "needs config:deploy" },
      "rotate",
      t
    ),
    "needs config:deploy"
  )
  assert.equal(realtimeFailure(null, "revoke", t), "appRealtime.failed")
})

test("an apply's outcome travels in the URL and back", () => {
  const short = appliedParams({
    resources: ["db", "cache"],
    deployment: "d1",
    restart: "short",
    message: "short restart",
  })
  assert.deepEqual(short, { applied: "short", restarted: "db,cache" })
  assert.deepEqual(appliedNotice(short), {
    restart: "short",
    resources: ["db", "cache"],
  })
  const none = appliedParams({
    resources: [],
    deployment: null,
    restart: "none",
    message: "nothing restarts",
  })
  assert.deepEqual(none, { applied: "none" })
  assert.deepEqual(appliedNotice(none), { restart: "none" })
  assert.equal(appliedNotice({}), null)
  assert.equal(appliedNotice({ applied: "bogus" }), null)
})
