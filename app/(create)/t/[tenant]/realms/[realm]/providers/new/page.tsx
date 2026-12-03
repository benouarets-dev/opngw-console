import { CreateFlow } from "@/components/page/create-flow"
import { CheckboxField, TextField } from "@/components/page/fields"

import { createRealmProvider } from "@/app/(console)/t/[tenant]/realms/actions"

import { realmPage } from "../../realm"

/** A new external identity provider of a user directory. Tenant admins only. */
export default async function NewRealmProviderPage({
  params,
}: {
  params: Promise<{ tenant: string; realm: string }>
}) {
  const { tenant, realm: id } = await params
  const { t, realm, context, back } = await realmPage(tenant, id, {
    admin: true,
  })
  return (
    <CreateFlow
      title={t("realms.provider.new")}
      description={realm.name}
      context={context}
      action={createRealmProvider.bind(null, tenant, realm.id)}
      submit={t("common.save")}
      cancelHref={back("providers")}
      steps={[
        {
          value: "provider",
          label: t("realms.provider.issuer"),
          description: t("realms.provider.callback", {
            url: `${realm.issuer}/federation/callback`,
          }),
          content: (
            <>
              <TextField
                name="name"
                label={t("common.name")}
                maxLength={60}
                required
              />
              <TextField
                name="issuer"
                type="url"
                label={t("realms.provider.issuer")}
                maxLength={1024}
                required
              />
            </>
          ),
        },
        {
          value: "client",
          label: t("realms.provider.clientId"),
          content: (
            <>
              <TextField
                name="client_id"
                label={t("realms.provider.clientId")}
                maxLength={255}
                required
              />
              <TextField
                name="client_secret"
                type="password"
                autoComplete="off"
                label={t("realms.provider.clientSecret")}
                maxLength={2048}
              />
              <CheckboxField
                name="sign_up"
                label={t("realms.provider.signup")}
              />
            </>
          ),
        },
      ]}
    />
  )
}
