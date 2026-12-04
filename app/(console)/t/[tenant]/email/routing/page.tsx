import { InboxIcon, PowerIcon, Trash2Icon } from "lucide-react"
import type { Metadata } from "next"

import { ActionForm } from "@/components/app/action-form"
import { ListToolbar } from "@/components/app/list-toolbar"
import { NameCell } from "@/components/app/name-cell"
import { NewButton } from "@/components/app/new-button"
import { Pager } from "@/components/app/pager"
import { ResourceList } from "@/components/app/resource-list"
import { PageHeader } from "@/components/opngw/page-header"
import { StatusBadge } from "@/components/opngw/status-badge"
import { getT } from "@/lib/i18n/server"
import { PAGE_SIZE, pageOf } from "@/lib/paging"
import { canWrite, getTenant } from "@/lib/session"
import type { RoutingDomain, RoutingRule } from "@/lib/types"

import { deleteRule, toggleRule } from "../actions"
import { loadEmail, NotConfigured } from "../shared"

export async function generateMetadata(): Promise<Metadata> {
  const t = await getT()
  return { title: t("email.rulesTitle") }
}

/**
 * Routing rules (ADR-0111): an address or the catch-all of a domain, and what happens to its mail
 * (forward to verified destinations, drop, or an application's `email()` handler).
 */
export default async function RoutingRulesPage({
  params,
  searchParams,
}: {
  params: Promise<{ tenant: string }>
  searchParams: Promise<{ page?: string; domain?: string }>
}) {
  const [{ tenant }, query] = await Promise.all([params, searchParams])
  const page = pageOf(query.page)
  const search = new URLSearchParams({
    offset: String((page - 1) * PAGE_SIZE),
    limit: String(PAGE_SIZE),
  })
  if (query.domain) search.set("domain", query.domain)
  const [{ entry }, t, rules, domains] = await Promise.all([
    getTenant(tenant),
    getT(),
    loadEmail<{ rules: RoutingRule[]; total: number }>(
      `/tenants/${tenant}/email/routing/rules?${search}`
    ),
    loadEmail<{ domains: RoutingDomain[] }>(
      `/tenants/${tenant}/email/routing/domains?limit=200`
    ),
  ])
  const writable = canWrite(entry)
  const routed = (domains?.domains ?? []).filter((d) => d.enabled)
  const add = writable && routed.length > 0 && (
    <NewButton href={`/t/${tenant}/email/routing/new`}>
      {t("email.newRule")}
    </NewButton>
  )
  const state = { domain: query.domain }
  const action = (r: RoutingRule) =>
    r.action === "forward"
      ? t("email.forwardTo", { destinations: r.destinations.join(", ") })
      : r.action === "worker" && r.worker
        ? t("email.workerTo", {
            component: r.worker.component,
            environment: r.worker.environment,
          })
        : t("email.action.drop")
  return (
    <>
      <PageHeader
        title={t("email.rulesTitle")}
        description={t("email.rulesHint")}
      >
        {add}
      </PageHeader>
      {rules ? (
        <ResourceList
          id="email-rules"
          toolbar={
            routed.length > 1 ? (
              <ListToolbar
                state={state}
                sorts={[]}
                filters={[
                  {
                    param: "domain",
                    label: t("email.domain"),
                    options: routed.map((d) => ({
                      value: d.address_domain,
                      label: d.address_domain,
                    })),
                  },
                ]}
              />
            ) : undefined
          }
          filtered={!!query.domain}
          columns={[
            { id: "address", header: t("email.address") },
            { id: "action", header: t("email.actionTitle") },
            { id: "status", header: t("common.status") },
            { id: "actions", header: "", align: "right", className: "w-0" },
          ]}
          empty={
            routed.length ? t("email.emptyRules") : t("email.noRoutingDomain")
          }
          emptyDescription={
            routed.length
              ? t("email.emptyRulesHint")
              : t("email.noRoutingDomainHint")
          }
          emptyIcon={InboxIcon}
          emptyAction={add}
          rows={rules.rules.map((r) => ({
            id: r.id,
            cells: {
              address: (
                <NameCell icon={InboxIcon} description={r.name || undefined}>
                  <code className="font-mono">{r.address}</code>
                </NameCell>
              ),
              action: <span className="text-sm">{action(r)}</span>,
              status: (
                <StatusBadge tone={r.enabled ? "success" : "neutral"}>
                  {r.enabled ? t("common.on") : t("common.off")}
                </StatusBadge>
              ),
              actions: writable ? (
                <div className="flex justify-end gap-1">
                  <ActionForm
                    action={toggleRule.bind(null, tenant, r)}
                    submit={r.enabled ? t("email.disable") : t("email.enable")}
                    icon={<PowerIcon />}
                    variant="ghost"
                    size="sm"
                  />
                  <ActionForm
                    action={deleteRule.bind(null, tenant, r.id)}
                    submit={t("email.deleteRule")}
                    confirm={t("email.deleteRuleConfirm", {
                      address: r.address,
                    })}
                    icon={<Trash2Icon />}
                    variant="destructive"
                    size="sm"
                  />
                </div>
              ) : null,
            },
          }))}
          footer={<Pager page={page} total={rules.total} params={state} />}
        />
      ) : (
        <NotConfigured routing />
      )}
    </>
  )
}
