import { notFound } from "next/navigation"

import { CreateFlow } from "@/components/page/create-flow"
import { SelectField, TextAreaField, TextField } from "@/components/page/fields"
import { canWrite, getTenant } from "@/lib/session"

import { createClient } from "@/app/(console)/t/[tenant]/realms/actions"

import { realmPage } from "../../realm"

const KINDS = ["web", "spa", "native", "service"] as const

/** A new application of a user directory; a client secret is shown once here. */
export default async function NewRealmClientPage({
  params,
}: {
  params: Promise<{ tenant: string; realm: string }>
}) {
  const { tenant, realm: id } = await params
  const { entry } = await getTenant(tenant)
  if (!canWrite(entry)) notFound()
  const { t, realm, context, back } = await realmPage(tenant, id)
  return (
    <CreateFlow
      title={t("realms.client.new")}
      description={realm.name}
      context={context}
      action={createClient.bind(null, tenant, realm.id)}
      submit={t("common.create")}
      cancelHref={back("applications")}
      steps={[
        {
          value: "client",
          label: t("common.name"),
          content: (
            <>
              <TextField
                id="name-new"
                name="name"
                label={t("common.name")}
                required
                maxLength={100}
                placeholder="Manduo"
              />
              <SelectField
                id="kind-new"
                name="kind"
                label={t("realms.client.kind")}
                description={t("realms.client.kindHint")}
                defaultValue="web"
              >
                {KINDS.map((kind) => (
                  <option key={kind} value={kind}>
                    {t(`realms.kind.${kind}`)}
                  </option>
                ))}
              </SelectField>
            </>
          ),
        },
        {
          value: "urls",
          label: t("realms.client.redirect"),
          description: t("realms.client.redirectHint"),
          content: (
            <>
              <TextAreaField
                id="redirect-new"
                name="redirect_uris"
                label={t("realms.client.redirect")}
                rows={3}
                spellCheck={false}
                className="font-mono text-xs"
                placeholder="https://app.example.com/auth/callback"
              />
              <TextAreaField
                id="logout-new"
                name="logout_uris"
                label={t("realms.client.logout")}
                rows={2}
                spellCheck={false}
                className="font-mono text-xs"
              />
              <TextField
                id="home-new"
                name="home_url"
                type="url"
                label={t("realms.client.home")}
                description={t("realms.client.homeHint")}
                placeholder="https://app.example.com/"
              />
            </>
          ),
        },
        {
          value: "access",
          label: t("realms.client.scopes"),
          content: (
            <>
              <SelectField
                id="organizations-new"
                name="organizations"
                label={t("realms.client.organizations")}
                description={t("realms.client.organizationsHint")}
                defaultValue="none"
              >
                {(["none", "optional", "required"] as const).map((mode) => (
                  <option key={mode} value={mode}>
                    {t(`realms.client.organizations.${mode}`)}
                  </option>
                ))}
              </SelectField>
              <TextField
                id="scopes-new"
                name="scopes"
                label={t("realms.client.scopes")}
                description={t("realms.client.scopesHint")}
                placeholder="orders:read orders:write"
              />
            </>
          ),
        },
      ]}
    />
  )
}
