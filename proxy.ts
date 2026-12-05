import { NextResponse, type NextRequest } from "next/server"

/** Sets a per-request nonce and a strict Content Security Policy for every page. */
export function proxy(request: NextRequest) {
  const nonce = Buffer.from(crypto.randomUUID()).toString("base64")
  const isDev = process.env.NODE_ENV === "development"
  // Only upgrade subresources when the console itself is served over HTTPS (directly or behind a
  // TLS-terminating proxy). Safari, unlike Chrome, also upgrades http://localhost, which broke all
  // stylesheets on plain-HTTP setups.
  const https =
    request.nextUrl.protocol === "https:" ||
    request.headers.get("x-forwarded-proto") === "https"
  // Stream pages (opngw ADR-0131) embed the player page, show thumbnails and post uploads to
  // the tenant's playback and upload hosts, which the console does not know in advance. The
  // policy of the first document stays through client-side navigations, so every page allows them.
  const remote = https ? "https:" : "https: http:"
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
    `img-src 'self' blob: data: ${remote}`,
    "font-src 'self'",
    `connect-src 'self' ${remote}`,
    `frame-src ${remote}`,
    `media-src 'self' blob: ${remote}`,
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
      source:
        "/((?!api|brand|cli/install|_next/static|_next/image|favicon.ico).*)",
      missing: [
        { type: "header", key: "next-router-prefetch" },
        { type: "header", key: "purpose", value: "prefetch" },
      ],
    },
  ],
}
