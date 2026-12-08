// Paths of the change stream pages (opngw ADR-0128): the management API's and the console's.

/** `…/environments/{env}/changes` of the management API. */
export const changesApi = (tenant: string, id: string, environment: string) =>
  `/tenants/${tenant}/applications/${id}/environments/${encodeURIComponent(environment)}/changes`

/** A webhook of a stream in the management API. */
export const webhookApi = (
  tenant: string,
  id: string,
  environment: string,
  resource: string,
  webhook: string
) =>
  `${changesApi(tenant, id, environment)}/${encodeURIComponent(resource)}/webhooks/${encodeURIComponent(webhook)}`

/** The Changes page (live tail) of a stream. */
export const changesPage = (
  tenant: string,
  id: string,
  environment: string,
  resource?: string
) => {
  const query = new URLSearchParams({ env: environment })
  if (resource) query.set("resource", resource)
  return `/t/${tenant}/applications/${id}/changes?${query}`
}

/** The database webhooks page; `webhook` (`<resource>/<name>`) opens its delivery log. */
export const webhooksPage = (
  tenant: string,
  id: string,
  environment: string,
  params: { webhook?: string; c?: string; t?: string } = {}
) => {
  const query = new URLSearchParams({ env: environment })
  for (const [key, value] of Object.entries(params))
    if (value) query.set(key, value)
  return `/t/${tenant}/applications/${id}/changes/webhooks?${query}`
}

/** The Realtime page of an environment (opngw ADR-0170 §7); `c`/`t` page its connections. */
export const realtimePage = (
  tenant: string,
  id: string,
  environment: string,
  params: { c?: string; t?: string; applied?: string; restarted?: string } = {}
) => {
  const query = new URLSearchParams({ env: environment })
  for (const [key, value] of Object.entries(params))
    if (value) query.set(key, value)
  return `/t/${tenant}/applications/${id}/changes/realtime?${query}`
}
