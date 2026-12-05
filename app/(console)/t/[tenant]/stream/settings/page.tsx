import { ImageIcon, KeyRoundIcon, Trash2Icon } from "lucide-react"
import type { Metadata } from "next"

import { ActionForm } from "@/components/app/action-form"
import { CopyValue } from "@/components/app/copy-button"
import { DataTable } from "@/components/app/data-table"
import { SectionCard } from "@/components/app/section-card"
import { DetailList } from "@/components/opngw/detail-list"
import { PageHeader } from "@/components/opngw/page-header"
import { StatusBadge } from "@/components/opngw/status-badge"
import { SelectField, TextField } from "@/components/page/fields"
import { formatBytes } from "@/lib/bytes"
import { getLocale, getT } from "@/lib/i18n/server"
import { canWrite, getTenant } from "@/lib/session"
import type { StreamKey, StreamWatermark, StreamWebhook } from "@/lib/types"

import {
  createKey,
  createWatermark,
  deleteKey,
  deleteWatermark,
  deleteWebhook,
  setWebhook,
} from "../actions"
import { loadResult, NotConfigured, StreamTabs, streamPath } from "../shared"

export async function generateMetadata(): Promise<Metadata> {
  const t = await getT()
  return { title: t("stream.settingsTitle") }
}

const POSITIONS = [
  "upperRight",
  "upperLeft",
  "lowerLeft",
  "lowerRight",
  "center",
] as const

/**
 * Settings of the tenant's Stream (opngw ADR-0131): signing keys for signed playback URLs (the
 * PEM and JWK are shown once), the webhook that reports finished videos (its secret is shown
 * once) and watermark profiles that uploads can use.
 */
export default async function StreamSettingsPage({
  params,
}: {
  params: Promise<{ tenant: string }>
}) {
  const { tenant } = await params
  const [{ entry }, t, locale] = await Promise.all([
    getTenant(tenant),
    getT(),
    getLocale(),
  ])
  const writable = canWrite(entry)
  const [keys, watermarks, webhook] = await Promise.all([
    loadResult<StreamKey[]>(streamPath(tenant, "/keys")),
    loadResult<StreamWatermark[]>(streamPath(tenant, "/watermarks")),
    // The webhook (with its secret) needs write access.
    writable ? loadResult<StreamWebhook>(streamPath(tenant, "/webhook")) : null,
  ])
  const time = new Intl.DateTimeFormat(locale, {
    dateStyle: "medium",
    timeStyle: "short",
  })
  const header = (
    <>
      <PageHeader
        title={t("stream.title")}
        description={t("stream.settingsHint")}
      />
      <StreamTabs tenant={tenant} value="settings" />
    </>
  )
  if (!keys) {
    return (
      <div className="flex flex-col gap-6">
        {header}
        <NotConfigured />
      </div>
    )
  }

  return (
    <div className="flex flex-col gap-6">
      {header}

      <SectionCard
        title={t("stream.keys")}
        description={t("stream.keysHint")}
        action={
          writable && (
            <ActionForm
              action={createKey.bind(null, tenant)}
              submit={t("stream.createKey")}
              variant="outline"
              size="sm"
            />
          )
        }
      >
        <DataTable
          id="stream-keys"
          bare
          columns={[
            { id: "id", header: t("stream.keyId") },
            { id: "created", header: t("common.created") },
            { id: "actions", header: "", align: "right", className: "w-0" },
          ]}
          empty={t("stream.noKeys")}
          emptyIcon={KeyRoundIcon}
          rows={keys.map((k) => ({
            id: k.id,
            cells: {
              id: <CopyValue value={k.id} />,
              created: time.format(new Date(k.created)),
              actions: writable ? (
                <ActionForm
                  action={deleteKey.bind(null, tenant, k.id)}
                  submit={t("stream.revokeKey")}
                  confirm={t("stream.revokeKeyConfirm")}
                  icon={<Trash2Icon />}
                  variant="destructive"
                />
              ) : null,
            },
          }))}
        />
      </SectionCard>

      {writable && (
        <ActionForm
          action={setWebhook.bind(null, tenant)}
          title={t("stream.webhook")}
          description={t("stream.webhookHint")}
          hint={t("stream.webhookSecretHint")}
          submit={webhook ? t("stream.replaceWebhook") : t("stream.setWebhook")}
        >
          <div className="flex flex-col gap-4">
            {webhook && (
              <DetailList
                columns={3}
                items={[
                  {
                    label: t("stream.webhookUrl"),
                    value: <CopyValue value={webhook.notificationUrl} />,
                  },
                  {
                    label: t("stream.webhookModified"),
                    value: time.format(new Date(webhook.modified)),
                  },
                  {
                    label: t("stream.webhookLast"),
                    value: webhook.lastError ? (
                      <StatusBadge tone="danger">
                        {webhook.lastError}
                      </StatusBadge>
                    ) : webhook.lastStatus ? (
                      <StatusBadge
                        tone={webhook.lastStatus < 300 ? "success" : "warning"}
                      >
                        {String(webhook.lastStatus)}
                      </StatusBadge>
                    ) : (
                      "–"
                    ),
                  },
                ]}
              />
            )}
            <TextField
              name="notificationUrl"
              id="webhook-url"
              type="url"
              required
              defaultValue={webhook?.notificationUrl ?? ""}
              placeholder="https://example.com/stream-webhook"
              label={t("stream.webhookUrl")}
            />
          </div>
        </ActionForm>
      )}
      {writable && webhook && (
        <ActionForm
          action={deleteWebhook.bind(null, tenant)}
          title={t("stream.removeWebhook")}
          description={t("stream.removeWebhookHint")}
          submit={t("stream.removeWebhook")}
          confirm={t("stream.removeWebhookConfirm")}
          variant="destructive"
          danger
        />
      )}

      <SectionCard
        title={t("stream.watermarks")}
        description={t("stream.watermarksHint")}
      >
        <div className="flex flex-col gap-4">
          <DataTable
            id="stream-watermarks"
            bare
            columns={[
              { id: "name", header: t("common.name") },
              { id: "uid", header: "UID" },
              { id: "image", header: t("stream.image") },
              { id: "placement", header: t("stream.placement") },
              { id: "created", header: t("common.created") },
              { id: "actions", header: "", align: "right", className: "w-0" },
            ]}
            empty={t("stream.noWatermarks")}
            emptyIcon={ImageIcon}
            rows={(watermarks ?? []).map((w) => ({
              id: w.uid,
              cells: {
                name: w.name || "–",
                uid: <CopyValue value={w.uid} />,
                image: `${w.width} × ${w.height} · ${formatBytes(locale, w.size)}`,
                placement: t("stream.placementValue", {
                  position: t(`stream.position.${w.position}`),
                  opacity: String(w.opacity),
                  padding: String(w.padding),
                  scale: String(w.scale),
                }),
                created: time.format(new Date(w.created)),
                actions: writable ? (
                  <ActionForm
                    action={deleteWatermark.bind(null, tenant, w.uid)}
                    submit={t("stream.deleteWatermark")}
                    confirm={t("stream.deleteWatermarkConfirm")}
                    icon={<Trash2Icon />}
                    variant="destructive"
                  />
                ) : null,
              },
            }))}
          />
          {writable && (
            <ActionForm
              action={createWatermark.bind(null, tenant)}
              submit={t("stream.addWatermark")}
              success={t("stream.watermarkAdded")}
            >
              <div className="grid gap-4 md:grid-cols-3">
                <TextField
                  name="file"
                  id="watermark-file"
                  type="file"
                  accept="image/png,image/jpeg,image/webp"
                  required
                  label={t("stream.image")}
                  description={t("stream.imageHint")}
                />
                <TextField
                  name="name"
                  id="watermark-name"
                  label={t("common.name")}
                />
                <SelectField
                  name="position"
                  id="watermark-position"
                  defaultValue="upperRight"
                  label={t("stream.positionLabel")}
                  options={POSITIONS.map((p) => ({
                    value: p,
                    label: t(`stream.position.${p}`),
                  }))}
                />
                <TextField
                  name="opacity"
                  id="watermark-opacity"
                  type="number"
                  min={0}
                  max={1}
                  step="0.05"
                  defaultValue="1"
                  label={t("stream.opacity")}
                />
                <TextField
                  name="padding"
                  id="watermark-padding"
                  type="number"
                  min={0}
                  max={1}
                  step="0.01"
                  defaultValue="0.05"
                  label={t("stream.padding")}
                />
                <TextField
                  name="scale"
                  id="watermark-scale"
                  type="number"
                  min={0}
                  max={1}
                  step="0.01"
                  defaultValue="0.15"
                  label={t("stream.scale")}
                  description={t("stream.scaleHint")}
                />
              </div>
            </ActionForm>
          )}
        </div>
      </SectionCard>
    </div>
  )
}
