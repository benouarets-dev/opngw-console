// The management API for the mobile app (ADR-0078): the app knows only the console's address, so
// the console passes `/api/v1/*` to opngw-control. Only bearer requests and the app's code exchange
// are passed on; cookies are not, so the browser never reaches the API with its session (ADR-0009).

const CONTROL_URL = process.env.OPNGW_CONTROL_URL ?? "http://127.0.0.1:8080"
const MAX_BYTES = 1024 * 1024
const FORWARDED = ["authorization", "content-type", "accept"]

async function forward(
  request: Request,
  { params }: { params: Promise<{ path: string[] }> }
): Promise<Response> {
  const { path } = await params
  const joined = path.map(encodeURIComponent).join("/")
  const bearer = request.headers.get("authorization")?.startsWith("Bearer ")
  // Without a token only the code exchange is reachable.
  if (!bearer && !(joined === "app/token" && request.method === "POST")) {
    return Response.json(
      { error: "unauthorized", message: "sign-in required" },
      { status: 401 }
    )
  }
  const body =
    request.method === "GET" || request.method === "HEAD"
      ? undefined
      : await request.arrayBuffer()
  if (body && body.byteLength > MAX_BYTES)
    return new Response(null, { status: 413 })
  const headers: Record<string, string> = {}
  for (const name of FORWARDED) {
    const value = request.headers.get(name)
    if (value) headers[name] = value
  }
  const search = new URL(request.url).search
  const response = await fetch(`${CONTROL_URL}/api/v1/${joined}${search}`, {
    method: request.method,
    headers,
    body,
    cache: "no-store",
    redirect: "manual",
  })
  const answer = new Headers({ "cache-control": "no-store" })
  const type = response.headers.get("content-type")
  if (type) answer.set("content-type", type)
  return new Response(response.body, {
    status: response.status,
    headers: answer,
  })
}

export const GET = forward
export const POST = forward
export const PUT = forward
export const PATCH = forward
export const DELETE = forward
