import { controlFetch, fromConsole } from "@/lib/control"

/**
 * The OpenAPI document of an `api` component as deployed in an environment (ADR-0082). The
 * browser cannot reach the management API, so the console fetches it with the session and relays
 * the JSON.
 */
export async function GET(
  request: Request,
  {
    params,
  }: {
    params: Promise<{
      tenant: string
      application: string
      environment: string
      component: string
    }>
  }
) {
  if (!fromConsole(request)) {
    return new Response(null, { status: 403 })
  }
  const { tenant, application, environment, component } = await params
  const response = await controlFetch(
    `/tenants/${encodeURIComponent(tenant)}/applications/${encodeURIComponent(application)}/environments/${encodeURIComponent(environment)}/openapi/${encodeURIComponent(component)}`,
    { method: "GET", headers: { accept: "application/json" } }
  )
  if (!response.ok) {
    return new Response(null, {
      status: response.status < 500 ? response.status : 502,
    })
  }
  const file = `${environment}-${component}-openapi.json`.replace(
    /[^\w.-]/g,
    "_"
  )
  return new Response(response.body, {
    headers: {
      "content-type": "application/json; charset=utf-8",
      "content-disposition": `inline; filename="${file}"`,
      "cache-control": "no-store",
      "x-content-type-options": "nosniff",
    },
  })
}
