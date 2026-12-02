import { DatabaseIcon, Trash2Icon } from "lucide-react"
import Link from "next/link"

import { ActionForm } from "@/components/action-form"
import { CreateDialog } from "@/components/create-dialog"
import { DataTable } from "@/components/data-table"
import { TextField } from "@/components/field"
import { PageHeader } from "@/components/page-header"
import { Pager } from "@/components/pager"
import { SearchBar } from "@/components/search-bar"
import { load } from "@/lib/control"
import { getLocale, getT } from "@/lib/i18n/server"
import { PAGE_SIZE, pageOf } from "@/lib/paging"
import { canWrite, getTenant } from "@/lib/session"
import type { HostedDatabase } from "@/lib/types"

import { createDatabase, deleteDatabase } from "./actions"

/** SQLite databases of the tenant (ADR-0064/0065). */
export default async function DatabasesPage({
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
    load<{ databases: HostedDatabase[]; total: number }>(
      `/tenants/${tenant}/databases?${search}`
    ),
  ])
  const writable = canWrite(entry)
  const date = new Intl.DateTimeFormat(locale, { dateStyle: "medium" })
  const size = new Intl.NumberFormat(locale, { maximumFractionDigits: 1 })
  return (
    <>
      <PageHeader
        icon={DatabaseIcon}
        title={t("databases.title")}
        description={t("databases.hint")}
      >
        {writable && (
          <CreateDialog
            trigger={t("databases.new")}
            title={t("databases.new")}
            action={createDatabase.bind(null, tenant)}
            submit={t("common.create")}
          >
            <TextField
              name="name"
              label={t("common.name")}
              required
              maxLength={63}
              pattern="[a-z0-9]([a-z0-9-]*[a-z0-9])?"
              placeholder="shop"
            />
            <TextField
              name="max_megabytes"
              type="number"
              min={1}
              max={10240}
              label={t("databases.maxSize")}
              hint={t("databases.maxSizeHint")}
            />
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
          "ID",
          t("databases.maxSize"),
          t("databases.created"),
          "",
        ]}
        empty={t("databases.empty")}
        rows={list.databases.map((d) => [
          <Link
            key="n"
            href={`/t/${tenant}/databases/${d.id}`}
            className="font-medium hover:underline"
          >
            {d.name}
          </Link>,
          <code key="i" className="text-xs">
            {d.id}
          </code>,
          `${size.format(d.max_bytes / 1024 / 1024)} MiB`,
          date.format(new Date(d.created_at)),
          <div key="x" className="flex justify-end">
            {writable && (
              <ActionForm
                action={deleteDatabase.bind(null, tenant, d.id)}
                submit={t("databases.delete")}
                confirm={t("databases.deleteConfirm")}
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
