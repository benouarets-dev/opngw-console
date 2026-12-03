import { DownloadIcon, HistoryIcon } from "lucide-react"
import Link from "next/link"

import { ActionForm } from "@/components/page/action-form"
import { DataTable } from "@/components/page/data-table"
import { Button } from "@/components/ui/button"
import { load } from "@/lib/control"
import { getLocale, getT } from "@/lib/i18n/server"
import { getTenant } from "@/lib/session"
import type { AuditRecord } from "@/lib/types"

import { exportAudit } from "../actions"

const PAGE = 50

/** Who changed what, newest first, with the hash chain export (ADR-0037). */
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
      {/* Logs start with their content; the top bar names the page. */}
      <div className="flex flex-wrap items-center justify-end gap-2">
        <ActionForm
          action={exportAudit.bind(null, tenant, entry.tenant.slug)}
          submit={
            <>
              <DownloadIcon data-icon="inline-start" />
              {t("audit.export")}
            </>
          }
          success={false}
          variant="outline"
        />
      </div>
      <DataTable
        columns={[
          t("audit.at"),
          t("audit.action"),
          t("audit.subject"),
          { label: "#", align: "right" },
        ]}
        empty={t("audit.empty")}
        emptyIcon={HistoryIcon}
        rows={records.map((r) => ({
          key: String(r.seq),
          cells: [
            <span key="t" className="whitespace-nowrap tabular-nums">
              {date.format(new Date(r.at))}
            </span>,
            <code key="a" className="font-mono text-xs font-medium">
              {r.action}
            </code>,
            <code key="s" className="font-mono text-xs">
              {r.subject}
            </code>,
            <code
              key="h"
              className="font-mono text-xs text-muted-foreground"
              title={r.hash}
            >
              {r.seq}
            </code>,
          ],
        }))}
        footer={
          (cursor || records.length === PAGE) && (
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
          )
        }
      />
    </>
  )
}
