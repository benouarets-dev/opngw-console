// Paths of the browser sessions page (ADR-0130 Live View): the management API's and the console's.

/** `…/environments/{env}/browser/sessions` of the management API. */
export const sessionsApi = (tenant: string, id: string, environment: string) =>
  `/tenants/${tenant}/applications/${id}/environments/${encodeURIComponent(environment)}/browser/sessions`

/** The browser sessions page; `view` and `mode` open the Live View panel. */
export const sessionsPage = (
  tenant: string,
  id: string,
  environment: string,
  params: { view?: string; mode?: "view" | "interactive" } = {}
) => {
  const query = new URLSearchParams({ env: environment })
  if (params.view) query.set("view", params.view)
  if (params.mode === "interactive") query.set("mode", "interactive")
  return `/t/${tenant}/applications/${id}/browser?${query}`
}
