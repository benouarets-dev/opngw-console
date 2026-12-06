import { NextResponse, type NextRequest } from "next/server"

/** The Stream pages (opngw ADR-0131), the only pages whose policy allows the Stream host. */
const STREAM_PAGE = /^\/t\/[^/]+\/stream(?:\/|$)/

/**
 * `https://<host>` from `OPNGW_STREAM_HOST`, the `[hosting.stream] host` of opngw-control, or null
 * without one (playback and uploads are then under the console's own origin). Anything that is not
 * a plain lowercase host name is ignored so the variable cannot widen the policy.
 */
function streamOrigin(): string | null {
  const host = process.env.OPNGW_STREAM_HOST?.trim() ?? ""
  return /^[a-z0-9-]+(\.[a-z0-9-]+)*$/.test(host) ? `https://${host}` : null
}

/** Whether the request comes from a Stream page, or null when the referrer is missing. */
function fromStreamPage(request: NextRequest): boolean | null {
  const referer = request.headers.get("referer")
  if (!referer) return null
  try {
    return STREAM_PAGE.test(new URL(referer).pathname)
  } catch {
    return null
  }
}

/**
 * Sets a per-request nonce and a strict Content Security Policy for every page. Only the Stream
 * pages also allow the configured Stream host (player frame, thumbnails, direct uploads).
 */
export function proxy(request: NextRequest) {
  const stream = streamOrigin()
  const streamPage = STREAM_PAGE.test(request.nextUrl.pathname)
  // A document keeps the policy it was loaded with through client-side navigations. With a Stream
  // host, a router request (navigation or prefetch) that crosses into or out of the Stream pages
  // gets an empty non-flight answer, so the router loads the page as a new document with its own
  // policy. Without a referrer, entering the Stream pages is always a document load.
  if (
    stream &&
    request.headers.get("rsc") === "1" &&
    !request.headers.has("next-action")
  ) {
    const from = fromStreamPage(request)
    if (streamPage ? from !== true : from === true) {
      return new NextResponse(null, {
        status: 204,
        headers: { "Cache-Control": "no-store" },
      })
    }
  }
  if (
    request.headers.has("next-router-prefetch") ||
    request.headers.get("purpose") === "prefetch"
  ) {
    return NextResponse.next()
  }

  const nonce = Buffer.from(crypto.randomUUID()).toString("base64")
  const isDev = process.env.NODE_ENV === "development"
  // Only upgrade subresources when the console itself is served over HTTPS (directly or behind a
  // TLS-terminating proxy). Safari, unlike Chrome, also upgrades http://localhost, which broke all
  // stylesheets on plain-HTTP setups.
  const https =
    request.nextUrl.protocol === "https:" ||
    request.headers.get("x-forwarded-proto") === "https"
  const remote = stream && streamPage ? ` ${stream}` : ""
  const csp = [
    "default-src 'self'",
    `script-src 'self' 'nonce-${nonce}' 'strict-dynamic'${isDev ? " 'unsafe-eval'" : ""}`,
    // Development: the Next.js dev overlay injects <style> without a nonce (a nonce would disable
    // 'unsafe-inline'); production keeps nonce-only styles.
    isDev
      ? "style-src 'self' 'unsafe-inline'"
      : `style-src 'self' 'nonce-${nonce}'`,
    // UI primitives position popovers with inline style attributes; inline <style>/<script> stay blocked.
    "style-src-attr 'unsafe-inline'",
    `img-src 'self' blob: data:${remote}`,
    "font-src 'self'",
    `connect-src 'self'${remote}`,
    ...(remote
      ? [`frame-src 'self'${remote}`, `media-src 'self' blob:${remote}`]
      : []),
    "object-src 'none'",
    "base-uri 'self'",
    "form-action 'self'",
    "frame-ancestors 'none'",
    ...(https ? ["upgrade-insecure-requests"] : []),
  ].join("; ")

  const requestHeaders = new Headers(request.headers)
  requestHeaders.set("x-nonce", nonce)
  requestHeaders.set("Content-Security-Policy", csp)
  const response = NextResponse.next({ request: { headers: requestHeaders } })
  response.headers.set("Content-Security-Policy", csp)
  return response
}

export const config = {
  matcher: [
    {
      // Pages only: the API is proxied to opngw-control, which sets its own headers; the CLI's
      // install script (`/cli/install`) is plain text without a session and sets its own.
      // Prefetches pass too, for the Stream boundary above.
      source:
        "/((?!api|brand|cli/install|_next/static|_next/image|favicon.ico).*)",
    },
  ],
}
