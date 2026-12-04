// Paths of the KV browser (ADR-0090): the management API's and the console page's.

/** `…/environments/{env}/kv` of the management API. */
export const kvApi = (tenant: string, id: string, environment: string) =>
  `/tenants/${tenant}/applications/${id}/environments/${encodeURIComponent(environment)}/kv`

/** The API path of a value; the key is the rest of the path, percent-encoded as a whole. */
export const valueApi = (
  tenant: string,
  id: string,
  environment: string,
  namespace: string,
  key: string
) =>
  `${kvApi(tenant, id, environment)}/${encodeURIComponent(namespace)}/values/${encodeURIComponent(key)}`

/** The console page (`env`, `ns`, `key`, `prefix`, `cursor`, `trail`; empty ones are left out). */
export const kvPage = (
  tenant: string,
  id: string,
  params: Record<string, string | undefined> = {}
) => {
  const query = new URLSearchParams()
  for (const [k, v] of Object.entries(params)) if (v) query.set(k, v)
  const s = query.toString()
  return `/t/${tenant}/applications/${id}/kv${s ? `?${s}` : ""}`
}
