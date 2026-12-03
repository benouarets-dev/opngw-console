/**
 * Return from GitHub after installing the app. The session cookie is `SameSite=Strict` and this
 * request is part of a cross-site navigation (GitHub → console), so it carries no session: the
 * answer is a tiny page that continues on the console (same-site), where the person confirms.
 *
 * The install link carries the owner of the connection as `state` (ADR-0084):
 * `organization:<id>` or `user`. Without one (e.g. GitHub's "setup on update"), the person picks
 * the owner on the account page.
 */
export async function GET(request: Request) {
  const params = new URL(request.url).searchParams
  const state = params.get("state") ?? ""
  const installation = params.get("installation_id") ?? ""
  const code = params.get("code") ?? ""
  const target = /^organization:[0-9a-f-]{36}$/.test(state) || state === "user"
  const valid =
    /^\d{1,20}$/.test(installation) && /^[0-9A-Za-z_-]{1,100}$/.test(code)
  const query = new URLSearchParams({ installation, code })
  if (target) query.set("target", state)
  const location = valid ? `/settings/github?${query}` : "/settings/github"
  const href = location.replaceAll("&", "&amp;")
  return new Response(
    `<!doctype html><meta charset="utf-8"><meta http-equiv="refresh" content="0;url=${href}"><title>opngw</title><a href="${href}">Continue</a>`,
    {
      headers: {
        "content-type": "text/html; charset=utf-8",
        "cache-control": "no-store",
        "referrer-policy": "no-referrer",
      },
    }
  )
}
