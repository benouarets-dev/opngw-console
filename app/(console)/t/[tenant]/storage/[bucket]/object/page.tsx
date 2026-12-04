import { DownloadIcon, Trash2Icon } from "lucide-react"
import { notFound } from "next/navigation"

import { ActionForm } from "@/components/app/action-form"
import { DetailList } from "@/components/opngw/detail-list"
import { PageHeader } from "@/components/opngw/page-header"
import { Button } from "@/components/ui/button"
import { formatBytes } from "@/lib/bytes"
import { ApiError, load } from "@/lib/control"
import { getLocale, getT } from "@/lib/i18n/server"
import { canWrite, getTenant } from "@/lib/session"
import type { BucketObjectInfo } from "@/lib/types"

import { deleteObject } from "../../actions"

/** An object's metadata (ADR-0105): size, type, ETag, stored headers and user metadata. */
export default async function ObjectPage({
  params,
  searchParams,
}: {
  params: Promise<{ tenant: string; bucket: string }>
  searchParams: Promise<{ key?: string }>
}) {
  const [{ tenant, bucket: raw }, query] = await Promise.all([
    params,
    searchParams,
  ])
  const bucket = decodeURIComponent(raw)
  const key = query.key ?? ""
  if (!key) notFound()
  const { entry } = await getTenant(tenant)
  const [t, locale] = await Promise.all([getT(), getLocale()])
  const base = `/t/${tenant}/storage/${encodeURIComponent(bucket)}`
  let info: BucketObjectInfo
  try {
    info = await load<BucketObjectInfo>(
      `/tenants/${tenant}/storage/buckets/${encodeURIComponent(bucket)}/object?${new URLSearchParams({ key })}`
    )
  } catch (error) {
    if (error instanceof ApiError && error.status === 404) notFound()
    throw error
  }
  const folder = key.includes("/") ? key.slice(0, key.lastIndexOf("/") + 1) : ""
  const back = folder
    ? `${base}?${new URLSearchParams({ prefix: folder })}`
    : base
  const headers = Object.entries(info.headers)
  return (
    <>
      <PageHeader
        title={key.slice(folder.length)}
        description={`${bucket}/${key}`}
      >
        <Button
          variant="outline"
          nativeButton={false}
          render={
            <a
              href={`${base}/download?${new URLSearchParams({ key })}`}
              download
            />
          }
        >
          <DownloadIcon data-icon="inline-start" />
          {t("storage.download")}
        </Button>
        {canWrite(entry) && (
          <ActionForm
            action={deleteObject.bind(null, tenant, bucket, key, back)}
            submit={t("storage.deleteObject")}
            confirm={t("storage.deleteObjectConfirm", { key })}
            icon={<Trash2Icon />}
            variant="destructive"
          />
        )}
      </PageHeader>
      <DetailList
        title={t("storage.metadata")}
        items={[
          { label: t("storage.size"), value: formatBytes(locale, info.size) },
          { label: t("storage.contentType"), value: info.content_type || "—" },
          {
            label: t("storage.modified"),
            value: info.last_modified
              ? new Intl.DateTimeFormat(locale, {
                  dateStyle: "medium",
                  timeStyle: "short",
                }).format(new Date(info.last_modified))
              : "—",
          },
          {
            label: "ETag",
            value: (
              <span className="font-mono text-xs break-all">{info.etag}</span>
            ),
          },
          ...headers.map(([name, value]) => ({
            label: name,
            value: <span className="font-mono text-xs break-all">{value}</span>,
          })),
        ]}
      />
    </>
  )
}
