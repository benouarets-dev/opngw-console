import { VideoOffIcon } from "lucide-react"

import { LinkTabs } from "@/components/app/link-tabs"
import { StatusBadge, type Tone } from "@/components/opngw/status-badge"
import { Alert, AlertDescription, AlertTitle } from "@/components/ui/alert"
import { ApiError, load } from "@/lib/control"
import { getT } from "@/lib/i18n/server"
import type { CloudflareEnvelope, StreamState, StreamVideo } from "@/lib/types"

// Pieces shared by the Stream pages (opngw ADR-0131): the Cloudflare-compatible API under
// /tenants/{tenant}/stream answers in Cloudflare's envelope {result, success, errors, messages}.

/** The API path of the tenant's Stream, optionally with a sub-path. */
export function streamPath(tenant: string, path = ""): string {
  return `/tenants/${tenant}/stream${path}`
}

/** The answer of a Stream call, or `null` when the installation has no Stream (503). */
export async function loadStream<T>(path: string): Promise<T | null> {
  try {
    return await load<T>(path)
  } catch (error) {
    if (error instanceof ApiError && error.status === 503) return null
    throw error
  }
}

/** The `result` of a Stream call, or `null` when it does not exist or Stream is off. */
export async function loadResult<T>(path: string): Promise<T | null> {
  try {
    return (await load<CloudflareEnvelope<T>>(path)).result
  } catch (error) {
    if (error instanceof ApiError && [403, 404, 503].includes(error.status)) {
      return null
    }
    throw error
  }
}

/** Shown instead of a page when the installation does not offer Stream. */
export async function NotConfigured() {
  const t = await getT()
  return (
    <Alert>
      <VideoOffIcon />
      <AlertTitle>{t("stream.unavailable")}</AlertTitle>
      <AlertDescription>{t("stream.unavailableHint")}</AlertDescription>
    </Alert>
  )
}

/** Videos, upload and settings of the tenant's Stream. */
export async function StreamTabs({
  tenant,
  value,
}: {
  tenant: string
  value: "videos" | "upload" | "settings"
}) {
  const t = await getT()
  const base = `/t/${tenant}/stream`
  return (
    <LinkTabs
      value={value}
      label={t("stream.title")}
      tabs={[
        { value: "videos", label: t("stream.videos"), href: base },
        { value: "upload", label: t("stream.upload"), href: `${base}/upload` },
        {
          value: "settings",
          label: t("stream.settings"),
          href: `${base}/settings`,
        },
      ]}
    />
  )
}

export const STREAM_STATES: StreamState[] = [
  "pendingupload",
  "downloading",
  "queued",
  "inprogress",
  "ready",
  "error",
]

const STATE_TONE: Record<StreamState, Tone> = {
  pendingupload: "neutral",
  downloading: "info",
  queued: "info",
  inprogress: "warning",
  ready: "success",
  error: "danger",
}

/** A video's state with its progress while it is being processed. */
export async function VideoState({ video }: { video: StreamVideo }) {
  const t = await getT()
  const state = video.status.state
  const busy = state === "downloading" || state === "inprogress"
  return (
    <div className="flex flex-col gap-1">
      <StatusBadge tone={STATE_TONE[state] ?? "neutral"} pulse={busy}>
        {t(`stream.state.${state}`)}
        {busy && video.status.pctComplete
          ? ` · ${video.status.pctComplete} %`
          : ""}
      </StatusBadge>
      {state === "error" && video.status.errorReasonText && (
        <span className="max-w-sm text-xs text-muted-foreground">
          {video.status.errorReasonText}
        </span>
      )}
    </div>
  )
}

/** The video's name (`meta.name`), or its uid. */
export function videoName(video: StreamVideo): string {
  const name = video.meta?.name
  return typeof name === "string" && name ? name : video.uid
}

/** A duration in seconds as h:mm:ss or m:ss; a dash while unknown. */
export function formatDuration(seconds: number): string {
  if (!(seconds >= 0)) return "–"
  const total = Math.round(seconds)
  const h = Math.floor(total / 3600)
  const m = Math.floor((total % 3600) / 60)
  const s = String(total % 60).padStart(2, "0")
  return h > 0 ? `${h}:${String(m).padStart(2, "0")}:${s}` : `${m}:${s}`
}
