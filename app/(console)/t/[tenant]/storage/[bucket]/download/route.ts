import { PUBLIC_ORIGIN, controlFetch, fromConsole } from "@/lib/control"

/**
 * Download of a bucket object (ADR-0105): the content streams from the management API to the
 * browser; the console keeps no copy. Failures lead back to the bucket page.
 */
export async function GET(
  request: Request,
  { params }: { params: Promise<{ tenant: string; bucket: string }> }
) {
  if (!fromConsole(request)) {
    return new Response(null, { status: 403 })
  }
  const { tenant, bucket } = await params
  const key = new URL(request.url).searchParams.get("key") ?? ""
  const page = `/t/${tenant}/storage/${encodeURIComponent(bucket)}`
  const response = await controlFetch(
    `/tenants/${encodeURIComponent(tenant)}/storage/buckets/${encodeURIComponent(bucket)}/object/content?${new URLSearchParams({ key })}`,
    { method: "GET" }
  )
  if (!response.ok) {
    return Response.redirect(
      new URL(`${page}?download=failed`, PUBLIC_ORIGIN),
      303
    )
  }
  const headers = new Headers({
    "content-type": "application/octet-stream",
    "cache-control": "no-store",
    "x-content-type-options": "nosniff",
  })
  for (const name of ["content-disposition", "content-length"]) {
    const value = response.headers.get(name)
    if (value) headers.set(name, value)
  }
  return new Response(response.body, { headers })
}
