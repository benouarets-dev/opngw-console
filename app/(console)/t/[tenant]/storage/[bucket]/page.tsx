import { AlertCircleIcon } from "lucide-react"

import { ScrollLink } from "@/components/app/link"
import { RowActions } from "@/components/app/row-actions"
import { type BrowserFile, FileBrowser } from "@/components/opngw/file-browser"
import { PageHeader } from "@/components/opngw/page-header"
import { Alert, AlertDescription } from "@/components/ui/alert"
import { formatBytes } from "@/lib/bytes"
import { ApiError, load } from "@/lib/control"
import { getLocale, getT } from "@/lib/i18n/server"
import { canWrite, getTenant } from "@/lib/session"
import type { BucketListing, BucketUsage } from "@/lib/types"

import { deleteObject } from "../actions"
import { BucketTabs } from "./tabs"
import { UploadButton } from "./upload-button"

/** Objects of one page of the browser. */
const PAGE = 100

/** The file browser's icon kind from the key's extension. */
function fileType(key: string): BrowserFile["type"] {
  const ext = key.slice(key.lastIndexOf(".") + 1).toLowerCase()
  if (/^(png|jpe?g|gif|webp|avif|svg|ico|bmp)$/.test(ext)) return "image"
  if (ext === "pdf") return "pdf"
  if (/^(txt|md|csv|json|xml|ya?ml|html?|css|m?js|ts|log|toml)$/.test(ext))
    return "text"
  return "other"
}

/**
 * The objects of a bucket (ADR-0105), folder by folder (`?prefix=`), a page at a time (`?token=`
 * from the previous page), with uploads, downloads, metadata and removal.
 */
export default async function BucketPage({
  params,
  searchParams,
}: {
  params: Promise<{ tenant: string; bucket: string }>
  searchParams: Promise<{ prefix?: string; token?: string; download?: string }>
}) {
  const [{ tenant, bucket: raw }, query] = await Promise.all([
    params,
    searchParams,
  ])
  const bucket = decodeURIComponent(raw)
  const prefix = query.prefix ?? ""
  const { entry } = await getTenant(tenant)
  const writable = canWrite(entry)
  const base = `/t/${tenant}/storage/${encodeURIComponent(bucket)}`
  const api = `/tenants/${tenant}/storage/buckets/${encodeURIComponent(bucket)}`
  const search = new URLSearchParams({ prefix, limit: String(PAGE) })
  if (query.token) search.set("token", query.token)
  const [t, locale] = await Promise.all([getT(), getLocale()])
  let listing: BucketListing
  let usage: BucketUsage | null
  try {
    ;[listing, usage] = await Promise.all([
      load<BucketListing>(`${api}/objects?${search}`),
      prefix || query.token
        ? Promise.resolve(null)
        : load<BucketUsage>(`${api}/usage`),
    ])
  } catch (error) {
    if (error instanceof ApiError && error.status !== 404) {
      return (
        <>
          <PageHeader title={bucket} />
          <Alert variant="destructive">
            <AlertCircleIcon />
            <AlertDescription>{error.message}</AlertDescription>
          </Alert>
        </>
      )
    }
    throw error
  }
  const date = new Intl.DateTimeFormat(locale, {
    dateStyle: "medium",
    timeStyle: "short",
  })
  const at = (p: string) =>
    p ? `${base}?${new URLSearchParams({ prefix: p })}` : base
  // Breadcrumbs: the bucket, then each folder of the prefix.
  const parts = prefix.split("/").filter(Boolean)
  const crumbs = [
    { label: bucket, href: at("") },
    ...parts.map((part, i) => ({
      label: part,
      href: at(`${parts.slice(0, i + 1).join("/")}/`),
    })),
  ]
  return (
    <>
      <PageHeader
        title={bucket}
        description={t("storage.browseHint")}
        meta={
          usage
            ? t(usage.complete ? "storage.usage" : "storage.usageAtLeast", {
                objects: new Intl.NumberFormat(locale).format(usage.objects),
                bytes: formatBytes(locale, usage.bytes),
              })
            : undefined
        }
      >
        {writable && (
          <UploadButton tenant={tenant} bucket={bucket} prefix={prefix} />
        )}
      </PageHeader>
      <BucketTabs tenant={tenant} bucket={bucket} value="objects" />
      {query.download === "failed" && (
        <Alert variant="destructive">
          <AlertCircleIcon />
          <AlertDescription>{t("storage.downloadFailed")}</AlertDescription>
        </Alert>
      )}
      <FileBrowser
        className="w-full"
        view="table"
        linkAs={ScrollLink}
        path={crumbs.map((crumb) => ({ name: crumb.label, href: crumb.href }))}
        folders={listing.folders.map((folder) => ({
          id: `folder:${folder}`,
          name: folder.slice(prefix.length),
          href: at(folder),
        }))}
        files={listing.objects.map((object) => ({
          id: `object:${object.key}`,
          name: object.key.slice(prefix.length),
          href: `${base}/object?${new URLSearchParams({ key: object.key })}`,
          type: fileType(object.key),
          size: formatBytes(locale, object.size),
          updated: object.last_modified
            ? date.format(new Date(object.last_modified))
            : "",
        }))}
        rowActions={(item) => {
          if (item.kind === "folder") return null
          const key = prefix + item.file.name
          const keyQuery = new URLSearchParams({ key })
          return (
            <RowActions
              label={t("storage.actionsFor", { name: item.file.name })}
              actions={[
                {
                  kind: "link",
                  label: t("storage.download"),
                  href: `${base}/download?${keyQuery}`,
                  download: item.file.name,
                },
                {
                  kind: "copy",
                  label: t("storage.copyKey"),
                  value: key,
                  success: t("common.copied"),
                },
                ...(writable
                  ? [
                      {
                        label: t("storage.deleteObject"),
                        action: deleteObject.bind(
                          null,
                          tenant,
                          bucket,
                          key,
                          undefined
                        ),
                        destructive: true,
                        confirm: t("storage.deleteObjectConfirm", { key }),
                      },
                    ]
                  : []),
              ]}
            />
          )
        }}
        cursor={query.token}
        nextCursor={listing.next_token}
        prevCursor={null}
        pageHref={(cursor) => {
          const search = new URLSearchParams({ prefix })
          if (cursor) search.set("token", String(cursor))
          return `${base}?${search}`
        }}
        labels={{
          breadcrumb: t("storage.folders"),
          name: t("common.name"),
          size: t("storage.size"),
          updated: t("storage.modified"),
          emptyTitle: t(prefix ? "storage.emptyFolder" : "storage.emptyBucket"),
          emptyDescription: writable ? t("storage.emptyHint") : "",
          actionsColumn: t("common.actions"),
        }}
        pagerLabels={{
          pages: t("pager.label"),
          previous: t("pager.previous"),
          next: t("pager.next"),
        }}
      />
    </>
  )
}
