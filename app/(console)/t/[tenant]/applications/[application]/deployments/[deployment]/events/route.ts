import { controlFetch, fromConsole } from "@/lib/control"

import { relayEvents } from "../../../events"

/**
 * Progress of a deployment (Server-Sent Events): its status, containers and build logs whenever
 * they change, relayed from the management API until it is finished.
 */
export async function GET(
  request: Request,
  {
    params,
  }: {
    params: Promise<{ tenant: string; application: string; deployment: string }>
  }
) {
  if (!fromConsole(request)) {
    return new Response(null, { status: 403 })
  }
  const { tenant, application, deployment } = await params
  const upstream = await controlFetch(
    `/tenants/${encodeURIComponent(tenant)}/applications/${encodeURIComponent(application)}/deployments/${encodeURIComponent(deployment)}/events`,
    { method: "GET", headers: { accept: "text/event-stream" } }
  )
  return relayEvents(upstream)
}
