import { BanIcon } from "lucide-react"
import type { Metadata } from "next"

import { ActionForm } from "@/components/page/action-form"
import { NewButton } from "@/components/page/new-button"
import { DataTable } from "@/components/page/data-table"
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
          columns={[
            t("common.name"),
            t("tokens.tenant"),
            t("tokens.scopes"),
            t("tokens.expires"),
            t("tokens.lastUsed"),
            "",
          ]}
          empty={t("tokens.empty")}
          rows={tokens.map((k) => [
            <span key="n" className="font-medium">
              {k.name}
            </span>,
            tenantName(k.tenant_id),
            <code key="s" className="font-mono text-xs">
              {k.scopes.join(" ")}
            </code>,
            k.expired ? (
              <Badge key="e" variant="destructive">
                {t("tokens.expired")}
              </Badge>
            ) : (
              date.format(new Date(k.expires_at))
            ),
            k.last_used_at
              ? date.format(new Date(k.last_used_at))
              : t("tokens.never"),
            <ActionForm
              key="r"
              action={revokeToken.bind(null, k.id)}
              submit={t("tokens.revoke")}
              icon={<BanIcon />}
            />,
          ])}
        />
      </SectionCard>
      <SectionCard
        title={t("registry.logins")}
        description={t("registry.loginsHint")}

        flush
      >
        <DataTable
          bare
          columns={[
            t("common.name"),
            t("registry.lastUsed"),
            t("registry.expires"),
            "",
          ]}
          empty={t("registry.noLogins")}
          rows={logins.map((l) => [
            <span key="n" className="font-medium">
              {l.label}
            </span>,
            l.last_used_at
              ? date.format(new Date(l.last_used_at))
              : t("tokens.never"),
            date.format(new Date(l.expires_at)),
            <ActionForm
              key="r"
              action={revokeRegistryLogin.bind(null, l.id)}
              submit={t("registry.revoke")}
              confirm={t("registry.revokeConfirm")}
              icon={<BanIcon />}
            />,
          ])}
        />
      </SectionCard>
    </div>
  )
}
