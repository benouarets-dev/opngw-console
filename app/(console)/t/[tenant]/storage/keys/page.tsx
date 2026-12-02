import { KeySquareIcon, Trash2Icon } from "lucide-react"

import { ActionForm } from "@/components/action-form"
import { CreateDialog } from "@/components/create-dialog"
import { DataTable } from "@/components/data-table"
import { CheckboxField, TextField } from "@/components/field"
import { PageHeader } from "@/components/page-header"
import { Pager } from "@/components/pager"
import { SearchBar } from "@/components/search-bar"
import { Badge } from "@/components/ui/badge"
import { load } from "@/lib/control"
import { getLocale, getT } from "@/lib/i18n/server"
import { PAGE_SIZE, pageOf } from "@/lib/paging"
import { canWrite, getTenant } from "@/lib/session"
import type { StorageBucket, StorageKey } from "@/lib/types"

import { createKey, deleteKey } from "../actions"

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
  const [t, locale, list, buckets] = await Promise.all([
    getT(),
    getLocale(),
    load<{ keys: StorageKey[]; total: number }>(
      `/tenants/${tenant}/storage/keys?${search}`
    ),
    // For the choice of buckets of a new key (an access key lists at most 100).
    load<{ buckets: StorageBucket[]; total: number }>(
      `/tenants/${tenant}/storage/buckets?limit=100`
    ),
  ])
  const writable = canWrite(entry)
  const date = new Intl.DateTimeFormat(locale, { dateStyle: "medium" })
  return (
    <>
      <PageHeader
        icon={KeySquareIcon}
        title={t("storage.keysTitle")}
        description={t("storage.keysHint")}
      >
        {writable && (
          <CreateDialog
            trigger={t("storage.newKey")}
            title={t("storage.newKey")}
            description={t("storage.newKeyHint")}
            action={createKey.bind(null, tenant)}
            submit={t("common.create")}
          >
            <TextField
              name="name"
              label={t("common.name")}
              required
              maxLength={100}
              placeholder="uploads"
            />
            <CheckboxField
              name="write"
              label={t("storage.write")}
              hint={t("storage.writeHint")}
            />
            {buckets.buckets.map((b) => (
              <CheckboxField
                key={b.id}
                id={`bucket-${b.id}`}
                name="buckets"
                value={b.name}
                label={b.name}
              />
            ))}
          </CreateDialog>
        )}
      </PageHeader>
      <SearchBar
        placeholder={t("search.table")}
        value={query.q}
        reload={t("search.reload")}
      />
      <DataTable
        columns={[
          t("common.name"),
          t("storage.accessKeyId"),
          t("storage.buckets"),
          t("storage.access"),
          t("storage.created"),
          "",
        ]}
        empty={t("storage.emptyKeys")}
        rows={list.keys.map((k) => [
          <span key="n" className="font-medium">
            {k.name}
          </span>,
          <code key="i" className="text-xs">
            {k.id}
          </code>,
          k.all_buckets ? (
            t("storage.allBuckets")
          ) : k.buckets.length ? (
            <code key="b" className="text-xs">
              {k.buckets.join(", ")}
            </code>
          ) : (
            t("storage.noBuckets")
          ),
          <Badge key="a" variant={k.write ? "default" : "secondary"}>
            {k.write ? t("storage.readWrite") : t("storage.readOnly")}
          </Badge>,
          date.format(new Date(k.created_at)),
          <div key="x" className="flex justify-end">
            {writable && (
              <ActionForm
                action={deleteKey.bind(null, tenant, k.id)}
                submit={t("storage.deleteKey")}
                confirm={t("storage.deleteKeyConfirm")}
                icon={<Trash2Icon />}
              />
            )}
          </div>,
        ])}
      />
      <Pager page={page} total={list.total} params={{ q: query.q }} />
    </>
  )
}
