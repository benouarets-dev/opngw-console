import { ShieldCheckIcon } from "lucide-react"
import type { Metadata } from "next"

import { ActionForm } from "@/components/app/action-form"
import { CopyValue } from "@/components/app/copy-button"
import { DataTable } from "@/components/app/data-table"
import { NameCell } from "@/components/app/name-cell"
import { Pager } from "@/components/app/pager"
import { SectionCard } from "@/components/app/section-card"
import { PageHeader } from "@/components/opngw/page-header"
import { StatusBadge } from "@/components/opngw/status-badge"
import { load } from "@/lib/control"
import { getLocale, getT } from "@/lib/i18n/server"
import { PAGE_SIZE, pageOf } from "@/lib/paging"
import { canWrite, getTenant } from "@/lib/session"
import type { TurnstileWidgetList } from "@/lib/types"

import { createWidget } from "./actions"
import { WidgetFields } from "./shared"

export async function generateMetadata(): Promise<Metadata> {
  const t = await getT()
  return { title: t("turnstile.title") }
}

/**
 * The tenant's Turnstile widgets (opngw ADR-0160): site keys for forms, a proof of work instead of
 * a CAPTCHA, verified with Cloudflare's siteverify. Paged by the API (`?page=`).
 */
export default async function TurnstilePage({
  params,
  searchParams,
}: {
  params: Promise<{ tenant: string }>
  searchParams: Promise<{ page?: string }>
}) {
  const [{ tenant }, query] = await Promise.all([params, searchParams])
  const page = pageOf(query.page)
  const [{ entry }, t, locale, list] = await Promise.all([
    getTenant(tenant),
    getT(),
    getLocale(),
    load<TurnstileWidgetList>(
      `/tenants/${tenant}/challenges/widgets?page=${page}&per_page=${PAGE_SIZE}`
    ),
  ])
  const writable = canWrite(entry)
  const date = new Intl.DateTimeFormat(locale, { dateStyle: "medium" })
  const href = (sitekey: string) =>
    `/t/${tenant}/turnstile/${encodeURIComponent(sitekey)}`
  return (
    <div className="flex flex-col gap-6">
      <PageHeader
        title={t("turnstile.title")}
        description={t("turnstile.hint")}
      />

      <SectionCard
        title={t("turnstile.widgets")}
        description={t("turnstile.endpointsHint", {
          script: list.endpoints.script,
        })}
      >
        <DataTable
          id="turnstile-widgets"
          bare
          columns={[
            { id: "name", header: t("common.name") },
            { id: "sitekey", header: t("turnstile.sitekey") },
            { id: "mode", header: t("turnstile.mode") },
            { id: "domains", header: t("turnstile.domains") },
            { id: "created", header: t("common.created") },
          ]}
          empty={t("turnstile.empty")}
          emptyIcon={ShieldCheckIcon}
          rows={list.result.map((w) => ({
            id: w.sitekey,
            cells: {
              name: (
                <NameCell icon={ShieldCheckIcon} href={href(w.sitekey)}>
                  {w.name}
                </NameCell>
              ),
              sitekey: <CopyValue value={w.sitekey} />,
              mode: (
                <StatusBadge tone="neutral">
                  {t(`turnstile.modes.${w.mode}`)}
                </StatusBadge>
              ),
              domains: w.domains.length
                ? w.domains.join(", ")
                : t("turnstile.anyHost"),
              created: date.format(new Date(w.created_on)),
            },
          }))}
        />
        <Pager page={page} total={list.result_info.total_count} />
      </SectionCard>

      {writable && (
        <ActionForm
          action={createWidget.bind(null, tenant)}
          title={t("turnstile.new")}
          description={t("turnstile.newHint")}
          submit={t("turnstile.create")}
        >
          <WidgetFields />
        </ActionForm>
      )}
    </div>
  )
}
