/**
 * The discovery document of the installation (opngw ADR-0163 §1): where the opngw apps find the
 * console, the API, the registry and the push relay. Public; opngw-control answers it, the console
 * passes it on under its own origin so the apps need nothing but the origin of a pairing link.
 */
const CONTROL_URL = process.env.OPNGW_CONTROL_URL ?? "http://127.0.0.1:8080"

export async function GET(): Promise<Response> {
  try {
    const response = await fetch(
      `${CONTROL_URL}/.well-known/opngw-configuration`,
      {
        cache: "no-store",
        redirect: "manual",
      }
    )
    if (!response.ok) return new Response(null, { status: 502 })
    return new Response(response.body, {
      status: 200,
      headers: {
        "content-type": "application/json",
        "cache-control": "public, max-age=300",
      },
    })
  } catch {
    return new Response(null, { status: 502 })
  }
}
