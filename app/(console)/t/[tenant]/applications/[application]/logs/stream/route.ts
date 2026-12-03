import { controlFetch, fromConsole } from "@/lib/control"

import { relayEvents } from "../../events"

/**
 * Live tail of an application's logs (Server-Sent Events): opens the management API's stream with
 * the session and relays it unchanged; the browser cannot reach the control plane itself.
 */
export async function GET(
  request: Request,
  { params }: { params: Promise<{ tenant: string; application: string }> }
) {
  if (!fromConsole(request)) {
    return new Response(null, { status: 403 })
  }
  const { tenant, application } = await params
  const query = new URL(request.url).searchParams
  const search = new URLSearchParams({
    environment: query.get("environment") ?? "",
    component: query.get("component") ?? "",
  })
  const upstream = await controlFetch(
    `/tenants/${encodeURIComponent(tenant)}/applications/${encodeURIComponent(application)}/logs/stream?${search}`,
    { method: "GET", headers: { accept: "text/event-stream" } }
  )
  return relayEvents(upstream)
}
