/**
 * The Apple App Site Association of the console: lets the opngw iOS apps open the console's links
 * themselves (Universal Links). The app IDs (`<team id>.<bundle id>`) come from
 * `OPNGW_APPLE_APP_IDS`, comma-separated, so no team ID is in the code; without them there is no
 * association and the links stay on the website. Each app gets only its own paths.
 */
const APP_ID = /^[A-Z0-9]{10}\.([A-Za-z0-9-]+(?:\.[A-Za-z0-9-]+)+)$/

/**
 * The opngw app: approvals of `opngw login` and of management access, GitHub's return, and the QR
 * code that connects it to this console.
 */
const APP_PATHS = [
  "/device",
  "/device/*",
  "/grants",
  "/grants/*",
  "/github/setup",
  "/settings/github",
  "/app/connect",
]

/** Authenticator (bundle `*.authenticator`): only the QR code that connects it to this console. */
const AUTHENTICATOR_PATHS = [
  "/authenticator/connect",
  "/authenticator/connect/*",
]

const pathsOf = (bundle: string) =>
  bundle.endsWith(".authenticator") ? AUTHENTICATOR_PATHS : APP_PATHS

export function GET() {
  const details = (process.env.OPNGW_APPLE_APP_IDS ?? "")
    .split(",")
    .map((id) => id.trim())
    .flatMap((id) => {
      const match = APP_ID.exec(id)
      return match ? [{ appID: id, paths: pathsOf(match[1]) }] : []
    })
  if (details.length === 0) return new Response(null, { status: 404 })
  return Response.json(
    {
      applinks: {
        details: details.map(({ appID, paths }) => ({
          appIDs: [appID],
          components: paths.map((path) => ({ "/": path })),
        })),
      },
    },
    { headers: { "cache-control": "public, max-age=3600" } }
  )
}
