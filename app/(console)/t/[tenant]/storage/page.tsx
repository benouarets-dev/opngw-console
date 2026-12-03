import { HardDriveIcon, Trash2Icon } from "lucide-react"

import { ActionForm } from "@/components/page/action-form"
import { NewButton } from "@/components/page/new-button"
import { DataTable, SearchField } from "@/components/page/data-table"
import { PageHeader } from "@/components/page/page-header"
import { Pager } from "@/components/page/pager"
import { load } from "@/lib/control"
import { getLocale, getT } from "@/lib/i18n/server"
import { PAGE_SIZE, pageOf } from "@/lib/paging"
import { canWrite, getTenant } from "@/lib/session"
import type { StorageBucket } from "@/lib/types"

import { deleteBucket } from "./actions"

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
          <NewButton href={`/t/${tenant}/storage/new`}>
            {t("storage.newBucket")}
          </NewButton>
        )}
      </PageHeader>
      <DataTable
        toolbar={
          <SearchField placeholder={t("search.table")} value={query.q} />
        }
        id="storage-buckets"
        // The API has no sort: these headers sort only the loaded page in the browser.
        columns={[
          { id: "name", header: t("common.name"), sortable: true },
          { id: "created", header: t("storage.created"), sortable: true },
          { id: "actions", header: "", align: "right", className: "w-0" },
        ]}
        empty={t("storage.emptyBuckets")}
        emptyIcon={HardDriveIcon}
        rows={list.buckets.map((b) => ({
          id: b.id,
          sortValues: { name: b.name, created: b.created_at },
          cells: {
            name: (
              <span className="flex items-center gap-2">
                <HardDriveIcon className="size-4 text-muted-foreground" />
                <code className="font-mono font-medium">{b.name}</code>
              </span>
            ),
            created: date.format(new Date(b.created_at)),
            actions: writable ? (
              <ActionForm
                action={deleteBucket.bind(null, tenant, b.name)}
                submit={t("storage.deleteBucket")}
                confirm={t("storage.deleteBucketConfirm")}
                icon={<Trash2Icon />}
                variant="destructive"
              />
            ) : null,
          },
        }))}
        footer={
          <Pager page={page} total={list.total} params={{ q: query.q }} />
        }
      />
    </>
  )
}
