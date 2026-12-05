import type { Metadata } from "next"
import { headers } from "next/headers"

import { BrowserLiveView } from "@/components/opngw/browser-live-view"
import { Alert, AlertDescription } from "@/components/ui/alert"
import { getT } from "@/lib/i18n/server"

export async function generateMetadata(): Promise<Metadata> {
  const t = await getT()
  return { title: t("appBrowser.signedTitle"), robots: { index: false } }
}

/** The mode a signed Live View token grants (its payload is base64url JSON; the API checks it). */
function modeOf(token: string): "view" | "interactive" | null {
  const payload = token.split(".")[0]
  if (!payload || !/^[A-Za-z0-9_-]+$/.test(payload)) return null
  try {
    const grant = JSON.parse(
      Buffer.from(payload, "base64url").toString("utf8")
    ) as {
      m?: unknown
    }
    return grant.m === "interactive"
      ? "interactive"
      : grant.m === "view"
        ? "view"
        : null
  } catch {
    return null
  }
}

/**
 * A signed Live View URL (ADR-0130 L2: the `liveViewUrl` of `getLiveView` and the SDKs'
 * `liveViewUrl`): no sign-in, the token is the credential. The browser connects to
 * `/api/v1/browser/live/<token>` on this host, which the proxy in front passes to the control plane.
 */
export default async function SignedLiveViewPage({
  params,
}: {
  params: Promise<{ token: string }>
}) {
  const [{ token }, t, h] = await Promise.all([params, getT(), headers()])
  const mode = modeOf(token)
  const host = h.get("x-forwarded-host") ?? h.get("host") ?? "localhost"
  const secure = (h.get("x-forwarded-proto") ?? "http") === "https"
  return (
    <main className="flex min-h-svh flex-col gap-4 bg-background p-4">
      <h1 className="text-sm font-medium text-muted-foreground">
        {t("appBrowser.signedTitle")}
      </h1>
      {mode ? (
        <BrowserLiveView
          url={`${secure ? "wss" : "ws"}://${host}/api/v1/browser/live/${encodeURIComponent(token)}`}
          mode={mode}
          aspect="fill"
          className="min-h-0 flex-1"
        />
      ) : (
        <Alert>
          <AlertDescription>{t("appBrowser.signedInvalid")}</AlertDescription>
        </Alert>
      )}
    </main>
  )
}
