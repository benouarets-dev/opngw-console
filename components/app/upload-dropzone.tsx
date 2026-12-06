"use client"

import { UploadDropzone as BaseUploadDropzone } from "@/components/opngw/upload-dropzone"
import { useI18n } from "@/lib/i18n/client"

/** @opngw/upload-dropzone with the texts of this app (callers override title, hint and buttons). */
export function UploadDropzone(
  props: React.ComponentProps<typeof BaseUploadDropzone>
) {
  const { t } = useI18n()
  return (
    <BaseUploadDropzone
      {...props}
      labels={{
        title: t("dropzone.title"),
        hint: t("dropzone.hint"),
        choose: t("dropzone.choose"),
        upload: t("dropzone.upload"),
        uploading: t("dropzone.uploading"),
        uploaded: t("dropzone.uploaded"),
        remove: t("dropzone.remove"),
        queued: t("dropzone.queued"),
        ready: t("dropzone.ready"),
        cancel: t("dropzone.cancel"),
        canceled: t("dropzone.canceled"),
        retry: t("dropzone.retry"),
        failed: t("dropzone.failed"),
        tooLarge: t("dropzone.tooLarge"),
        completing: t("dropzone.completing"),
        progress: t("dropzone.progress"),
        ...props.labels,
      }}
    />
  )
}
