"use client"

import { UploadIcon } from "lucide-react"
import { useRouter } from "next/navigation"
import * as React from "react"
import { toast } from "sonner"

import { Button } from "@/components/ui/button"
import { Spinner } from "@/components/ui/spinner"
import { useI18n } from "@/lib/i18n/client"

/** Files up to this size go in one request; larger ones in parts of this size. */
const PART = 8 * 1024 * 1024

/**
 * Uploads files into the current folder of a bucket (ADR-0105) through the console's upload
 * route: small files in one request, large ones as a multipart upload, part by part, so no
 * request is larger than a part. An upload that fails halfway is aborted.
 */
export function UploadButton({
  tenant,
  bucket,
  prefix,
}: {
  tenant: string
  bucket: string
  prefix: string
}) {
  const { t } = useI18n()
  const router = useRouter()
  const input = React.useRef<HTMLInputElement>(null)
  const [progress, setProgress] = React.useState<string | null>(null)
  const route = `/t/${encodeURIComponent(tenant)}/storage/${encodeURIComponent(bucket)}/upload`

  async function step(
    query: Record<string, string>,
    body?: BodyInit,
    type?: string
  ): Promise<Record<string, unknown> | null> {
    const response = await fetch(`${route}?${new URLSearchParams(query)}`, {
      method: "POST",
      headers: type ? { "content-type": type } : undefined,
      body,
    })
    const data = await response.json().catch(() => null)
    if (!response.ok) throw new Error(data?.message ?? response.statusText)
    return data
  }

  async function send(file: File) {
    const key = `${prefix}${file.name}`
    const type = file.type || "application/octet-stream"
    if (file.size <= PART) {
      await step({ step: "put", key }, file, type)
      return
    }
    const created = await step({ step: "create", key }, undefined, type)
    const upload = String(created?.upload_id ?? "")
    const parts: { number: number; etag: string }[] = []
    const count = Math.ceil(file.size / PART)
    try {
      for (let number = 1; number <= count; number++) {
        setProgress(
          t("storage.uploadProgress", {
            name: file.name,
            percent: String(Math.floor(((number - 1) / count) * 100)),
          })
        )
        const part = await step(
          { step: "part", key, upload, part: String(number) },
          file.slice((number - 1) * PART, number * PART),
          "application/octet-stream"
        )
        parts.push({ number, etag: String(part?.etag ?? "") })
      }
      await step(
        { step: "complete", key, upload },
        JSON.stringify(parts),
        "application/json"
      )
    } catch (error) {
      await step({ step: "abort", key, upload }).catch(() => null)
      throw error
    }
  }

  async function upload(event: React.ChangeEvent<HTMLInputElement>) {
    const files = Array.from(event.currentTarget.files ?? [])
    event.currentTarget.value = ""
    let stored = 0
    for (const file of files) {
      setProgress(
        t("storage.uploadProgress", { name: file.name, percent: "0" })
      )
      try {
        await send(file)
        stored += 1
      } catch (error) {
        toast.error(
          t("storage.uploadFailed", {
            name: file.name,
            reason: error instanceof Error ? error.message : "",
          })
        )
      }
    }
    setProgress(null)
    if (stored > 0) {
      toast.success(t("storage.uploaded", { count: String(stored) }))
      router.refresh()
    }
  }

  return (
    <>
      <input
        ref={input}
        type="file"
        multiple
        className="hidden"
        onChange={upload}
        aria-label={t("storage.upload")}
      />
      <Button
        disabled={progress !== null}
        onClick={() => input.current?.click()}
      >
        {progress !== null ? (
          <Spinner data-icon="inline-start" />
        ) : (
          <UploadIcon data-icon="inline-start" />
        )}
        {progress ?? t("storage.upload")}
      </Button>
    </>
  )
}
