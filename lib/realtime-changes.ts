import type {
  ChangeStream,
  RealtimeApplied,
  RealtimeChanges,
  RealtimeRule,
} from "./types"

// Realtime changes of an environment (opngw ADR-0170 §7): the management API's paths, the calls of
// the Realtime page's actions, the mapping of the stream list to what the page shows and the
// messages of the errors it explains. Pure, so `node --test` covers it without Next.

/** Connections per page of the Realtime page. */
export const CONNECTIONS_LIMIT = 25

/** `…/environments/{env}/realtime/changes` of the management API. */
export const realtimeApi = (tenant: string, id: string, environment: string) =>
  `/tenants/${tenant}/applications/${id}/environments/${encodeURIComponent(environment)}/realtime/changes`

/** What the Realtime page's actions do. */
export type RealtimeAction =
  | { kind: "rotate" }
  | { kind: "revoke" }
  | { kind: "apply" }
  | { kind: "kick"; connection: string }

/** The management API call of an action. */
export function realtimeCall(
  base: string,
  action: RealtimeAction
): { path: string; method: "POST" | "DELETE" } {
  switch (action.kind) {
    case "rotate":
      return { path: `${base}/key`, method: "POST" }
    case "revoke":
      return { path: `${base}/tokens/revoke`, method: "POST" }
    case "apply":
      return { path: `${base}/apply`, method: "POST" }
    case "kick":
      return {
        path: `${base}/connections/${encodeURIComponent(action.connection)}`,
        method: "DELETE",
      }
  }
}

/** A page of the connections list: `c` is the cursor of the page in the URL. */
export function connectionsPath(base: string, cursor?: string) {
  const search = new URLSearchParams({ limit: String(CONNECTIONS_LIMIT) })
  if (cursor) search.set("cursor", cursor)
  return `${base}/connections?${search}`
}

/** The cursors of earlier pages, as the URL's `t` carries them. */
export const trailOf = (value: string | undefined) =>
  (value ?? "").split(",").filter(Boolean)

/** One table a stream pushes to browsers. */
export interface RealtimeTable {
  name: string
  /** `keys` or `none`. */
  deletes: string
  /** A SQLite table's rule as text (`all`, `owner: user_id`, `scope: todos:read`); null without. */
  rule: string | null
}

/** A stream with realtime changes, as the page shows it. */
export interface RealtimeStream {
  resource: string
  engine: ChangeStream["engine"]
  status: RealtimeChanges["status"]
  error: string | null
  head: string | null
  anon: boolean
  connections: number
  subscriptions: number
  tables: RealtimeTable[]
}

/** A rule as one line of text. */
export function ruleText(rule: RealtimeRule | undefined | null): string | null {
  if (!rule) return null
  if (rule === "all") return "all"
  if ("owner" in rule) return `owner: ${rule.owner}`
  if ("scope" in rule) return `scope: ${rule.scope}`
  return null
}

/**
 * The streams that enable realtime changes with their tables (every listed table, then tables
 * only the DELETE map names, sorted) and the totals of their connections and subscriptions.
 */
export function realtimeOverview(streams: ChangeStream[]): {
  streams: RealtimeStream[]
  connections: number
  subscriptions: number
} {
  const shown = streams.flatMap((s): RealtimeStream[] => {
    const r = s.realtime
    if (!r) return []
    const names = [
      ...r.tables,
      ...Object.keys(r.deletes ?? {})
        .filter((t) => !r.tables.includes(t))
        .sort(),
    ]
    return [
      {
        resource: s.resource,
        engine: s.engine,
        status: r.status,
        error: r.error,
        head: r.head,
        anon: r.anon,
        connections: r.connections,
        subscriptions: r.subscriptions,
        tables: names.map((name) => ({
          name,
          deletes: r.deletes?.[name] ?? "none",
          rule: ruleText(r.rules?.[name]),
        })),
      },
    ]
  })
  return {
    streams: shown,
    connections: shown.reduce((sum, s) => sum + s.connections, 0),
    subscriptions: shown.reduce((sum, s) => sum + s.subscriptions, 0),
  }
}

/** The parts of an API error the messages need (the console's `ApiError`). */
export interface RealtimeFailure {
  status: number
  code: string
  message: string
}

/**
 * The message of a failed action: a runner without `query-claims` (`409 runner_outdated`, also
 * from a deployment) and a live deployment without realtime are explained; a kicked connection
 * that is gone already says so; other API errors keep their message. `null`: not an API error.
 */
export function realtimeFailure(
  error: RealtimeFailure | null,
  action: RealtimeAction["kind"] | "deploy",
  t: (key: RealtimeMessage, vars?: Record<string, string>) => string
): string {
  if (!error) return t("appRealtime.failed")
  if (error.status === 409 && error.code === "runner_outdated")
    return t("appRealtime.runnerOutdated", { message: error.message })
  if (error.status === 409 && error.code === "realtime_not_enabled")
    return t("appRealtime.notEnabledApply")
  if (action === "kick" && error.status === 404)
    return t("appRealtime.connectionGone")
  return error.message
}

/** The messages `realtimeFailure` and `appliedNotice` use. */
export type RealtimeMessage =
  | "appRealtime.failed"
  | "appRealtime.runnerOutdated"
  | "appRealtime.notEnabledApply"
  | "appRealtime.connectionGone"

/** The URL parameters the Realtime page shows an apply's outcome from. */
export function appliedParams(result: RealtimeApplied): {
  applied: "short" | "none"
  restarted?: string
} {
  return result.restart === "short" && result.resources.length > 0
    ? { applied: "short", restarted: result.resources.join(",") }
    : { applied: "none" }
}

/** An apply's outcome from the URL: a short restart of resources, nothing to restart, or none. */
export function appliedNotice(query: {
  applied?: string
  restarted?: string
}): { restart: "short"; resources: string[] } | { restart: "none" } | null {
  if (query.applied === "short")
    return { restart: "short", resources: trailOf(query.restarted) }
  if (query.applied === "none") return { restart: "none" }
  return null
}
