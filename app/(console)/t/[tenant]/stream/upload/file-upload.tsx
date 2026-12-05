"use client"

import { AlertCircleIcon, UploadIcon } from "lucide-react"
import { useRouter } from "next/navigation"
import * as React from "react"
import { toast } from "sonner"

import { CheckboxField, TextField } from "@/components/page/fields"
import { Alert, AlertDescription } from "@/components/ui/alert"
import { Button } from "@/components/ui/button"
import { FieldGroup } from "@/components/ui/field"
import {
  Progress,
  ProgressLabel,
  ProgressValue,
} from "@/components/ui/progress"
import { Spinner } from "@/components/ui/spinner"
import { useI18n } from "@/lib/i18n/client"

import { createDirectUpload } from "../actions"

type Phase =
  | { kind: "idle" }
  | { kind: "preparing" }
  | { kind: "uploading"; percent: number }
  | { kind: "error"; message: string }

/** Posts the file as multipart `file` to the one-time upload URL, reporting progress. */
function send(
  url: string,
  file: File,
  progress: (percent: number) => void
): Promise<void> {
  return new Promise((resolve, reject) => {
    const request = new XMLHttpRequest()
    request.open("POST", url)
    request.upload.onprogress = (event) => {
      if (event.lengthComputable) {
        progress(Math.floor((event.loaded / event.total) * 100))
      }
    }
    request.onload = () => {
      if (request.status >= 200 && request.status < 300) resolve()
      else {
        let message = request.statusText || String(request.status)
        try {
          const data = JSON.parse(request.responseText)
          message = data?.errors?.[0]?.message ?? message
        } catch {
          // Not JSON: keep the status text.
        }
        reject(new Error(message))
      }
    }
    request.onerror = () => reject(new Error("network error"))
    const body = new FormData()
    body.set("file", file, file.name)
    request.send(body)
  })
}

/**
 * Uploads a video file from the browser (opngw ADR-0131): a Server Action creates a one-time
 * direct upload URL, the browser posts the file to it (the upload endpoint allows any origin)
 * with a progress bar, then the video's page opens.
 */
export function FileUpload({ tenant }: { tenant: string }) {
  const { t } = useI18n()
  const router = useRouter()
  const [phase, setPhase] = React.useState<Phase>({ kind: "idle" })
  const busy = phase.kind === "preparing" || phase.kind === "uploading"

  async function submit(event: React.FormEvent<HTMLFormElement>) {
    event.preventDefault()
    const data = new FormData(event.currentTarget)
    const file = data.get("file")
    if (!(file instanceof File) || file.size === 0) {
      setPhase({ kind: "error", message: t("stream.fileMissing") })
      return
    }
    setPhase({ kind: "preparing" })
    const created = await createDirectUpload(tenant, {
      maxDurationSeconds: Number(data.get("maxDurationSeconds") || 0),
      name: String(data.get("name") ?? "").trim() || file.name,
      requireSignedURLs: data.get("requireSignedURLs") === "on",
    })
    if ("error" in created) {
      setPhase({ kind: "error", message: created.error })
      return
    }
    setPhase({ kind: "uploading", percent: 0 })
    try {
      await send(created.uploadURL, file, (percent) =>
        setPhase({ kind: "uploading", percent })
      )
    } catch (error) {
      setPhase({
        kind: "error",
        message: t("stream.uploadFailed", {
          reason: error instanceof Error ? error.message : "",
        }),
      })
      return
    }
    toast.success(t("stream.uploaded"))
    router.push(`/t/${tenant}/stream/${encodeURIComponent(created.uid)}`)
  }

  return (
    <form onSubmit={submit} className="flex flex-col gap-4">
      <FieldGroup className="grid gap-4 sm:grid-cols-2">
        <TextField
          name="file"
          id="upload-file"
          type="file"
          accept="video/*"
          required
          disabled={busy}
          label={t("stream.file")}
        />
        <TextField
          name="name"
          id="upload-name"
          disabled={busy}
          label={t("stream.name")}
          description={t("stream.nameHint")}
        />
        <TextField
          name="maxDurationSeconds"
          id="upload-max-duration"
          type="number"
          min={1}
          max={36000}
          defaultValue={3600}
          required
          disabled={busy}
          label={t("stream.maxDuration")}
          description={t("stream.maxDurationHint")}
        />
        <CheckboxField
          name="requireSignedURLs"
          id="upload-signed"
          disabled={busy}
          label={t("stream.requireSigned")}
          description={t("stream.requireSignedHint")}
        />
      </FieldGroup>
      {phase.kind === "uploading" && (
        <Progress value={phase.percent}>
          <ProgressLabel>{t("stream.uploading")}</ProgressLabel>
          <ProgressValue />
        </Progress>
      )}
      {phase.kind === "error" && (
        <Alert variant="destructive">
          <AlertCircleIcon />
          <AlertDescription>{phase.message}</AlertDescription>
        </Alert>
      )}
      <div className="flex justify-end">
        <Button type="submit" disabled={busy}>
          {busy ? (
            <Spinner data-icon="inline-start" />
          ) : (
            <UploadIcon data-icon="inline-start" />
          )}
          {t("stream.uploadFile")}
        </Button>
      </div>
    </form>
  )
}
