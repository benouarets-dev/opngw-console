import { PUBLIC_ORIGIN, controlFetch } from "@/lib/control"

/**
 * Download of a tenant export: the dialog's form posts the passphrase here and the archive streams
 * from the management API to the browser (the console keeps no copy). Failures lead back to the
 * tenant list with a reason.
 */
export async function POST(
  request: Request,
  { params }: { params: Promise<{ tenant: string }> }
) {
  // Form posts of the console only (its session cookie is SameSite=Strict as well).
  if (request.headers.get("origin") !== PUBLIC_ORIGIN) {
    return new Response(null, { status: 403 })
  }
  const { tenant } = await params
  const form = await request.formData()
  const response = await controlFetch(
    `/tenants/${encodeURIComponent(tenant)}/export`,
    {
      method: "POST",
      headers: { "content-type": "application/json" },
      body: JSON.stringify({
        passphrase: String(form.get("passphrase") ?? ""),
      }),
    }
  )
  if (!response.ok) {
    const reason =
      response.status === 409
        ? "busy"
        : response.status === 400
          ? "passphrase"
          : "failed"
    return Response.redirect(
      new URL(`/settings/tenants?transfer=${reason}`, PUBLIC_ORIGIN),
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
