import { BanIcon } from "lucide-react"
import type { Metadata } from "next"

import { ActionForm } from "@/components/action-form"
import { CreateDialog } from "@/components/create-dialog"
import { DataTable } from "@/components/data-table"
import { CheckboxField, SelectField, TextField } from "@/components/field"
import { PageHeader } from "@/components/page-header"
import { SettingsSection } from "@/components/settings-list"
import { Badge } from "@/components/ui/badge"
import { load } from "@/lib/control"
import { getLocale, getT } from "@/lib/i18n/server"
import { getMe } from "@/lib/session"
import type { ManagementToken, RegistryLogin, TokenScope } from "@/lib/types"

import { createToken, revokeRegistryLogin, revokeToken } from "../actions"

export const metadata: Metadata = { title: "Settings" }

const SCOPES: TokenScope[] = [
  "config:read",
  "config:write",
  "config:deploy",
  "audit:read",
  "people:read",
  "people:manage",
  "registry:pull",
  "registry:push",
]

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
    <>
      <PageHeader title={t("tokens.title")} description={me.user.email}>
        {tenants.length > 0 && (
          <CreateDialog
            trigger={t("tokens.new")}
            title={t("tokens.new")}
            description={t("tokens.hint")}
            action={createToken}
            submit={t("common.create")}
          >
            <TextField
              name="name"
              label={t("common.name")}
              required
              maxLength={100}
              placeholder="deploy pipeline"
            />
            <SelectField name="tenant_id" label={t("tokens.tenant")} required>
              {tenants.map((x) => (
                <option key={x.id} value={x.id}>
                  {x.label}
                </option>
              ))}
            </SelectField>
            {SCOPES.map((s) => (
              <CheckboxField
                key={s}
                id={`scope-${s}`}
                name="scopes"
                value={s}
                defaultChecked={s === "config:read"}
                label={<code>{s}</code>}
                hint={t(`tokens.scope.${s}`)}
              />
            ))}
            <SelectField
              name="expires_in_days"
              label={t("tokens.validFor")}
              defaultValue="90"
            >
              {[30, 90, 180, 365].map((d) => (
                <option key={d} value={d}>
                  {t("tokens.days").replace("{days}", String(d))}
                </option>
              ))}
            </SelectField>
          </CreateDialog>
        )}
      </PageHeader>
      <div className="flex w-full max-w-4xl flex-col gap-8">
        <SettingsSection
          title={t("tokens.title")}
          description={t("tokens.hint")}
        >
          <DataTable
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
              <code key="s" className="text-xs">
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
        </SettingsSection>
        <SettingsSection
          title={t("registry.logins")}
          description={t("registry.loginsHint")}
        >
          <DataTable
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
        </SettingsSection>
      </div>
    </>
  )
}
