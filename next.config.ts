import type { NextConfig } from "next"

// The console is a server-first backend-for-frontend (ADR-0009): Server Components and Server Actions
// call opngw-control from the console server; the browser never talks to the management API.
const nextConfig: NextConfig = {
  // Hosts that may load dev resources (hot reload, chunks) when the dev server runs behind a
  // proxy or on another host, e.g. DEV_ORIGINS=app.dev.opngw.lab,*.dev.opngw.lab
  allowedDevOrigins: (process.env.DEV_ORIGINS ?? "")
    .split(",")
    .map((host) => host.trim())
    .filter(Boolean),
  poweredByHeader: false,
  // Container images (deploy/docker/console.Dockerfile) run the traced standalone server.
  output: process.env.NEXT_OUTPUT === "standalone" ? "standalone" : undefined,
  experimental: {
    // OpenAPI documents (up to 2 MiB, ADR-0020 addendum) are uploaded through a Server Action.
    serverActions: { bodySizeLimit: "3mb" },
  },
  async headers() {
    return [
      {
        source: "/:path*",
        headers: [
          { key: "X-Content-Type-Options", value: "nosniff" },
          // Same-origin requests carry the referrer (proxy.ts tells router requests from Stream
          // pages apart by it); other origins never see it.
          { key: "Referrer-Policy", value: "same-origin" },
          { key: "X-Frame-Options", value: "DENY" },
          {
            key: "Permissions-Policy",
            value: "camera=(), microphone=(), geolocation=(), payment=()",
          },
        ],
      },
      {
        // Without a Stream host, the player (`…/<uid>/watch`) is served here and the video page
        // frames it, so it may be framed by this origin; the later rule wins for the same key.
        source: "/api/v1/stream/play/:path*",
        headers: [{ key: "X-Frame-Options", value: "SAMEORIGIN" }],
      },
    ]
  },
}

export default nextConfig
