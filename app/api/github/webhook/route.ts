// Webhook deliveries of the GitHub App (ADR-0059): the body is passed to opngw-control unchanged,
// which checks the signature. The control plane's API is not public; this is its only way in.

const CONTROL_URL = process.env.OPNGW_CONTROL_URL ?? "http://127.0.0.1:8080"
const MAX_BYTES = 5 * 1024 * 1024
const FORWARDED = ["x-github-event", "x-github-delivery", "x-hub-signature-256"]

export async function POST(request: Request) {
  const body = await request.arrayBuffer()
  if (body.byteLength > MAX_BYTES) return new Response(null, { status: 413 })
  const headers: Record<string, string> = { "content-type": "application/json" }
  for (const name of FORWARDED) {
    const value = request.headers.get(name)
    if (value) headers[name] = value
  }
  const response = await fetch(`${CONTROL_URL}/api/v1/github/webhook`, {
    method: "POST",
    headers,
    body,
    cache: "no-store",
  })
  return new Response(null, { status: response.status })
}
