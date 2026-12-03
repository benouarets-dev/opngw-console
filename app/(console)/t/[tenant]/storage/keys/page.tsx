import { KeyRoundIcon, Trash2Icon } from "lucide-react"

import { ActionForm } from "@/components/page/action-form"
import { NewButton } from "@/components/page/new-button"
import { DataTable, SearchField } from "@/components/page/data-table"
import { PageHeader } from "@/components/page/page-header"
import { Pager } from "@/components/page/pager"
import { StatusBadge } from "@/components/page/status-badge"
import { load } from "@/lib/control"
import { getLocale, getT } from "@/lib/i18n/server"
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
    load<{ keys: StorageKey[]; total: number }>(
      `/tenants/${tenant}/storage/keys?${search}`
    ),
  ])
  const writable = canWrite(entry)
  const date = new Intl.DateTimeFormat(locale, { dateStyle: "medium" })
  return (
    <>
      <PageHeader
        title={t("storage.keysTitle")}
        description={t("storage.keysHint")}
      >
        {writable && (
          <NewButton href={`/t/${tenant}/storage/keys/new`}>
            {t("storage.newKey")}
          </NewButton>
        )}
      </PageHeader>
      <DataTable
        toolbar={
          <SearchField placeholder={t("search.table")} value={query.q} />
        }
        id="storage-keys"
        // The API has no sort: these headers sort only the loaded page in the browser.
        columns={[
          { id: "name", header: t("common.name"), sortable: true },
          { id: "accessKeyId", header: t("storage.accessKeyId") },
          { id: "buckets", header: t("storage.buckets") },
          { id: "access", header: t("storage.access") },
          { id: "created", header: t("storage.created"), sortable: true },
          { id: "actions", header: "", align: "right", className: "w-0" },
        ]}
        empty={t("storage.emptyKeys")}
        emptyIcon={KeyRoundIcon}
        rows={list.keys.map((k) => ({
          id: k.id,
          sortValues: { name: k.name, created: k.created_at },
          cells: {
            name: <span className="font-medium">{k.name}</span>,
            accessKeyId: <code className="font-mono text-xs">{k.id}</code>,
            buckets: k.all_buckets ? (
              t("storage.allBuckets")
            ) : k.buckets.length ? (
              <code className="font-mono text-xs">{k.buckets.join(", ")}</code>
            ) : (
              <span className="text-muted-foreground">
                {t("storage.noBuckets")}
              </span>
            ),
            access: (
              <StatusBadge tone={k.write ? "warning" : "neutral"}>
                {k.write ? t("storage.readWrite") : t("storage.readOnly")}
              </StatusBadge>
            ),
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
        footer={
          <Pager page={page} total={list.total} params={{ q: query.q }} />
        }
      />
    </>
  )
}
