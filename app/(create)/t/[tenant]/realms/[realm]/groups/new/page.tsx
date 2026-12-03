import { CreateFlow } from "@/components/page/create-flow"
import { TextField } from "@/components/page/fields"

import { createGroup } from "@/app/(console)/t/[tenant]/realms/actions"

import { realmPage } from "../../realm"

/** A new group of a user directory. Tenant admins only. */
export default async function NewRealmGroupPage({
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
      title={t("realms.group.new")}
      description={realm.name}
      context={context}
      action={createGroup.bind(null, tenant, realm.id)}
      submit={t("common.create")}
      cancelHref={back("groups")}
      steps={[
        {
          value: "name",
          label: t("common.name"),
          description: t("realms.group.nameHint"),
          content: (
            <TextField
              name="name"
              label={t("common.name")}
              required
              maxLength={63}
            />
          ),
        },
      ]}
    />
  )
}
