"use client"

import { AlertCircleIcon, KeyRoundIcon } from "lucide-react"
import * as React from "react"

import { CopyValue } from "@/components/app/copy-button"
import { Alert, AlertDescription } from "@/components/ui/alert"
import { AspectRatio } from "@/components/ui/aspect-ratio"
import { Button } from "@/components/ui/button"
import { Spinner } from "@/components/ui/spinner"
import { useI18n } from "@/lib/i18n/client"

import { signToken } from "../actions"

/** The player page in an iframe (Cloudflare's `…/watch`). */
export function PlayerFrame({ src, title }: { src: string; title: string }) {
  return (
    <AspectRatio
      ratio={16 / 9}
      className="overflow-hidden rounded-md border bg-black"
    >
      <iframe
        src={src}
        title={title}
        className="absolute inset-0 size-full"
        allow="accelerometer; gyroscope; autoplay; encrypted-media; picture-in-picture"
        allowFullScreen
      />
    </AspectRatio>
  )
}

/** Replaces the video's uid in a playback URL with a signed token (`<base>/<token>/…`). */
function signed(url: string, uid: string, token: string): string {
  const marker = `/${uid}/`
  const at = url.lastIndexOf(marker)
  return at < 0
    ? url
    : `${url.slice(0, at)}/${token}/${url.slice(at + marker.length)}`
}

/**
 * The player of a video with `requireSignedURLs`: a Server Action signs a playback token with the
 * tenant's managed key (one hour), then the player and the signed HLS URL use it.
 */
export function SignedPlayer({
  tenant,
  uid,
  preview,
  hls,
  title,
}: {
  tenant: string
  uid: string
  preview: string
  hls: string
  title: string
}) {
  const { t } = useI18n()
  const [state, sign, pending] = React.useActionState(
    signToken.bind(null, tenant, uid),
    {}
  )
  if (state.token) {
    return (
      <div className="flex flex-col gap-3">
        <PlayerFrame src={signed(preview, uid, state.token)} title={title} />
        <div className="flex flex-col gap-1 text-sm">
          <span className="text-muted-foreground">{t("stream.signedHls")}</span>
          <CopyValue value={signed(hls, uid, state.token)} />
        </div>
      </div>
    )
  }
  return (
    <form action={sign} className="flex flex-col items-start gap-3">
      <p className="text-sm text-muted-foreground">
        {t("stream.signedPlayerHint")}
      </p>
      {state.error && (
        <Alert variant="destructive">
          <AlertCircleIcon />
          <AlertDescription>{state.error}</AlertDescription>
        </Alert>
      )}
      <Button type="submit" disabled={pending}>
        {pending ? (
          <Spinner data-icon="inline-start" />
        ) : (
          <KeyRoundIcon data-icon="inline-start" />
        )}
        {t("stream.signAndPlay")}
      </Button>
    </form>
  )
}
