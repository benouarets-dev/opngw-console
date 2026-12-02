/**
 * Return from GitHub after installing the app. The session cookie is `SameSite=Strict` and this
 * request is part of a cross-site navigation (GitHub → console), so it carries no session: the
 * answer is a tiny page that continues on the console (same-site), where the person confirms.
 */
export async function GET(request: Request) {
  const params = new URL(request.url).searchParams
  const tenant = params.get("state") ?? ""
  const installation = params.get("installation_id") ?? ""
  const code = params.get("code") ?? ""
  const valid =
    /^[0-9a-f-]{36}$/.test(tenant) &&
    /^\d{1,20}$/.test(installation) &&
    /^[0-9A-Za-z_-]{1,100}$/.test(code)
  const target = valid
    ? `/t/${tenant}/github?${new URLSearchParams({ installation, code })}`
    : "/"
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
