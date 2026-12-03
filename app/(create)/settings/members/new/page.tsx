import { notFound } from "next/navigation"

import { CreateFlow } from "@/components/page/create-flow"
import {
  OrganizationField,
  SelectField,
  TextField,
} from "@/components/page/fields"
import { getT } from "@/lib/i18n/server"
import { ORG_ROLES, TENANT_ROLES } from "@/lib/roles"
import { getMe } from "@/lib/session"

import { invite } from "@/app/(console)/settings/actions"

/** Invites people to an organization the user manages, optionally with access to a tenant. */
export default async function InviteMembersPage() {
  const [me, t] = await Promise.all([getMe(), getT()])
  const managed = me.organizations.filter(
    (o) => o.role === "owner" || o.role === "admin"
  )
  if (managed.length === 0) notFound()
  // Only owners may grant the owner role.
  const role = managed.length === 1 ? managed[0].role : "owner"
  return (
    <CreateFlow
      title={t("settings.inviteMembers")}
      description={t("settings.membersHint")}
      context={
        managed.length === 1
          ? managed[0].organization.name
          : t("settings.title")
      }
      action={invite}
      submit={t("settings.invite")}
      cancelHref="/settings/members"
      steps={[
        {
          value: "person",
          label: t("common.email"),
          content: (
            <>
              <TextField
                name="email"
                type="email"
                label={t("common.email")}
                required
              />
              <OrganizationField
                label={t("settings.organization")}
                organizations={managed.map((o) => o.organization)}
              />
              <SelectField
                label={t("common.role")}
                name="org_role"
                defaultValue="member"
              >
                {ORG_ROLES.filter((r) => r !== "owner" || role === "owner").map(
                  (r) => (
                    <option key={r} value={r}>
                      {t(`roles.org.${r}`)}
                    </option>
                  )
                )}
              </SelectField>
            </>
          ),
        },
        {
          value: "tenant",
          label: t("nav.tenant"),
          content: (
            <>
              <SelectField
                label={t("nav.tenant")}
                name="tenant_id"
                defaultValue=""
              >
                <option value="">{t("common.none")}</option>
                {managed.map((o) => (
                  <optgroup key={o.organization.id} label={o.organization.name}>
                    {o.tenants.map((e) => (
                      <option key={e.tenant.id} value={e.tenant.id}>
                        {e.tenant.name}
                      </option>
                    ))}
                  </optgroup>
                ))}
              </SelectField>
              <SelectField
                label={t("settings.tenantRole")}
                name="tenant_role"
                defaultValue="viewer"
              >
                {TENANT_ROLES.map((r) => (
                  <option key={r} value={r}>
                    {t(`roles.tenant.${r}`)}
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
