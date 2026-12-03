import { BanIcon, ContainerIcon, KeyRoundIcon } from "lucide-react"
import type { Metadata } from "next"

import { ActionForm } from "@/components/page/action-form"
import { NewButton } from "@/components/page/new-button"
import { DataTable } from "@/components/page/data-table"
import { NameCell } from "@/components/page/name-cell"
import { PageHeader } from "@/components/page/page-header"
import { SectionCard } from "@/components/page/section-card"
import { Badge } from "@/components/ui/badge"
import { load } from "@/lib/control"
import { getLocale, getT } from "@/lib/i18n/server"
import { getMe } from "@/lib/session"
import type { ManagementToken, RegistryLogin } from "@/lib/types"

import { revokeRegistryLogin, revokeToken } from "../actions"

export async function generateMetadata(): Promise<Metadata> {
  const t = await getT()
  return { title: t("settings.title") }
}

/** Management API tokens of the signed-in user, for the command line tool and pipelines. */
export default async function TokenSettings() {
  const me = await getMe()
  const [t, locale, tokens] = await Promise.all([
    getT(),
    getLocale(),
    load<ManagementToken[]>("/me/tokens"),
  ])
  const logins = await load<RegistryLogin[]>("/me/registry-logins")
  const tenants = me.organizations.flatMap((o) =>
    o.tenants.map((m) => ({
      id: m.tenant.id,
      label: `${o.organization.name} / ${m.tenant.name}`,
    }))
  )
  const tenantName = (id: string) =>
    tenants.find((x) => x.id === id)?.label ?? id
  const date = new Intl.DateTimeFormat(locale, { dateStyle: "medium" })
  return (
    <div className="flex max-w-5xl flex-col gap-8">
      <PageHeader title={t("tokens.title")} description={me.user.email}>
        {tenants.length > 0 && (
          <NewButton href="/settings/tokens/new">{t("tokens.new")}</NewButton>
        )}
      </PageHeader>
      <SectionCard
        title={t("tokens.title")}
        description={t("tokens.hint")}

        flush
      >
        <DataTable
          bare
          id="tokens"
          columns={[
            { id: "name", header: t("common.name"), sortable: true },
            { id: "tenant", header: t("tokens.tenant"), sortable: true },
            { id: "scopes", header: t("tokens.scopes") },
            { id: "expires", header: t("tokens.expires"), sortable: true },
            { id: "lastUsed", header: t("tokens.lastUsed"), sortable: true },
            { id: "actions", header: "", align: "right", className: "w-0" },
          ]}
          empty={t("tokens.empty")}
          rows={tokens.map((k) => ({
            id: k.id,
            sortValues: {
              name: k.name,
              expires: k.expires_at,
              lastUsed: k.last_used_at,
            },
            cells: {
              name: <NameCell icon={KeyRoundIcon}>{k.name}</NameCell>,
              tenant: tenantName(k.tenant_id),
              scopes: (
                <code className="font-mono text-xs text-muted-foreground">
                  {k.scopes.join(" ")}
                </code>
              ),
              expires: k.expired ? (
                <Badge variant="destructive">{t("tokens.expired")}</Badge>
              ) : (
                date.format(new Date(k.expires_at))
              ),
              lastUsed: k.last_used_at
                ? date.format(new Date(k.last_used_at))
                : t("tokens.never"),
              actions: (
                <ActionForm
                  action={revokeToken.bind(null, k.id)}
                  submit={t("tokens.revoke")}
                  confirm={t("tokens.revokeConfirm")}
                  icon={<BanIcon />}
                  variant="destructive"
                />
              ),
            },
          }))}
        />
      </SectionCard>
      <SectionCard
        title={t("registry.logins")}
        description={t("registry.loginsHint")}

        flush
      >
        <DataTable
          bare
          id="registry-logins"
          columns={[
            { id: "name", header: t("common.name"), sortable: true },
            { id: "lastUsed", header: t("registry.lastUsed"), sortable: true },
            { id: "expires", header: t("registry.expires"), sortable: true },
            { id: "actions", header: "", align: "right", className: "w-0" },
          ]}
          empty={t("registry.noLogins")}
          rows={logins.map((l) => ({
            id: l.id,
            sortValues: {
              name: l.label,
              lastUsed: l.last_used_at,
              expires: l.expires_at,
            },
            cells: {
              name: <NameCell icon={ContainerIcon}>{l.label}</NameCell>,
              lastUsed: l.last_used_at
                ? date.format(new Date(l.last_used_at))
                : t("tokens.never"),
              expires: date.format(new Date(l.expires_at)),
              actions: (
                <ActionForm
                  action={revokeRegistryLogin.bind(null, l.id)}
                  submit={t("registry.revoke")}
                  confirm={t("registry.revokeConfirm")}
                  icon={<BanIcon />}
                  variant="destructive"
                />
              ),
            },
          }))}
        />
      </SectionCard>
    </div>
  )
}
