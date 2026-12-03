import { KeyRoundIcon, Trash2Icon } from "lucide-react"

import { ActionForm } from "@/components/page/action-form"
import { ListToolbar } from "@/components/page/list-toolbar"
import { NameCell } from "@/components/page/name-cell"
import { NewButton } from "@/components/page/new-button"
import { PageHeader } from "@/components/page/page-header"
import { Pager } from "@/components/page/pager"
import { ResourceCard } from "@/components/page/resource-grid"
import { ResourceList } from "@/components/page/resource-list"
import { StatusBadge } from "@/components/page/status-badge"
import type { View } from "@/components/page/view-toggle"
import { load } from "@/lib/control"
import { getLocale, getT } from "@/lib/i18n/server"
import { listUrl, newestFirst, oneOf } from "@/lib/list"
import { PAGE_SIZE, pageOf } from "@/lib/paging"
import { canWrite, getTenant } from "@/lib/session"
import type { StorageKey } from "@/lib/types"

import { deleteKey } from "../actions"

/** S3 access keys of the object storage; the secret is shown once. */
export default async function StorageKeysPage({
  params,
  searchParams,
}: {
  params: Promise<{ tenant: string }>
  searchParams: Promise<{
    q?: string
    page?: string
    sort?: string
    view?: string
    access?: string
  }>
}) {
  const [{ tenant }, query] = await Promise.all([params, searchParams])
  const { entry } = await getTenant(tenant)
  const page = pageOf(query.page)
  const view: View = query.view === "grid" ? "grid" : "list"
  const sort = oneOf(["newest"] as const, query.sort)
  const access = oneOf(["read", "write"] as const, query.access)
  const state = {
    q: query.q,
    sort,
    access,
    view: view === "grid" ? view : undefined,
  }
  const url = listUrl(state)
  // Sorting by date and the access are not parameters of the API: then up to 200 keys are
  // loaded and filtered, sorted and paged here.
  const local = !!sort || !!access
  const search = new URLSearchParams({
    q: query.q ?? "",
    offset: local ? "0" : String((page - 1) * PAGE_SIZE),
    limit: local ? "200" : String(PAGE_SIZE),
  })
  const [t, locale, loaded] = await Promise.all([
    getT(),
    getLocale(),
    load<{ keys: StorageKey[]; total: number }>(
      `/tenants/${tenant}/storage/keys?${search}`
    ),
  ])
  const list = local
    ? (() => {
        const rows = loaded.keys
          .filter((k) => !access || k.write === (access === "write"))
          .sort((a, b) =>
            sort === "newest"
              ? newestFirst(a.created_at, b.created_at)
              : a.name.localeCompare(b.name)
          )
        return {
          keys: rows.slice((page - 1) * PAGE_SIZE, page * PAGE_SIZE),
          total: rows.length,
        }
      })()
    : loaded
  const writable = canWrite(entry)
  const date = new Intl.DateTimeFormat(locale, { dateStyle: "medium" })
  const newKey = writable && (
    <NewButton href={`/t/${tenant}/storage/keys/new`}>
      {t("storage.newKey")}
    </NewButton>
  )
  const accessBadge = (k: StorageKey) => (
    <StatusBadge tone={k.write ? "warning" : "neutral"}>
      {k.write ? t("storage.readWrite") : t("storage.readOnly")}
    </StatusBadge>
  )
  const buckets = (k: StorageKey) =>
    k.all_buckets
      ? t("storage.allBuckets")
      : k.buckets.length
        ? k.buckets.join(", ")
        : t("storage.noBuckets")
  return (
    <>
      <PageHeader
        title={t("storage.keysTitle")}
        description={t("storage.keysHint")}
      >
        {newKey}
      </PageHeader>
      <ResourceList
        view={view}
        id="storage-keys"
        toolbar={
          <ListToolbar
            state={state}
            view={view}
            filters={[
              {
                param: "access",
                options: [
                  { value: "read", label: t("storage.readOnly") },
                  { value: "write", label: t("storage.readWrite") },
                ],
              },
            ]}
            sorts={[
              { label: t("common.name") },
              { value: "newest", label: t("filter.newest") },
            ]}
          />
        }
        filtered={!!query.q || !!access}
        columns={[
          {
            id: "name",
            header: t("common.name"),
            sortHref: url({ sort: undefined }),
            sorted: !sort ? "asc" : undefined,
          },
          { id: "accessKeyId", header: t("storage.accessKeyId") },
          { id: "buckets", header: t("storage.buckets") },
          { id: "access", header: t("storage.access") },
          {
            id: "created",
            header: t("storage.created"),
            sortHref: url({ sort: "newest" }),
            sorted: sort === "newest" ? "desc" : undefined,
          },
          { id: "actions", header: "", align: "right", className: "w-0" },
        ]}
        empty={t("storage.emptyKeys")}
        emptyIcon={KeyRoundIcon}
        emptyAction={newKey}
        rows={list.keys.map((k) => ({
          id: k.id,
          cells: {
            name: <NameCell icon={KeyRoundIcon}>{k.name}</NameCell>,
            accessKeyId: (
              <code className="font-mono text-xs text-muted-foreground">
                {k.id}
              </code>
            ),
            buckets:
              k.all_buckets || k.buckets.length ? (
                buckets(k)
              ) : (
                <span className="text-muted-foreground">{buckets(k)}</span>
              ),
            access: accessBadge(k),
            created: date.format(new Date(k.created_at)),
            actions: writable ? (
              <ActionForm
                action={deleteKey.bind(null, tenant, k.id)}
                submit={t("storage.deleteKey")}
                confirm={t("storage.deleteKeyConfirm")}
                icon={<Trash2Icon />}
                variant="destructive"
              />
            ) : null,
          },
        }))}
        cards={list.keys.map((k) => (
          <ResourceCard
            key={k.id}
            icon={KeyRoundIcon}
            title={k.name}
            status={accessBadge(k)}
            meta={buckets(k)}
            footer={date.format(new Date(k.created_at))}
          />
        ))}
        footer={<Pager page={page} total={list.total} params={state} />}
      />
    </>
  )
}
