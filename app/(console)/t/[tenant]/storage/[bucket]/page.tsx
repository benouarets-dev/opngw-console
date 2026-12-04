import {
  AlertCircleIcon,
  ChevronRightIcon,
  DownloadIcon,
  FileIcon,
  FolderIcon,
  HardDriveIcon,
  Trash2Icon,
} from "lucide-react"
import Link from "next/link"

import { ActionForm } from "@/components/page/action-form"
import { DataTable } from "@/components/page/data-table"
import { NameCell } from "@/components/page/name-cell"
import { PageHeader } from "@/components/page/page-header"
import { Alert, AlertDescription } from "@/components/ui/alert"
import { Button } from "@/components/ui/button"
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
  const rows = [
    ...listing.folders.map((folder) => ({
      id: `folder:${folder}`,
      cells: {
        name: (
          <NameCell icon={FolderIcon} href={at(folder)}>
            {folder.slice(prefix.length)}
          </NameCell>
        ),
        size: "",
        modified: "",
        actions: null,
      },
    })),
    ...listing.objects.map((object) => {
      const keyQuery = new URLSearchParams({ key: object.key })
      return {
        id: `object:${object.key}`,
        cells: {
          name: (
            <NameCell icon={FileIcon} href={`${base}/object?${keyQuery}`}>
              {object.key.slice(prefix.length)}
            </NameCell>
          ),
          size: formatBytes(locale, object.size),
          modified: object.last_modified
            ? date.format(new Date(object.last_modified))
            : "",
          actions: (
            <div className="flex justify-end gap-1">
              <Button
                variant="ghost"
                size="icon-sm"
                aria-label={t("storage.download")}
                nativeButton={false}
                render={<a href={`${base}/download?${keyQuery}`} download />}
              >
                <DownloadIcon />
              </Button>
              {writable && (
                <ActionForm
                  action={deleteObject.bind(
                    null,
                    tenant,
                    bucket,
                    object.key,
                    undefined
                  )}
                  submit={t("storage.deleteObject")}
                  confirm={t("storage.deleteObjectConfirm", {
                    key: object.key,
                  })}
                  icon={<Trash2Icon />}
                  variant="destructive"
                />
              )}
            </div>
          ),
        },
      }
    }),
  ]
  const next = listing.next_token
    ? `${base}?${new URLSearchParams({ prefix, token: listing.next_token })}`
    : null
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
      <nav
        aria-label={t("storage.folders")}
        className="flex flex-wrap items-center gap-1 text-sm text-muted-foreground"
      >
        <HardDriveIcon className="size-4" />
        {crumbs.map((crumb, i) => (
          <span key={crumb.href} className="flex items-center gap-1">
            {i > 0 && <ChevronRightIcon className="size-3.5" />}
            {i === crumbs.length - 1 ? (
              <span className="font-medium text-foreground">{crumb.label}</span>
            ) : (
              <Link href={crumb.href} className="hover:underline">
                {crumb.label}
              </Link>
            )}
          </span>
        ))}
      </nav>
      <DataTable
        id="bucket-objects"
        columns={[
          { id: "name", header: t("common.name") },
          { id: "size", header: t("storage.size"), align: "right" },
          { id: "modified", header: t("storage.modified") },
          { id: "actions", header: "", align: "right", className: "w-0" },
        ]}
        rows={rows}
        empty={t(prefix ? "storage.emptyFolder" : "storage.emptyBucket")}
        emptyIcon={FolderIcon}
        footer={
          (query.token || next) && (
            <div className="flex justify-end gap-2">
              {query.token && (
                <Button
                  variant="outline"
                  size="sm"
                  nativeButton={false}
                  render={<Link href={at(prefix)} />}
                >
                  {t("storage.firstPage")}
                </Button>
              )}
              {next && (
                <Button
                  variant="outline"
                  size="sm"
                  nativeButton={false}
                  render={<Link href={next} />}
                >
                  {t("storage.nextPage")}
                </Button>
              )}
            </div>
          )
        }
      />
    </>
  )
}
