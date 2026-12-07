import "server-only"

import { redirect } from "next/navigation"

import { controlFetch } from "@/lib/control"
import type { AnalyticsEngineJson } from "@/lib/types"

/** Rows per page of an SQL result without its own LIMIT. */
export const SQL_PAGE_SIZE = 100

/** The answer of the Analytics Engine SQL API (opngw ADR-0140). */
export type AnalyticsEngineAnswer =
  /** `FORMAT JSON` (the default). */
  | { kind: "json"; result: AnalyticsEngineJson; rowsBeforeLimit?: number }
  /** Other formats (JSONEachRow, TabSeparated) as the API wrote them. */
  | { kind: "text"; text: string }
  /** The API's plain-text error, e.g. `unknown column foo at position 8`. */
  | { kind: "error"; status: number; message: string }

/** Whether the statement pages itself; the API then ignores `page` and `per_page`. */
export function hasOwnLimit(sql: string): boolean {
  return /\b(limit|offset)\b/i.test(sql)
}

/**
 * Runs one statement of Cloudflare's SQL subset against the tenant's datasets as the signed-in
 * user; `page` and `per_page` apply when the statement has no LIMIT or OFFSET.
 */
export async function queryAnalyticsEngine(
  tenant: string,
  sql: string,
  page: number,
  perPage = SQL_PAGE_SIZE
): Promise<AnalyticsEngineAnswer> {
  const response = await controlFetch(
    `/tenants/${encodeURIComponent(tenant)}/analytics_engine/sql?page=${page}&per_page=${perPage}`,
    {
      method: "POST",
      headers: { "content-type": "text/plain", accept: "application/json" },
      body: sql,
    }
  )
  if (response.status === 401) redirect("/login")
  const text = await response.text()
  if (!response.ok) {
    return {
      kind: "error",
      status: response.status,
      message: errorText(text) || response.statusText,
    }
  }
  if (!(response.headers.get("content-type") ?? "").includes("json")) {
    return { kind: "text", text }
  }
  try {
    const result = JSON.parse(text) as AnalyticsEngineJson
    if (!Array.isArray(result.meta) || !Array.isArray(result.data)) {
      return { kind: "text", text }
    }
    const header = Number(response.headers.get("x-opngw-rows-before-limit"))
    const rowsBeforeLimit =
      result.rows_before_limit_at_least ??
      (Number.isFinite(header) && header > 0 ? header : undefined)
    return { kind: "json", result, rowsBeforeLimit }
  } catch {
    // JSONEachRow is JSON per line, not one document.
    return { kind: "text", text }
  }
}

/** The error's text; a JSON error envelope of the management API gives its message. */
function errorText(body: string): string {
  try {
    const data = JSON.parse(body) as { message?: unknown }
    if (typeof data?.message === "string") return data.message
  } catch {
    // Plain text, as the SQL API answers.
  }
  return body.trim()
}
