import { redirect } from "next/navigation"

import { controlSignIn, takeSsoBinding } from "@/lib/control"
import { takeNext } from "@/lib/next"

/**
 * Return from the identity provider: the console server completes the sign-in with
 * opngw-control, which sets the session cookie relayed here.
 *
 * The session cookie is `SameSite=Strict`, and this request is part of a cross-site navigation
 * (IdP → console). A plain redirect to `/` would stay in that chain and the browser would not
 * send the new cookie, so the response is a tiny page that navigates on its own (same-site).
 */
export async function GET(request: Request) {
  const params = new URL(request.url).searchParams
  const state = params.get("state")
  const code = params.get("code")
  const browser = await takeSsoBinding()
  let ok = false
  if (state && code) {
    try {
      await controlSignIn("/auth/sso/finish", { state, browser, code })
      ok = true
    } catch {
      ok = false
    }
  }
  const next = await takeNext()
  if (!ok) redirect("/login?error=sso")
  // `next` is a path of this console (safeNext); escaped for the attribute.
  const target = (next ?? "/")
    .replace(/&/g, "&amp;")
    .replace(/"/g, "&quot;")
    .replace(/</g, "&lt;")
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
