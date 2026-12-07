import { controlSignIn, takeSsoBinding, type SignedIn } from "@/lib/control"

/**
 * Assertion consumer service: the identity provider posts the signed response here, opngw-control
 * verifies it and sets the session cookie relayed here.
 *
 * As for the OpenID Connect callback, the session cookie is `SameSite=Strict` and this request comes
 * from another site, so the answer is a tiny page that navigates on its own (same-site).
 */
export async function POST(request: Request) {
  const browser = await takeSsoBinding()
  let ok = false
  let mfa = false
  try {
    const form = await request.formData()
    const state = form.get("RelayState")
    const response = form.get("SAMLResponse")
    if (typeof state === "string" && typeof response === "string") {
      const signedIn = await controlSignIn<SignedIn>("/auth/saml/finish", {
        state,
        browser,
        response,
      })
      mfa = Boolean(signedIn?.mfa)
      ok = true
    }
  } catch {
    ok = false
  }
  const target = !ok ? "/login?error=sso" : mfa ? "/mfa" : "/"
  return new Response(
    `<!doctype html><meta charset="utf-8"><meta http-equiv="refresh" content="0;url=${target}"><title>opngw</title><a href="${target}">Continue</a>`,
    {
      headers: {
        "content-type": "text/html; charset=utf-8",
        "cache-control": "no-store",
        "referrer-policy": "no-referrer",
      },
    }
  )
}
