import "server-only"

import { percentileMs } from "@/lib/analytics"
import { ApiError, control } from "@/lib/control"
import { now } from "@/lib/logs"
import type {
  Application,
  ApplicationMetrics,
  ManagedRoute,
  Member,
  RequestStats,
  TenantRole,
  TrafficEntry,
} from "@/lib/types"

// Data of an application's overview beyond the application itself: the routes the gateways serve
// for it, the request metrics the gateways count per component (opngw ADR-0158; derived from the
// traffic log of its routes on an older control plane), and who deployed. The tenant overview
// reads the traffic log metrics for all routes (`trafficMetrics` without keys).

const DAY = 86_400_000
/** The traffic API's page limit (ADR-0036). */
const LIMIT = 500
/** Routes read for the metrics; more are left out (one request each). */
const MAX_ROUTES = 8
/** Points of a sparkline over the window. */
const POINTS = 24

/** The gateway's key of a route (`host/prefix`, `*` without a host), as in the traffic log. */
export const routeKey = (r: Pick<ManagedRoute, "host" | "prefix">) =>
  `${r.host ?? "*"}${r.prefix}`

/** Ranges of the overview's request metrics (URL parameter `mrange`) and their steps. */
export const METRIC_RANGES = {
  "1h": { ms: 3_600_000, step: "1m" },
  "24h": { ms: DAY, step: "30m" },
  "7d": { ms: 7 * DAY, step: "6h" },
  "30d": { ms: 30 * DAY, step: "1d" },
} as const

export type MetricRange = keyof typeof METRIC_RANGES

export const isMetricRange = (value: string | undefined): value is MetricRange =>
  value !== undefined && value in METRIC_RANGES

export interface AppMetrics {
  /**
   * Counted by the gateways per component (opngw ADR-0158), or read from the traffic log (older
   * control planes, the tenant overview).
   */
  source: "gateway" | "traffic"
  /** Start of the window the numbers cover (Unix ms). */
  from: number
  to: number
  /** The traffic log returned its limit: the window is shorter than 24 hours. */
  sampled: boolean
  requests: number
  /** Answers with a 5xx status. */
  errors: number
  p95: number | null
  /** Oldest first, `POINTS` equal buckets of the window. */
  series: {
    at: number
    requests: number
    errors: number
    p95: number | null
  }[]
  /** Routes left out of the numbers (more than `MAX_ROUTES`). */
  skipped: number
  /** Only counted by the gateways: */
  environment?: string
  range?: MetricRange
  p50?: number | null
  p99?: number | null
  /** The range per routed component. */
  components?: (RequestStats & { component: string })[]
  /** Every step with its status classes. */
  points?: (RequestStats & { at: string })[]
}

export interface AppOverview {
  /** Routes of this application the gateways serve now, per environment. */
  routes: ManagedRoute[]
  /** Null when there is nothing to measure or the traffic log could not be read. */
  metrics: AppMetrics | null
  /**
   * Why `metrics` is null: the manifest declares no routes (`no_routes`), declares some but the
   * gateways serve none right now (`not_served`), or the traffic log could not be read.
   */
  metricsMissing: "no_routes" | "not_served" | "unavailable" | null
  /** Display names of the tenant's members by user id (who deployed). */
  people: Record<string, string>
}

/** Rethrows a lost session (the page redirects to sign-in); anything else becomes `null`. */
function optional<T>(promise: Promise<T>): Promise<T | null> {
  return promise.catch((error: unknown) => {
    if (error instanceof ApiError && error.status === 401) throw error
    return null
  })
}

/** Request numbers of a set of traffic entries over `[from, to)`. */
function summarize(
  entries: TrafficEntry[],
  from: number,
  to: number
): Omit<AppMetrics, "sampled" | "skipped" | "source"> {
  const size = (to - from) / POINTS
  const buckets = Array.from({ length: POINTS }, (_, i) => ({
    at: from + i * size,
    durations: [] as number[],
    errors: 0,
  }))
  for (const entry of entries) {
    const index = Math.min(
      POINTS - 1,
      Math.floor((Date.parse(entry.at) - from) / size)
    )
    const bucket = buckets[index]
    if (!bucket) continue
    bucket.durations.push(entry.duration_us)
    if (entry.status >= 500) bucket.errors += 1
  }
  return {
    from,
    to,
    requests: entries.length,
    errors: entries.filter((e) => e.status >= 500).length,
    p95: percentileMs(
      entries.map((e) => e.duration_us),
      95
    ),
    series: buckets.map((b) => ({
      at: b.at,
      requests: b.durations.length,
      errors: b.errors,
      p95: percentileMs(b.durations, 95),
    })),
  }
}

/**
 * Requests, server errors and p95 latency over the last 24 hours from the tenant's traffic log:
 * of the given routes, or of the whole tenant without `keys`. The log answers at most `LIMIT`
 * entries per request; when a route reaches it, the window is cut to what every route still
 * covers, so the numbers never mix a full day of one route with a few hours of another.
 */
export async function trafficMetrics(
  tenant: string,
  keys?: string[]
): Promise<AppMetrics | null> {
  const to = now()
  const read: (string | null)[] = keys ? keys.slice(0, MAX_ROUTES) : [null]
  const pages = await Promise.all(
    read.map((key) =>
      optional(
        control<TrafficEntry[]>(
          `/tenants/${tenant}/traffic?${new URLSearchParams({
            ...(key ? { route: key } : {}),
            limit: String(LIMIT),
          })}`
        )
      )
    )
  )
  if (pages.some((p) => p === null)) return null
  let from = to - DAY
  const entries: TrafficEntry[] = []
  pages.forEach((page, i) => {
    const rows = page ?? []
    const key = read[i]
    // The filter is a prefix: keep only this route's own entries.
    entries.push(...(key ? rows.filter((e) => e.route === key) : rows))
    const oldest = rows.at(-1)
    if (rows.length >= LIMIT && oldest) {
      from = Math.max(from, Date.parse(oldest.at))
    }
  })
  const kept = entries.filter((e) => {
    const at = Date.parse(e.at)
    return at >= from && at <= to
  })
  return {
    ...summarize(kept, from, to),
    source: "traffic",
    sampled: from > to - DAY,
    skipped: keys ? keys.length - read.length : 0,
  }
}

/**
 * The requests the gateways counted for the routed components of one environment over `range`
 * (opngw ADR-0158); `null` on a control plane without them or when they cannot be read.
 */
export async function gatewayMetrics(
  tenant: string,
  app: Application,
  environment: string,
  range: MetricRange
): Promise<AppMetrics | null> {
  const to = now()
  const { ms, step } = METRIC_RANGES[range]
  const view = await optional(
    control<ApplicationMetrics>(
      `/tenants/${tenant}/applications/${app.id}/metrics?${new URLSearchParams({
        environment,
        from: String(Math.floor((to - ms) / 1000)),
        to: String(Math.floor(to / 1000)),
        step,
      })}`
    )
  )
  const requests = view?.requests
  if (!requests) return null
  return {
    source: "gateway",
    from: Date.parse(requests.from),
    to: Date.parse(requests.to),
    sampled: false,
    requests: requests.total.requests,
    errors: requests.total.status_5xx,
    p95: requests.total.p95_ms,
    p50: requests.total.p50_ms,
    p99: requests.total.p99_ms,
    series: requests.points.map((p) => ({
      at: Date.parse(p.at),
      requests: p.requests,
      errors: p.status_5xx,
      p95: p.p95_ms,
    })),
    skipped: 0,
    environment,
    range,
    components: requests.components,
    points: requests.points,
  }
}

/**
 * Loads what the overview shows beyond the application and its deployments. The request metrics
 * are of `environment` (default: production, else the first) over `range` (default: 24 hours).
 */
export async function loadOverview(
  tenant: string,
  app: Application,
  choice: { environment?: string; range?: string } = {}
): Promise<AppOverview> {
  const [allRoutes, members] = await Promise.all([
    optional(control<ManagedRoute[]>(`/tenants/${tenant}/managed-routes`)),
    optional(control<Member<TenantRole>[]>(`/tenants/${tenant}/members`)),
  ])
  const routes = (allRoutes ?? []).filter((r) => r.application_id === app.id)
  const keys = [...new Set(routes.map(routeKey))]
  const environment =
    choice.environment && app.environments.includes(choice.environment)
      ? choice.environment
      : app.environments.includes("production")
        ? "production"
        : app.environments[0]
  const range = isMetricRange(choice.range) ? choice.range : "24h"
  const routed = app.components.some((c) => c.routes.length > 0)
  const counted =
    routed && environment
      ? await gatewayMetrics(tenant, app, environment, range)
      : null
  const measured =
    counted ??
    (keys.length > 0 ? await trafficMetrics(tenant, keys) : null)
  if (counted) {
    return {
      routes,
      metrics: counted,
      metricsMissing: null,
      people: Object.fromEntries(
        (members ?? []).map((m) => [m.user.id, m.user.display_name])
      ),
    }
  }
  return {
    routes,
    metrics: measured,
    metricsMissing:
      keys.length > 0
        ? measured
          ? null
          : "unavailable"
        : app.components.some((c) => c.routes.length > 0)
          ? "not_served"
          : "no_routes",
    people: Object.fromEntries(
      (members ?? []).map((m) => [m.user.id, m.user.display_name])
    ),
  }
}
