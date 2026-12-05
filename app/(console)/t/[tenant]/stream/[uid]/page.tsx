import {
  ClockIcon,
  DownloadIcon,
  RefreshCwIcon,
  SubtitlesIcon,
  Trash2Icon,
} from "lucide-react"
import type { Metadata } from "next"
import { notFound } from "next/navigation"

import { ActionForm } from "@/components/app/action-form"
import { CopyValue } from "@/components/app/copy-button"
import { DataTable } from "@/components/app/data-table"
import { SectionCard } from "@/components/app/section-card"
import { DangerZone } from "@/components/opngw/danger-zone"
import { DetailList } from "@/components/opngw/detail-list"
import { PageHeader } from "@/components/opngw/page-header"
import { StatusBadge } from "@/components/opngw/status-badge"
import { CheckboxField, TextField } from "@/components/page/fields"
import { Alert, AlertDescription, AlertTitle } from "@/components/ui/alert"
import { Button } from "@/components/ui/button"
import { formatBytes } from "@/lib/bytes"
import { getLocale, getT } from "@/lib/i18n/server"
import { canWrite, getTenant } from "@/lib/session"
import type { StreamCaption, StreamDownloads, StreamVideo } from "@/lib/types"

import {
  createDownload,
  deleteCaption,
  deleteDownload,
  deleteVideo,
  updateVideo,
  uploadCaption,
} from "../actions"
import {
  formatDuration,
  loadResult,
  NotConfigured,
  streamPath,
  VideoState,
  videoName,
} from "../shared"
import { PlayerFrame, SignedPlayer } from "./signed-player"

type Props = { params: Promise<{ tenant: string; uid: string }> }

export async function generateMetadata({ params }: Props): Promise<Metadata> {
  const { tenant, uid } = await params
  const video = await loadResult<StreamVideo>(
    streamPath(tenant, `/${encodeURIComponent(uid)}`)
  )
  return { title: video ? videoName(video) : uid }
}

/**
 * One Stream video (opngw ADR-0131): the player (the `…/watch` page in an iframe; with signed
 * URLs after signing a token), its facts and playback URLs, its settings, the MP4 download,
 * captions and deletion.
 */
export default async function StreamVideoPage({ params }: Props) {
  const { tenant, uid } = await params
  const base = streamPath(tenant, `/${encodeURIComponent(uid)}`)
  const [{ entry }, t, locale, video] = await Promise.all([
    getTenant(tenant),
    getT(),
    getLocale(),
    loadResult<StreamVideo>(base),
  ])
  if (!video) {
    // 404 for an unknown video; a missing Stream shows the notice.
    const all = await loadResult<unknown>(`${streamPath(tenant)}?limit=1`)
    if (all) notFound()
    return <NotConfigured />
  }
  const ready = video.status.state === "ready"
  const [downloads, captions] = await Promise.all([
    ready ? loadResult<StreamDownloads>(`${base}/downloads`) : null,
    loadResult<StreamCaption[]>(`${base}/captions`),
  ])
  const writable = canWrite(entry)
  const time = new Intl.DateTimeFormat(locale, {
    dateStyle: "medium",
    timeStyle: "short",
  })
  const at = (value: string | null) =>
    value ? time.format(new Date(value)) : "–"
  const name = videoName(video)
  const download = downloads?.default
  const page = `/t/${tenant}/stream/${encodeURIComponent(uid)}`

  return (
    <div className="flex flex-col gap-6">
      <PageHeader
        title={name}
        description={<code className="font-mono text-xs">{video.uid}</code>}
        badge={<VideoState video={video} />}
      />

      <SectionCard title={t("stream.player")}>
        {ready && video.preview ? (
          video.requireSignedURLs ? (
            <SignedPlayer
              tenant={tenant}
              uid={video.uid}
              preview={video.preview}
              hls={video.playback.hls}
              title={name}
            />
          ) : (
            <PlayerFrame src={video.preview} title={name} />
          )
        ) : (
          <Alert>
            <ClockIcon />
            <AlertTitle>
              {video.status.state === "error"
                ? t("stream.failed")
                : t("stream.notReady")}
            </AlertTitle>
            <AlertDescription className="flex flex-col items-start gap-2">
              <span>
                {video.status.state === "error"
                  ? video.status.errorReasonText || video.status.errorReasonCode
                  : t("stream.notReadyHint")}
              </span>
              <Button
                size="sm"
                variant="outline"
                nativeButton={false}
                render={<a href={page} />}
              >
                <RefreshCwIcon data-icon="inline-start" />
                {t("stream.refresh")}
              </Button>
            </AlertDescription>
          </Alert>
        )}
      </SectionCard>

      <DetailList
        columns={3}
        items={[
          {
            label: t("stream.duration"),
            value: formatDuration(video.duration),
          },
          {
            label: t("stream.size"),
            value: video.size > 0 ? formatBytes(locale, video.size) : "–",
          },
          {
            label: t("stream.dimensions"),
            value:
              video.input.width && video.input.height
                ? `${video.input.width} × ${video.input.height}`
                : "–",
          },
          { label: t("common.created"), value: at(video.created) },
          { label: t("stream.uploadedAt"), value: at(video.uploaded) },
          { label: t("stream.readyAt"), value: at(video.readyToStreamAt) },
          { label: t("stream.creator"), value: video.creator || "–" },
          {
            label: t("stream.signedUrls"),
            value: video.requireSignedURLs ? t("common.yes") : t("common.no"),
          },
          {
            label: t("stream.allowedOrigins"),
            value:
              video.allowedOrigins.length > 0
                ? video.allowedOrigins.join(", ")
                : t("common.any"),
          },
        ]}
      />

      <SectionCard
        title={t("stream.playback")}
        description={
          video.requireSignedURLs
            ? t("stream.playbackSignedHint")
            : t("stream.playbackHint")
        }
      >
        <DetailList
          columns={1}
          items={[
            {
              label: "HLS",
              value: <CopyValue value={video.playback.hls} />,
            },
            {
              label: "DASH",
              value: <CopyValue value={video.playback.dash} />,
            },
            ...(video.preview
              ? [
                  {
                    label: t("stream.preview"),
                    value: <CopyValue value={video.preview} />,
                  },
                ]
              : []),
            ...(video.thumbnail
              ? [
                  {
                    label: t("stream.thumbnail"),
                    value: <CopyValue value={video.thumbnail} />,
                  },
                ]
              : []),
          ]}
        />
      </SectionCard>

      {writable && (
        <ActionForm
          action={updateVideo.bind(null, tenant, video.uid)}
          title={t("stream.videoSettings")}
          description={t("stream.videoSettingsHint")}
          submit={t("common.save")}
        >
          <div className="grid gap-4 md:grid-cols-2">
            <TextField
              name="name"
              id="video-name"
              defaultValue={typeof video.meta?.name === "string" ? name : ""}
              label={t("stream.name")}
            />
            <TextField
              name="thumbnailTimestampPct"
              id="video-thumbnail"
              type="number"
              min={0}
              max={100}
              step="any"
              defaultValue={Math.round(video.thumbnailTimestampPct * 1000) / 10}
              label={t("stream.thumbnailPct")}
              description={t("stream.thumbnailPctHint")}
            />
            <TextField
              name="allowedOrigins"
              id="video-origins"
              defaultValue={video.allowedOrigins.join(", ")}
              placeholder="example.com, *.example.com"
              label={t("stream.allowedOrigins")}
              description={t("stream.allowedOriginsHint")}
            />
            <CheckboxField
              name="requireSignedURLs"
              id="video-signed"
              defaultChecked={video.requireSignedURLs}
              label={t("stream.requireSigned")}
              description={t("stream.requireSignedHint")}
            />
          </div>
        </ActionForm>
      )}

      {ready && (
        <SectionCard
          title={t("stream.download")}
          description={t("stream.downloadHint")}
          action={
            writable &&
            (download ? (
              <ActionForm
                action={deleteDownload.bind(null, tenant, video.uid)}
                submit={t("stream.removeDownload")}
                confirm={t("stream.removeDownloadConfirm")}
                icon={<Trash2Icon />}
                variant="destructive"
              />
            ) : (
              <ActionForm
                action={createDownload.bind(null, tenant, video.uid)}
                submit={t("stream.createDownload")}
                variant="outline"
                size="sm"
                success={t("stream.downloadStarted")}
              />
            ))
          }
        >
          {download ? (
            <div className="flex flex-col gap-2 text-sm">
              <span className="flex items-center gap-2">
                <StatusBadge
                  tone={
                    download.status === "ready"
                      ? "success"
                      : download.status === "error"
                        ? "danger"
                        : "warning"
                  }
                  pulse={download.status === "inprogress"}
                >
                  {t(`stream.downloadState.${download.status}`)}
                </StatusBadge>
                {download.status === "inprogress" && (
                  <Button
                    size="sm"
                    variant="ghost"
                    nativeButton={false}
                    render={<a href={page} />}
                  >
                    <RefreshCwIcon data-icon="inline-start" />
                    {t("stream.refresh")}
                  </Button>
                )}
              </span>
              {download.status === "ready" && (
                <span className="flex items-center gap-2">
                  <DownloadIcon className="size-4 text-muted-foreground" />
                  <CopyValue value={download.url} />
                </span>
              )}
            </div>
          ) : (
            <p className="text-sm text-muted-foreground">
              {t("stream.noDownload")}
            </p>
          )}
        </SectionCard>
      )}

      <SectionCard
        title={t("stream.captions")}
        description={t("stream.captionsHint")}
      >
        <div className="flex flex-col gap-4">
          <DataTable
            id="stream-captions"
            bare
            columns={[
              { id: "language", header: t("stream.language") },
              { id: "label", header: t("common.name") },
              { id: "status", header: t("common.status") },
              { id: "actions", header: "", align: "right", className: "w-0" },
            ]}
            empty={t("stream.noCaptions")}
            emptyIcon={SubtitlesIcon}
            rows={(captions ?? []).map((c) => ({
              id: c.language,
              cells: {
                language: (
                  <code className="font-mono text-xs">{c.language}</code>
                ),
                label: c.label,
                status: (
                  <StatusBadge tone={c.status === "ready" ? "success" : "info"}>
                    {c.status}
                  </StatusBadge>
                ),
                actions: writable ? (
                  <ActionForm
                    action={deleteCaption.bind(
                      null,
                      tenant,
                      video.uid,
                      c.language
                    )}
                    submit={t("stream.deleteCaption")}
                    confirm={t("stream.deleteCaptionConfirm", {
                      language: c.language,
                    })}
                    icon={<Trash2Icon />}
                    variant="destructive"
                  />
                ) : null,
              },
            }))}
          />
          {writable && (
            <ActionForm
              action={uploadCaption.bind(null, tenant, video.uid)}
              submit={t("stream.uploadCaption")}
              success={t("stream.captionUploaded")}
            >
              <div className="grid gap-4 md:grid-cols-2">
                <TextField
                  name="language"
                  id="caption-language"
                  required
                  placeholder="en"
                  pattern="[A-Za-z0-9\-]{2,35}"
                  label={t("stream.language")}
                  description={t("stream.languageHint")}
                />
                <TextField
                  name="file"
                  id="caption-file"
                  type="file"
                  accept=".vtt,text/vtt"
                  required
                  label={t("stream.captionFile")}
                />
              </div>
            </ActionForm>
          )}
        </div>
      </SectionCard>

      {writable && (
        <DangerZone
          title={t("stream.dangerZone")}
          rows={[
            {
              title: t("stream.deleteVideo"),
              description: t("stream.deleteVideoHint"),
              action: (
                <ActionForm
                  action={deleteVideo.bind(null, tenant, video.uid)}
                  submit={t("stream.deleteVideo")}
                  confirm={t("stream.deleteVideoConfirm", { name })}
                  variant="destructive"
                  success={false}
                />
              ),
            },
          ]}
        />
      )}
    </div>
  )
}
