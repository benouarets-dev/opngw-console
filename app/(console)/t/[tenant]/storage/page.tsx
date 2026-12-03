import { HardDriveIcon, Trash2Icon } from "lucide-react"

import { ActionForm } from "@/components/page/action-form"
import { ListToolbar } from "@/components/page/list-toolbar"
import { NameCell } from "@/components/page/name-cell"
import { NewButton } from "@/components/page/new-button"
import { PageHeader } from "@/components/page/page-header"
import { Pager } from "@/components/page/pager"
import { ResourceCard } from "@/components/page/resource-grid"
import { ResourceList } from "@/components/page/resource-list"
import type { View } from "@/components/page/view-toggle"
import { load } from "@/lib/control"
import { getLocale, getT } from "@/lib/i18n/server"
import { listUrl, newestFirst, oneOf } from "@/lib/list"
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
  searchParams: Promise<{
    q?: string
    page?: string
    sort?: string
    view?: string
  }>
}) {
  const [{ tenant }, query] = await Promise.all([params, searchParams])
  const { entry } = await getTenant(tenant)
  const page = pageOf(query.page)
  const view: View = query.view === "grid" ? "grid" : "list"
  const sort = oneOf(["newest"] as const, query.sort)
  const state = { q: query.q, sort, view: view === "grid" ? view : undefined }
  const url = listUrl(state)
  // The API sorts by name only: another sort loads up to 200 buckets and sorts and pages here.
  const local = !!sort
  const search = new URLSearchParams({
    q: query.q ?? "",
    offset: local ? "0" : String((page - 1) * PAGE_SIZE),
    limit: local ? "200" : String(PAGE_SIZE),
  })
  const [t, locale, loaded] = await Promise.all([
    getT(),
    getLocale(),
    load<{ buckets: StorageBucket[]; total: number }>(
      `/tenants/${tenant}/storage/buckets?${search}`
    ),
  ])
  const list = local
    ? {
        buckets: [...loaded.buckets]
          .sort((a, b) => newestFirst(a.created_at, b.created_at))
          .slice((page - 1) * PAGE_SIZE, page * PAGE_SIZE),
        total: loaded.buckets.length,
      }
    : loaded
  const writable = canWrite(entry)
  const date = new Intl.DateTimeFormat(locale, { dateStyle: "medium" })
  const newBucket = writable && (
    <NewButton href={`/t/${tenant}/storage/new`}>
      {t("storage.newBucket")}
    </NewButton>
  )
  return (
    <>
      <PageHeader title={t("storage.title")} description={t("storage.hint")}>
        {newBucket}
      </PageHeader>
      <ResourceList
        view={view}
        id="storage-buckets"
        toolbar={
          <ListToolbar
            state={state}
            view={view}
            sorts={[
              { label: t("common.name") },
              { value: "newest", label: t("filter.newest") },
            ]}
          />
        }
        filtered={!!query.q}
        columns={[
          {
            id: "name",
            header: t("common.name"),
            sortHref: url({ sort: undefined }),
            sorted: !sort ? "asc" : undefined,
          },
          {
            id: "created",
            header: t("storage.created"),
            sortHref: url({ sort: "newest" }),
            sorted: sort === "newest" ? "desc" : undefined,
          },
          { id: "actions", header: "", align: "right", className: "w-0" },
        ]}
        empty={t("storage.emptyBuckets")}
        emptyIcon={HardDriveIcon}
        emptyAction={newBucket}
        rows={list.buckets.map((b) => ({
          id: b.id,
          cells: {
            name: (
              <NameCell
                icon={HardDriveIcon}
                href={`/t/${tenant}/storage/${encodeURIComponent(b.name)}`}
              >
                {b.name}
              </NameCell>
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
        cards={list.buckets.map((b) => (
          <ResourceCard
            key={b.id}
            icon={HardDriveIcon}
            href={`/t/${tenant}/storage/${encodeURIComponent(b.name)}`}
            title={b.name}
            meta={t("storage.bucketKind")}
            footer={date.format(new Date(b.created_at))}
          />
        ))}
        footer={<Pager page={page} total={list.total} params={state} />}
      />
    </>
  )
}
