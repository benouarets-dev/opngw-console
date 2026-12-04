// Webhook deliveries of the payment provider (ADR-0110): the body is passed to opngw-control
// unchanged, which checks the signature (Stripe) or reads the payment back (Mollie). The control
// plane's API is not public; this is its only way in.

const CONTROL_URL = process.env.OPNGW_CONTROL_URL ?? "http://127.0.0.1:8080"
const MAX_BYTES = 256 * 1024
const FORWARDED = ["content-type", "stripe-signature", "x-mollie-signature"]

export async function POST(
  request: Request,
  { params }: { params: Promise<{ token: string }> }
) {
  const { token } = await params
  if (!/^[0-9a-f]{16,128}$/.test(token))
    return new Response(null, { status: 404 })
  const body = await request.arrayBuffer()
  if (body.byteLength > MAX_BYTES) return new Response(null, { status: 413 })
  const headers: Record<string, string> = {}
  for (const name of FORWARDED) {
    const value = request.headers.get(name)
    if (value) headers[name] = value
  }
  const response = await fetch(
    `${CONTROL_URL}/api/v1/billing/webhook/${token}`,
    { method: "POST", headers, body, cache: "no-store" }
  )
  return new Response(null, { status: response.status })
}
