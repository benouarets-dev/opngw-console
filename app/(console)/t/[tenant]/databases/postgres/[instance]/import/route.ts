import { controlFetch, fromConsole } from "@/lib/control"

/**
 * Import into a PostgreSQL instance (ADR-0080): the request body (the dump) streams on to the
 * management API, which stores it and answers with the import job or the reason it was refused.
 */
export async function POST(
  request: Request,
  { params }: { params: Promise<{ tenant: string; instance: string }> }
) {
  if (!fromConsole(request)) {
    return Response.json({ message: "forbidden" }, { status: 403 })
  }
  const { tenant, instance } = await params
  const url = new URL(request.url)
  const query = new URLSearchParams({
    confirm: url.searchParams.get("confirm") ?? "",
    file_name: url.searchParams.get("file_name") ?? "",
  })
  const response = await controlFetch(
    `/tenants/${encodeURIComponent(tenant)}/postgres/${encodeURIComponent(instance)}/imports?${query}`,
    {
      method: "POST",
      headers: { "content-type": "application/octet-stream" },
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
