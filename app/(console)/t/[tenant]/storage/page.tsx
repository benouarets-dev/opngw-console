import { HardDriveIcon, Trash2Icon } from "lucide-react"

import { ActionForm } from "@/components/page/action-form"
import { CreateDialog } from "@/components/page/create-dialog"
import { DataTable, SearchField } from "@/components/page/data-table"
import { TextField } from "@/components/page/fields"
import { PageHeader } from "@/components/page/page-header"
import { Pager } from "@/components/page/pager"
import { load } from "@/lib/control"
import { getLocale, getT } from "@/lib/i18n/server"
import { PAGE_SIZE, pageOf } from "@/lib/paging"
import { canWrite, getTenant } from "@/lib/session"
import type { StorageBucket } from "@/lib/types"

import { createBucket, deleteBucket } from "./actions"

/** Buckets of the object storage (S3 API, ADR-0060/0061). */
export default async function StoragePage({
  params,
  searchParams,
}: {
  params: Promise<{ tenant: string }>
  searchParams: Promise<{ q?: string; page?: string }>
}) {
  const [{ tenant }, query] = await Promise.all([params, searchParams])
  const { entry } = await getTenant(tenant)
  const page = pageOf(query.page)
  const search = new URLSearchParams({
    q: query.q ?? "",
    offset: String((page - 1) * PAGE_SIZE),
    limit: String(PAGE_SIZE),
  })
  const [t, locale, list] = await Promise.all([
    getT(),
    getLocale(),
    load<{ buckets: StorageBucket[]; total: number }>(
      `/tenants/${tenant}/storage/buckets?${search}`
    ),
  ])
  const writable = canWrite(entry)
  const date = new Intl.DateTimeFormat(locale, { dateStyle: "medium" })
  return (
    <>
      <PageHeader title={t("storage.title")} description={t("storage.hint")}>
        {writable && (
          <CreateDialog
            trigger={t("storage.newBucket")}
            title={t("storage.newBucket")}
            description={t("storage.bucketNameHint")}
            action={createBucket.bind(null, tenant)}
            submit={t("common.create")}
          >
            <TextField
              name="name"
              label={t("common.name")}
              required
              minLength={3}
              maxLength={63}
              pattern="[a-z0-9]([a-z0-9-]*[a-z0-9])?"
              placeholder="media"
              className="font-mono"
            />
          </CreateDialog>
        )}
      </PageHeader>
      <DataTable
        toolbar={
          <SearchField placeholder={t("search.table")} value={query.q} />
        }
        columns={[
          t("common.name"),
          t("storage.created"),
          { label: "", align: "right", className: "w-0" },
        ]}
        empty={t("storage.emptyBuckets")}
        emptyIcon={HardDriveIcon}
        rows={list.buckets.map((b) => ({
          key: b.id,
          cells: [
            <span key="n" className="flex items-center gap-2">
              <HardDriveIcon className="size-4 text-muted-foreground" />
              <code className="font-mono font-medium">{b.name}</code>
            </span>,
            date.format(new Date(b.created_at)),
            writable ? (
              <ActionForm
                key="x"
                action={deleteBucket.bind(null, tenant, b.name)}
                submit={t("storage.deleteBucket")}
                confirm={t("storage.deleteBucketConfirm")}
                icon={<Trash2Icon />}
                variant="destructive"
              />
            ) : null,
          ],
        }))}
        footer={
          <Pager page={page} total={list.total} params={{ q: query.q }} />
        }
      />
    </>
  )
}
