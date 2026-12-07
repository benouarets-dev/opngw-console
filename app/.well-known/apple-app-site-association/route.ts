/**
 * The Apple App Site Association of the console: lets the opngw iOS app open the console's device,
 * grant, GitHub return and connect links itself (Universal Links). The app IDs (`<team id>.<bundle id>`)
 * come from `OPNGW_APPLE_APP_IDS`, comma-separated, so no team ID is in the code; without them
 * there is no association and the links stay on the website.
 */
const APP_ID = /^[A-Z0-9]{10}\.[A-Za-z0-9-]+(\.[A-Za-z0-9-]+)+$/

/**
 * The paths the app opens: approvals of `opngw login` and of management access, GitHub's return,
 * and the QR code that connects the app to this console.
 */
const PATHS = [
  "/device",
  "/device/*",
  "/grants",
  "/grants/*",
  "/github/setup",
  "/settings/github",
  "/app/connect",
]

export function GET() {
  const appIDs = (process.env.OPNGW_APPLE_APP_IDS ?? "")
    .split(",")
    .map((id) => id.trim())
    .filter((id) => APP_ID.test(id))
  if (appIDs.length === 0) return new Response(null, { status: 404 })
  return Response.json(
    {
      applinks: {
        details: [{ appIDs, components: PATHS.map((path) => ({ "/": path })) }],
      },
    },
    { headers: { "cache-control": "public, max-age=3600" } }
  )
}
