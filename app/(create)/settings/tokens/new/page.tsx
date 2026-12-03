import { notFound } from "next/navigation"

import { CreateFlow } from "@/components/page/create-flow"
import { CheckboxField, SelectField, TextField } from "@/components/page/fields"
import { getT } from "@/lib/i18n/server"
import { getMe } from "@/lib/session"
import type { TokenScope } from "@/lib/types"

import { createToken } from "@/app/(console)/settings/actions"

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

/** A new management API token of the signed-in user; the token is shown once on this page. */
export default async function NewTokenPage() {
  const [me, t] = await Promise.all([getMe(), getT()])
  const tenants = me.organizations.flatMap((o) =>
    o.tenants.map((m) => ({
      id: m.tenant.id,
      label: `${o.organization.name} / ${m.tenant.name}`,
    }))
  )
  if (tenants.length === 0) notFound()
  return (
    <CreateFlow
      title={t("tokens.new")}
      description={t("tokens.hint")}
      context={me.user.email}
      action={createToken}
      submit={t("common.create")}
      cancelHref="/settings/tokens"
      steps={[
        {
          value: "token",
          label: t("common.name"),
          content: (
            <>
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
            </>
          ),
        },
        {
          value: "scopes",
          label: t("tokens.scopes"),
          content: SCOPES.map((s) => (
            <CheckboxField
              key={s}
              id={`scope-${s}`}
              name="scopes"
              value={s}
              defaultChecked={s === "config:read"}
              label={<code>{s}</code>}
              description={t(`tokens.scope.${s}`)}
            />
          )),
        },
        {
          value: "expiry",
          label: t("tokens.validFor"),
          content: (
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
          ),
        },
      ]}
    />
  )
}
