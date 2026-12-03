import { CreateFlow } from "@/components/page/create-flow"
import { TextField } from "@/components/page/fields"
import { getT } from "@/lib/i18n/server"
import { getTenant } from "@/lib/session"

import { createDirectory } from "@/app/(console)/t/[tenant]/actions"

/** A new token issuer whose tokens the gateway accepts. */
export default async function NewDirectoryPage({
  params,
}: {
  params: Promise<{ tenant: string }>
}) {
  const { tenant } = await params
  const [{ organization, entry }, t] = await Promise.all([
    getTenant(tenant),
    getT(),
  ])
  return (
    <CreateFlow
      title={t("directories.new")}
      description={t("directories.hint")}
      context={`${organization.name} · ${entry.tenant.name}`}
      action={createDirectory.bind(null, tenant)}
      submit={t("common.create")}
      cancelHref={`/t/${tenant}/directories`}
      steps={[
        {
          value: "issuer",
          label: t("directories.issuer"),
          content: (
            <>
              <TextField
                name="name"
                label={t("common.name")}
                required
                maxLength={100}
                placeholder="corporate-idp"
              />
              <TextField
                name="issuer"
                label={t("directories.issuer")}
                required
                placeholder="https://login.example.com/"
              />
              <TextField
                name="jwks_uri"
                type="url"
                label={t("directories.jwksUri")}
                required
                placeholder="https://login.example.com/.well-known/jwks.json"
              />
              <TextField
                name="audiences"
                label={t("directories.audiences")}
                description={t("directories.audiencesHint")}
                required
                placeholder="api://orders"
              />
            </>
          ),
        },
        {
          value: "introspection",
          label: t("directories.introspection"),
          description: t("directories.introspectionHint"),
          content: (
            <>
              <TextField
                name="introspection_endpoint"
                type="url"
                label={t("directories.introspectionEndpoint")}
                placeholder="https://login.example.com/oauth2/introspect"
              />
              <TextField
                name="introspection_client_id"
                label={t("directories.introspectionClient")}
              />
              <TextField
                name="introspection_secret"
                type="password"
                autoComplete="off"
                label={t("directories.introspectionSecret")}
              />
            </>
          ),
        },
      ]}
    />
  )
}
