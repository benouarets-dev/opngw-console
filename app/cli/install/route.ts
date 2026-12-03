import { CONTROL_URL } from "@/lib/control"

/**
 * The install script of the `opngw` command line tool with this console filled in (ADR-0089):
 * `curl -fsSL https://<console>/cli/install | sh`. No session; opngw-control renders the script
 * from its vendored copy of opngw-cli's `install.sh`.
 */
export async function GET() {
  const response = await fetch(`${CONTROL_URL}/api/v1/cli/install`, {
    cache: "no-store",
    redirect: "manual",
  }).catch(() => null)
  if (!response?.ok) {
    return new Response("opngw install: the installer is not available\n", {
      status: 502,
      headers: {
        "content-type": "text/plain; charset=utf-8",
        "cache-control": "no-store",
      },
    })
  }
  return new Response(await response.text(), {
    headers: {
      "content-type": "text/x-shellscript; charset=utf-8",
      "cache-control": "no-cache",
      // Plain text: nothing to run or embed if a browser opens it.
      "content-security-policy": "default-src 'none'; sandbox",
    },
  })
}
