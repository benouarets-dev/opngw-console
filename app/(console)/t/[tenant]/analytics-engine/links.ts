import type { AnalyticsEngineWriter } from "@/lib/types"

/** The starting query of a dataset: its newest data points. */
export function exampleSql(dataset: string): string {
  return `SELECT timestamp, index1, blob1, double1 FROM ${dataset} ORDER BY timestamp DESC LIMIT 50`
}

/** The dataset's page. */
export function datasetHref(tenant: string, dataset: string): string {
  return `/t/${tenant}/analytics-engine/datasets/${encodeURIComponent(dataset)}`
}

/** The SQL page with a statement in the URL (the dataset's example by default). */
export function sqlHref(
  tenant: string,
  dataset?: string,
  sql?: string
): string {
  const q = sql ?? (dataset ? exampleSql(dataset) : "")
  return q
    ? `/t/${tenant}/analytics-engine/sql?${new URLSearchParams({ q })}`
    : `/t/${tenant}/analytics-engine/sql`
}

/** "application / environment (resource)". */
export function writerLabel(w: AnalyticsEngineWriter): string {
  return `${w.application} / ${w.environment} (${w.resource})`
}
