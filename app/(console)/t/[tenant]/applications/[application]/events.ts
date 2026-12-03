import "server-only"

/**
 * Relays a Server-Sent Events answer of the management API to the browser unchanged. A failed
 * upstream becomes one `error` event, so the EventSource stops instead of reconnecting.
 */
export async function relayEvents(upstream: Response): Promise<Response> {
  const headers = {
    "content-type": "text/event-stream",
    "cache-control": "no-store",
    "x-content-type-options": "nosniff",
  }
  if (!upstream.ok || !upstream.body) {
    const data = await upstream.json().catch(() => null)
    const message = String(
      data?.message || upstream.statusText || "The stream is not available."
    ).replace(/\r?\n/g, " ")
    return new Response(`event: error\ndata: ${message}\n\n`, { headers })
  }
  return new Response(upstream.body, { headers })
}
