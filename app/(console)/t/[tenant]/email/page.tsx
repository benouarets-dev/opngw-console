import { GlobeIcon } from "lucide-react"
import type { Metadata } from "next"

import { NameCell } from "@/components/app/name-cell"
import { NewButton } from "@/components/app/new-button"
import { Pager } from "@/components/app/pager"
import { ResourceList } from "@/components/app/resource-list"
import { PageHeader } from "@/components/opngw/page-header"
import { StatusBadge } from "@/components/opngw/status-badge"
import { getLocale, getT } from "@/lib/i18n/server"
import { PAGE_SIZE, pageOf } from "@/lib/paging"
import { canWrite, getTenant } from "@/lib/session"
import type { EmailDomain, RoutingDomain } from "@/lib/types"

import { loadEmail, NotConfigured } from "./shared"

export async function generateMetadata(): Promise<Metadata> {
  const t = await getT()
  return { title: t("email.domainsTitle") }
}

/**
 * The tenant's email domains: sending (DKIM, return path; ADR-0108) and receiving (routing,
 * ADR-0111) share one domain and one verification.
 */
export default async function EmailDomainsPage({
  params,
  searchParams,
}: {
  params: Promise<{ tenant: string }>
  searchParams: Promise<{ page?: string }>
}) {
  const [{ tenant }, query] = await Promise.all([params, searchParams])
  const page = pageOf(query.page)
  const range = `offset=${(page - 1) * PAGE_SIZE}&limit=${PAGE_SIZE}`
  const [{ entry }, t, locale, domains, routing] = await Promise.all([
    getTenant(tenant),
    getT(),
    getLocale(),
    loadEmail<{ domains: EmailDomain[]; total: number }>(
      `/tenants/${tenant}/email/domains?${range}`
    ),
    loadEmail<{ domains: RoutingDomain[]; total: number }>(
      `/tenants/${tenant}/email/routing/domains?${range}`
    ),
  ])
  const writable = canWrite(entry)
  const date = new Intl.DateTimeFormat(locale, { dateStyle: "medium" })
  const add = writable && domains && (
    <NewButton href={`/t/${tenant}/email/new`}>
      {t("email.addDomain")}
    </NewButton>
  )
  const receiving = (name: string) =>
    routing?.domains.find((d) => d.domain === name)
  return (
    <>
      <PageHeader
        title={t("email.domainsTitle")}
        description={t("email.domainsHint")}
      >
        {add}
      </PageHeader>
      {domains ? (
        <ResourceList
          id="email-domains"
          columns={[
            { id: "domain", header: t("email.domain") },
            { id: "sending", header: t("email.sending") },
            { id: "receiving", header: t("email.receiving") },
            { id: "created", header: t("common.created") },
          ]}
          empty={t("email.emptyDomains")}
          emptyDescription={t("email.emptyDomainsHint")}
          emptyIcon={GlobeIcon}
          emptyAction={add}
          rows={domains.domains.map((d) => {
            const r = receiving(d.domain)
            return {
              id: d.domain,
              cells: {
                domain: (
                  <NameCell
                    icon={GlobeIcon}
                    href={`/t/${tenant}/email/${encodeURIComponent(d.domain)}`}
                  >
                    {d.domain}
                  </NameCell>
                ),
                sending: (
                  <StatusBadge
                    tone={d.status === "verified" ? "success" : "warning"}
                  >
                    {t(`email.status.${d.status}`)}
                  </StatusBadge>
                ),
                receiving: !routing ? (
                  <span className="text-muted-foreground">–</span>
                ) : (
                  <StatusBadge
                    tone={
                      r?.status === "active"
                        ? "success"
                        : r?.status === "pending"
                          ? "warning"
                          : "neutral"
                    }
                  >
                    {t(`email.routingStatus.${r?.status ?? "disabled"}`)}
                  </StatusBadge>
                ),
                created: date.format(new Date(d.created_at)),
              },
            }
          })}
          footer={<Pager page={page} total={domains.total} />}
        />
      ) : (
        <NotConfigured />
      )}
    </>
  )
}
