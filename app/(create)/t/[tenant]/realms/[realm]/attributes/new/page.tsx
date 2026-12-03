import { CreateFlow } from "@/components/page/create-flow"
import { SelectField, TextField } from "@/components/page/fields"

import { saveProfileAttribute } from "@/app/(console)/t/[tenant]/realms/actions"

import { realmPage } from "../../realm"

/** A new profile attribute of a user directory. Tenant admins only. */
export default async function NewRealmAttributePage({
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
      title={t("realms.attribute.new")}
      description={realm.name}
      context={context}
      action={saveProfileAttribute.bind(null, tenant, realm.id, null)}
      submit={t("common.save")}
      cancelHref={back("attributes")}
      steps={[
        {
          value: "attribute",
          label: t("realms.attribute.key"),
          content: (
            <>
              <TextField
                name="key"
                label={t("realms.attribute.key")}
                required
              />
              <TextField
                name="label"
                label={t("common.name")}
                maxLength={80}
                required
              />
              <SelectField name="kind" label={t("realms.attribute.kind")}>
                {(["text", "integer", "boolean"] as const).map((kind) => (
                  <option key={kind} value={kind}>
                    {t(`realms.attribute.${kind}`)}
                  </option>
                ))}
              </SelectField>
            </>
          ),
        },
      ]}
    />
  )
}
