import { controlFetch, fromConsole } from "@/lib/control"

/**
 * Import of a tenant archive: the request body (the file) streams on to the management API, which
 * answers with the imported tenant or the reason it was refused.
 */
export async function POST(request: Request) {
  if (!fromConsole(request)) {
    return Response.json({ message: "forbidden" }, { status: 403 })
  }
  const url = new URL(request.url)
  const query = new URLSearchParams()
  for (const key of ["name", "slug"]) {
    const value = url.searchParams.get(key)
    if (value) query.set(key, value)
  }
  const org = encodeURIComponent(url.searchParams.get("org") ?? "")
  const response = await controlFetch(
    `/organizations/${org}/tenants/import${query.size > 0 ? `?${query}` : ""}`,
    {
      method: "POST",
      headers: {
        "content-type": "application/octet-stream",
        // From the browser as `x-transfer-passphrase` (the gateway drops `x-opngw-…` from
        // clients); toward the control plane, which this server reaches directly, either works.
        "x-opngw-passphrase":
          request.headers.get("x-transfer-passphrase") ?? "",
      },
      body: request.body,
    }
  )
  return new Response(response.body, {
    status: response.status,
    headers: {
      "content-type":
        response.headers.get("content-type") ?? "application/json",
      "cache-control": "no-store",
    },
  })
}
