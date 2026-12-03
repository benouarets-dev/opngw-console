import { KeyRoundIcon, Trash2Icon } from "lucide-react"

import { ActionForm } from "@/components/page/action-form"
import { CreateDialog } from "@/components/page/create-dialog"
import { DataTable, SearchField } from "@/components/page/data-table"
import { CheckboxField, TextField } from "@/components/page/fields"
import { PageHeader } from "@/components/page/page-header"
import { Pager } from "@/components/page/pager"
import { StatusBadge } from "@/components/page/status-badge"
import { FieldSet } from "@/components/ui/field"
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
        title={t("storage.keysTitle")}
        description={t("storage.keysHint")}
      >
        {writable && (
          <CreateDialog
            sections={
              buckets.buckets.length === 0
                ? undefined
                : [
                    {
                      value: "buckets",
                      label: t("storage.buckets"),
                      content: (
                        <>
                          {buckets.buckets.length > 0 && (
                            <FieldSet className="gap-3">
                              {buckets.buckets.map((b) => (
                                <CheckboxField
                                  key={b.id}
                                  id={`bucket-${b.id}`}
                                  name="buckets"
                                  value={b.name}
                                  label={
                                    <code className="font-mono">{b.name}</code>
                                  }
                                />
                              ))}
                            </FieldSet>
                          )}
                        </>
                      ),
                    },
                  ]
            }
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
              description={t("storage.writeHint")}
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
          t("storage.accessKeyId"),
          t("storage.buckets"),
          t("storage.access"),
          t("storage.created"),
          { label: "", align: "right", className: "w-0" },
        ]}
        empty={t("storage.emptyKeys")}
        emptyIcon={KeyRoundIcon}
        rows={list.keys.map((k) => ({
          key: k.id,
          cells: [
            <span key="n" className="font-medium">
              {k.name}
            </span>,
            <code key="i" className="font-mono text-xs">
              {k.id}
            </code>,
            k.all_buckets ? (
              t("storage.allBuckets")
            ) : k.buckets.length ? (
              <code key="b" className="font-mono text-xs">
                {k.buckets.join(", ")}
              </code>
            ) : (
              <span className="text-muted-foreground">
                {t("storage.noBuckets")}
              </span>
            ),
            <StatusBadge key="a" tone={k.write ? "warning" : "neutral"}>
              {k.write ? t("storage.readWrite") : t("storage.readOnly")}
            </StatusBadge>,
            date.format(new Date(k.created_at)),
            writable ? (
              <ActionForm
                key="x"
                action={deleteKey.bind(null, tenant, k.id)}
                submit={t("storage.deleteKey")}
                confirm={t("storage.deleteKeyConfirm")}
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
