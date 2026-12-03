"use client"

import { AlertCircleIcon, TriangleAlertIcon, UploadIcon } from "lucide-react"
import { useRouter } from "next/navigation"
import * as React from "react"

import { TextField } from "@/components/page/fields"
import { ProgressMeter } from "@/components/page/form-controls"
import { Alert, AlertDescription } from "@/components/ui/alert"
import { Button } from "@/components/ui/button"
import {
  Dialog,
  DialogContent,
  DialogDescription,
  DialogHeader,
  DialogTitle,
  DialogTrigger,
} from "@/components/ui/dialog"
import { Spinner } from "@/components/ui/spinner"
import { useI18n } from "@/lib/i18n/client"

/**
 * Import of a dump into a PostgreSQL instance (ADR-0080). The file streams through the console's
 * route handler to the management API (XMLHttpRequest for the upload progress); the import then
 * runs as a job, which the page follows. The dialog cannot close while uploading.
 */
export function PostgresImport({
  action,
  resource,
  disabled,
}: {
  /** The route handler that takes the upload. */
  action: string
  /** The name to type as confirmation. */
  resource: string
  disabled?: boolean
}) {
  const { t } = useI18n()
  const router = useRouter()
  const [open, setOpen] = React.useState(false)
  const [progress, setProgress] = React.useState<{
    sent: number
    total: number
  } | null>(null)
  const [error, setError] = React.useState<string | null>(null)

  function submit(event: React.FormEvent<HTMLFormElement>) {
    event.preventDefault()
    const form = new FormData(event.currentTarget)
    const file = form.get("dump")
    if (!(file instanceof File) || file.size === 0) return
    const query = new URLSearchParams({
      confirm: String(form.get("confirm") ?? "").trim(),
      file_name: file.name,
    })
    setError(null)
    setProgress({ sent: 0, total: file.size })
    const request = new XMLHttpRequest()
    request.open("POST", `${action}?${query}`)
    request.setRequestHeader("content-type", "application/octet-stream")
    request.upload.onprogress = (e) =>
      setProgress({ sent: e.loaded, total: e.total || file.size })
    request.onload = () => {
      setProgress(null)
      if (request.status >= 200 && request.status < 300) {
        setOpen(false)
        router.refresh()
        return
      }
      let message = request.statusText
      try {
        message = JSON.parse(request.responseText)?.message ?? message
      } catch {}
      setError(request.status === 413 ? t("postgres.importTooLarge") : message)
    }
    request.onerror = () => {
      setProgress(null)
      setError(t("postgres.importFailed"))
    }
    request.send(file)
  }

  const mib = (bytes: number) => (bytes / 1024 / 1024).toFixed(1)
  return (
    <Dialog open={open} onOpenChange={(next) => !progress && setOpen(next)}>
      <DialogTrigger render={<Button variant="outline" disabled={disabled} />}>
        <UploadIcon data-icon="inline-start" />
        {t("postgres.import")}
      </DialogTrigger>
      <DialogContent className="sm:max-w-lg">
        <DialogHeader>
          <DialogTitle>{t("postgres.import")}</DialogTitle>
          <DialogDescription>{t("postgres.importHint")}</DialogDescription>
        </DialogHeader>
        <form onSubmit={submit} className="flex flex-col gap-4">
          <Alert variant="destructive">
            <TriangleAlertIcon />
            <AlertDescription>{t("postgres.importWarning")}</AlertDescription>
          </Alert>
          <TextField
            id="postgres-dump"
            name="dump"
            type="file"
            accept=".dump,.sql,.backup"
            label={t("postgres.importFile")}
            description={t("postgres.importFileHint")}
            required
          />
          <TextField
            id="postgres-confirm"
            name="confirm"
            label={t("postgres.importConfirm", { name: resource })}
            required
            autoComplete="off"
            className="font-mono"
          />
          {progress && (
            <ProgressMeter
              label={t("postgres.uploading")}
              value={progress.sent}
              max={progress.total}
              valueLabel={`${mib(progress.sent)} / ${mib(progress.total)} MiB`}
            />
          )}
          {error && (
            <Alert variant="destructive">
              <AlertCircleIcon />
              <AlertDescription>{error}</AlertDescription>
            </Alert>
          )}
          <Button type="submit" variant="destructive" disabled={!!progress}>
            {progress ? (
              <Spinner data-icon="inline-start" />
            ) : (
              <UploadIcon data-icon="inline-start" />
            )}
            {progress ? t("postgres.uploading") : t("postgres.importSubmit")}
          </Button>
        </form>
      </DialogContent>
    </Dialog>
  )
}
