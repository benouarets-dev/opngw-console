import type { Metadata } from "next"

import { ActionForm } from "@/components/app/action-form"
import { SectionCard } from "@/components/app/section-card"
import { PageHeader } from "@/components/opngw/page-header"
import { CheckboxField, TextField } from "@/components/page/fields"
import { Alert, AlertDescription } from "@/components/ui/alert"
import { getT } from "@/lib/i18n/server"
import { canWrite, getTenant } from "@/lib/session"

import { copyVideo } from "../actions"
import { StreamTabs } from "../shared"
import { FileUpload } from "./file-upload"

export async function generateMetadata(): Promise<Metadata> {
  const t = await getT()
  return { title: t("stream.uploadVideo") }
}

/**
 * New videos (opngw ADR-0131): from a URL the control plane downloads (`copy`, a Server Action),
 * or a file the browser posts to a one-time direct upload URL.
 */
export default async function StreamUploadPage({
  params,
}: {
  params: Promise<{ tenant: string }>
}) {
  const { tenant } = await params
  const [{ entry }, t] = await Promise.all([getTenant(tenant), getT()])
  const writable = canWrite(entry)
  return (
    <div className="flex flex-col gap-6">
      <PageHeader title={t("stream.title")} description={t("stream.hint")} />
      <StreamTabs tenant={tenant} value="upload" />
      {writable ? (
        <>
          <SectionCard
            title={t("stream.uploadFile")}
            description={t("stream.uploadFileHint")}
          >
            <FileUpload tenant={tenant} />
          </SectionCard>
          <ActionForm
            action={copyVideo.bind(null, tenant)}
            title={t("stream.fromUrl")}
            description={t("stream.fromUrlHint")}
            submit={t("stream.startCopy")}
            success={false}
          >
            <div className="grid gap-4 md:grid-cols-2">
              <TextField
                name="url"
                id="copy-url"
                type="url"
                required
                placeholder="https://example.com/video.mp4"
                label={t("stream.url")}
              />
              <TextField
                name="name"
                id="copy-name"
                label={t("stream.name")}
                description={t("stream.nameHint")}
              />
              <CheckboxField
                name="requireSignedURLs"
                id="copy-signed"
                label={t("stream.requireSigned")}
                description={t("stream.requireSignedHint")}
              />
            </div>
          </ActionForm>
        </>
      ) : (
        <Alert>
          <AlertDescription>{t("stream.readOnly")}</AlertDescription>
        </Alert>
      )}
    </div>
  )
}
