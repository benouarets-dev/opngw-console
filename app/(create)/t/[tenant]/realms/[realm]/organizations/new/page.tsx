import { CreateFlow } from "@/components/page/create-flow"
import { TextField } from "@/components/page/fields"

import { createOrganization } from "@/app/(console)/t/[tenant]/realms/actions"

import { realmPage } from "../../realm"

/** A new organization of a user directory. Tenant admins only. */
export default async function NewRealmOrganizationPage({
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
      title={t("realms.org.new")}
      description={realm.name}
      context={context}
      action={createOrganization.bind(null, tenant, realm.id)}
      submit={t("common.create")}
      cancelHref={back("organizations")}
      steps={[
        {
          value: "name",
          label: t("common.name"),
          content: (
            <TextField
              name="name"
              label={t("common.name")}
              required
              maxLength={100}
              placeholder="Muster GmbH"
            />
          ),
        },
      ]}
    />
  )
}
