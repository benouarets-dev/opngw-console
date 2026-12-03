import { controlFetch, fromConsole } from "@/lib/control"

/**
 * Uploads into a bucket (ADR-0105), one step per request so no request is larger than a part:
 * `put` stores a small file, `create`/`part`/`complete`/`abort` run a multipart upload. The
 * answer of the management API is passed back as it is.
 */
export async function POST(
  request: Request,
  { params }: { params: Promise<{ tenant: string; bucket: string }> }
) {
  if (!fromConsole(request)) {
    return Response.json({ message: "forbidden" }, { status: 403 })
  }
  const { tenant, bucket } = await params
  const url = new URL(request.url)
  const key = url.searchParams.get("key") ?? ""
  const upload = encodeURIComponent(url.searchParams.get("upload") ?? "")
  const base = `/tenants/${encodeURIComponent(tenant)}/storage/buckets/${encodeURIComponent(bucket)}`
  const query = new URLSearchParams({ key })
  const type = request.headers.get("content-type") ?? "application/octet-stream"
  let path: string
  let init: {
    method: string
    headers?: Record<string, string>
    body?: BodyInit
  }
  switch (url.searchParams.get("step")) {
    case "put":
      path = `${base}/object?${query}`
      init = {
        method: "PUT",
        headers: { "content-type": type },
        body: await request.arrayBuffer(),
      }
      break
    case "create":
      path = `${base}/uploads`
      init = {
        method: "POST",
        headers: { "content-type": "application/json" },
        body: JSON.stringify({ key, content_type: type }),
      }
      break
    case "part": {
      const number = Number(url.searchParams.get("part"))
      path = `${base}/uploads/${upload}/parts/${number}?${query}`
      init = {
        method: "PUT",
        headers: { "content-type": "application/octet-stream" },
        body: await request.arrayBuffer(),
      }
      break
    }
    case "complete":
      path = `${base}/uploads/${upload}/complete`
      init = {
        method: "POST",
        headers: { "content-type": "application/json" },
        body: JSON.stringify({ key, parts: await request.json() }),
      }
      break
    case "abort":
      path = `${base}/uploads/${upload}?${query}`
      init = { method: "DELETE" }
      break
    default:
      return Response.json({ message: "unknown step" }, { status: 400 })
  }
  const response = await controlFetch(path, init)
  return new Response(response.status === 204 ? null : response.body, {
    status: response.status,
    headers: {
      "content-type":
        response.headers.get("content-type") ?? "application/json",
      "cache-control": "no-store",
    },
  })
}
