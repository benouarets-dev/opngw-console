import { CreateFlow } from "@/components/page/create-flow"
import {
  CheckboxField,
  SelectField,
  TextAreaField,
  TextField,
} from "@/components/page/fields"

import { saveRole } from "@/app/(console)/t/[tenant]/realms/actions"

import { realmPage } from "../../realm"

/** A new role of a user directory. Tenant admins only. */
export default async function NewRealmRolePage({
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
      title={t("realms.role.new")}
      description={realm.name}
      context={context}
      action={saveRole.bind(null, tenant, realm.id, null)}
      submit={t("common.create")}
      cancelHref={back("roles")}
      steps={[
        {
          value: "role",
          label: t("common.name"),
          content: (
            <>
              <TextField
                id="role-name-new"
                name="name"
                label={t("common.name")}
                description={t("realms.role.nameHint")}
                required
                maxLength={50}
                placeholder="clerk"
              />
              <TextField
                id="role-description-new"
                name="description"
                label={t("realms.role.description")}
                maxLength={200}
              />
              <SelectField
                id="role-kind-new"
                name="kind"
                label={t("realms.role.kind")}
                description={t("realms.role.kindHint")}
                defaultValue="organization"
              >
                <option value="organization">
                  {t("realms.role.kind.organization")}
                </option>
                <option value="directory">
                  {t("realms.role.kind.directory")}
                </option>
              </SelectField>
            </>
          ),
        },
        {
          value: "permissions",
          label: t("realms.role.permissions"),
          content: (
            <>
              <TextAreaField
                id="role-permissions-new"
                name="permissions"
                label={t("realms.role.permissions")}
                description={t("realms.role.permissionsHint")}
                rows={4}
                spellCheck={false}
                className="font-mono text-xs"
                placeholder="invoices:read"
              />
              <CheckboxField
                id="role-manage-new"
                name="manage_members"
                label={t("realms.role.manage")}
                description={t("realms.role.manageHint")}
              />
            </>
          ),
        },
      ]}
    />
  )
}
