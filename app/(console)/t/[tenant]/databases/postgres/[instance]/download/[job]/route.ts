import { PUBLIC_ORIGIN, controlFetch, fromConsole } from "@/lib/control"

/**
 * Download of a PostgreSQL export (ADR-0080): the dump streams from the management API to the
 * browser; the console keeps no copy. Failures lead back to the instance page.
 */
export async function GET(
  request: Request,
  {
    params,
  }: { params: Promise<{ tenant: string; instance: string; job: string }> }
) {
  if (!fromConsole(request)) {
    return new Response(null, { status: 403 })
  }
  const { tenant, instance, job } = await params
  const page = `/t/${tenant}/databases/postgres/${encodeURIComponent(instance)}`
  const response = await controlFetch(
    `/tenants/${encodeURIComponent(tenant)}/postgres/${encodeURIComponent(instance)}/exports/${encodeURIComponent(job)}/download`,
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
