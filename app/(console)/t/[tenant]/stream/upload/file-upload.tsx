"use client"

import { useRouter } from "next/navigation"
import * as React from "react"
import { toast } from "sonner"

import { UploadDropzone } from "@/components/app/upload-dropzone"
import { CheckboxField, TextField } from "@/components/page/fields"
import { FieldGroup } from "@/components/ui/field"
import { useI18n } from "@/lib/i18n/client"

import { createDirectUpload } from "../actions"

/**
 * Uploads a video file from the browser (opngw ADR-0131) with @opngw/upload-dropzone in direct
 * mode: when the upload starts, a Server Action creates a one-time direct upload URL from the
 * fields above, the browser posts the file to it (the endpoint allows any origin) with progress,
 * cancel and retry, then the video's page opens.
 */
export function FileUpload({ tenant }: { tenant: string }) {
  const { t } = useI18n()
  const router = useRouter()
  const form = React.useRef<HTMLFormElement>(null)
  const uids = React.useRef(new Map<string, string>())

  async function target(file: { name: string }) {
    const data = new FormData(form.current ?? undefined)
    const created = await createDirectUpload(tenant, {
      maxDurationSeconds: Number(data.get("maxDurationSeconds") || 0),
      name: String(data.get("name") ?? "").trim() || file.name,
      requireSignedURLs: data.get("requireSignedURLs") === "on",
    })
    if ("error" in created) throw new Error(created.error)
    uids.current.set(file.name, created.uid)
    return {
      url: created.uploadURL,
      method: "POST" as const,
      fileField: "file",
    }
  }

  return (
    <form
      ref={form}
      onSubmit={(event) => event.preventDefault()}
      className="flex flex-col gap-4"
    >
      <FieldGroup className="grid gap-4 sm:grid-cols-2">
        <TextField
          name="name"
          id="upload-name"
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
          label={t("stream.maxDuration")}
          description={t("stream.maxDurationHint")}
        />
        <CheckboxField
          name="requireSignedURLs"
          id="upload-signed"
          label={t("stream.requireSigned")}
          description={t("stream.requireSignedHint")}
        />
      </FieldGroup>
      <UploadDropzone
        className="w-full"
        accept="video/*"
        maxFiles={1}
        getUploadTarget={target}
        onUploaded={(file) => {
          const uid = uids.current.get(file.name)
          toast.success(t("stream.uploaded"))
          if (uid) router.push(`/t/${tenant}/stream/${encodeURIComponent(uid)}`)
        }}
        labels={{
          title: t("stream.dropTitle"),
          hint: t("stream.dropHint"),
          choose: t("stream.chooseVideo"),
          upload: t("stream.uploadFile"),
        }}
      />
    </form>
  )
}
