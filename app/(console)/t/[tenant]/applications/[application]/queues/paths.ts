// Paths of the queue pages (ADR-0090): the management API's and the console's.

/** `…/environments/{env}/queues` of the management API. */
export const queuesApi = (tenant: string, id: string, environment: string) =>
  `/tenants/${tenant}/applications/${id}/environments/${encodeURIComponent(environment)}/queues`

/** The queues of an environment in the console. */
export const queuesPage = (tenant: string, id: string, environment?: string) =>
  `/t/${tenant}/applications/${id}/queues${environment ? `?${new URLSearchParams({ env: environment })}` : ""}`

/** One queue in the console. */
export const queuePage = (
  tenant: string,
  id: string,
  environment: string,
  queue: string
) =>
  `/t/${tenant}/applications/${id}/queues/${encodeURIComponent(environment)}/${encodeURIComponent(queue)}`

/** A duration in seconds in its largest whole unit (12 h, 4 d, 30 s). */
export function seconds(locale: string, value: number): string {
  const units: [Intl.NumberFormatOptions["unit"], number][] = [
    ["day", 86400],
    ["hour", 3600],
    ["minute", 60],
  ]
  for (const [unit, size] of units) {
    if (value >= size && value % size === 0) {
      return new Intl.NumberFormat(locale, {
        style: "unit",
        unit,
        unitDisplay: "narrow",
      }).format(value / size)
    }
  }
  return new Intl.NumberFormat(locale, {
    style: "unit",
    unit: "second",
    unitDisplay: "narrow",
  }).format(value)
}
