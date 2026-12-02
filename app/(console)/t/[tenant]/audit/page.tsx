import { HistoryIcon } from "lucide-react"
import Link from "next/link"

import { ActionForm } from "@/components/action-form"
import { DataTable } from "@/components/data-table"
import { PageHeader } from "@/components/page-header"
import { Button } from "@/components/ui/button"
import { load } from "@/lib/control"
import { getLocale, getT } from "@/lib/i18n/server"
import { getTenant } from "@/lib/session"
import type { AuditRecord } from "@/lib/types"

import { exportAudit } from "../actions"

const PAGE = 50

export default async function AuditPage({
  params,
  searchParams,
}: {
  params: Promise<{ tenant: string }>
  searchParams: Promise<{ before?: string }>
}) {
  const [{ tenant }, { before }] = await Promise.all([params, searchParams])
  // Sequence numbers are the cursor: new records do not shift the pages.
  const cursor = /^\d+$/.test(before ?? "") ? `&before=${before}` : ""
  const { entry } = await getTenant(tenant)
  const [t, locale] = await Promise.all([getT(), getLocale()])
  const records = await load<AuditRecord[]>(
    `/tenants/${tenant}/audit?limit=${PAGE}&newest=true${cursor}`
  ).catch(() => [])
  const date = new Intl.DateTimeFormat(locale, {
    dateStyle: "short",
    timeStyle: "medium",
  })
  return (
    <>
      <PageHeader
        icon={HistoryIcon}
        title={t("audit.title")}
        description={t("audit.hint")}
      >
        <ActionForm
          action={exportAudit.bind(null, tenant, entry.tenant.slug)}
          submit={t("audit.export")}
          success={false}
          variant="outline"
        />
      </PageHeader>
      <DataTable
        columns={[t("audit.at"), t("audit.action"), t("audit.subject"), "#"]}
        empty={t("audit.empty")}
        rows={records.map((r) => [
          date.format(new Date(r.at)),
          <code key="a">{r.action}</code>,
          <code key="s" className="text-xs">
            {r.subject}
          </code>,
          <code
            key="h"
            className="text-xs text-muted-foreground"
            title={r.hash}
          >
            {r.seq}
          </code>,
        ])}
      />
      <div className="flex gap-2">
        {cursor && (
          <Button
            variant="outline"
            nativeButton={false}
            render={<Link href="?" />}
          >
            {t("audit.newest")}
          </Button>
        )}
        {records.length === PAGE && (
          <Button
            variant="outline"
            nativeButton={false}
            render={<Link href={`?before=${records[PAGE - 1].seq}`} />}
          >
            {t("audit.older")}
          </Button>
        )}
      </div>
    </>
  )
}
