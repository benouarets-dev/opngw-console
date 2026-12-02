import { control, fromConsole } from "@/lib/control"

import { appRedirect, appRequest } from "../params"

/**
 * The person's answer on /app/authorize (a plain form post): on "allow" opngw-control hands out a
 * one-time code for the app; either way the browser navigates back to the app's scheme, which the
 * system's authentication browser hands to the app.
 */
export async function POST(request: Request) {
  if (!fromConsole(request)) return new Response("forbidden", { status: 403 })
  const form = await request.formData()
  const app = appRequest(Object.fromEntries(form.entries()))
  if (!app) return new Response("invalid request", { status: 400 })
  let location: string
  if (form.get("decision") === "allow") {
    try {
      const { code } = await control<{ code: string }>(
        "/me/app-logins/authorize",
        {
          method: "POST",
          body: { code_challenge: app.challenge, name: app.name },
        }
      )
      location = appRedirect({ code, state: app.state })
    } catch {
      location = appRedirect({ error: "server_error", state: app.state })
    }
  } else {
    location = appRedirect({ error: "access_denied", state: app.state })
  }
  // A page that navigates on its own instead of a redirect: the CSP's `form-action 'self'` also
  // applies to redirects of a form post, and the app's scheme is not 'self'.
  const target = location.replace(/&/g, "&amp;").replace(/"/g, "&quot;")
  return new Response(
    `<!doctype html><meta charset="utf-8"><meta http-equiv="refresh" content="0;url=${target}"><title>opngw</title><a href="${target}">Open the app</a>`,
    {
      headers: {
        "content-type": "text/html; charset=utf-8",
        "cache-control": "no-store",
        "referrer-policy": "no-referrer",
      },
    }
  )
}
