import type { NextConfig } from "next"

// The console is a server-first backend-for-frontend (ADR-0009): Server Components and Server Actions
// call opngw-control from the console server; the browser never talks to the management API.
const nextConfig: NextConfig = {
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
          { key: "Referrer-Policy", value: "no-referrer" },
          { key: "X-Frame-Options", value: "DENY" },
          {
            key: "Permissions-Policy",
            value: "camera=(), microphone=(), geolocation=(), payment=()",
          },
        ],
      },
    ]
  },
}

export default nextConfig
