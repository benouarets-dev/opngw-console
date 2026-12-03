import { notFound } from "next/navigation"

import { CreateFlow } from "@/components/page/create-flow"
import { TextField } from "@/components/page/fields"
import { MailFields, RoleFields } from "@/components/realms/realm-fields"
import { ApiError, control, load } from "@/lib/control"
import type { RealmOrganization, RealmRole } from "@/lib/types"

import { inviteToRealm } from "@/app/(console)/t/[tenant]/realms/actions"

import { realmPage } from "../../../../realm"

/** Invites a person into an organization of a user directory. Tenant admins only. */
export default async function InviteToOrganizationPage({
  params,
}: {
  params: Promise<{ tenant: string; realm: string; organization: string }>
}) {
  const { tenant, realm: realmId, organization: id } = await params
  const base = `/tenants/${tenant}/realms/${realmId}`
  const { t, realm, context } = await realmPage(tenant, realmId, {
    admin: true,
  })
  let organization: RealmOrganization
  try {
    organization = await control<RealmOrganization>(
      `${base}/organizations/${id}`
    )
  } catch (error) {
    if (error instanceof ApiError && error.status === 404) notFound()
    throw error
  }
  const roles = (await load<RealmRole[]>(`${base}/roles`)).filter(
    (r) => r.kind === "organization"
  )
  return (
    <CreateFlow
      title={t("realms.invite")}
      description={`${realm.name} · ${organization.name}`}
      context={context}
      action={inviteToRealm.bind(null, tenant, realm.id, id)}
      submit={t("realms.invite")}
      cancelHref={`/t/${tenant}/realms/${realmId}/organizations/${id}`}
      steps={[
        {
          value: "person",
          label: t("common.email"),
          description: t(
            realm.mail ? "realms.inviteMailHint" : "realms.inviteHint"
          ),
          content: (
            <>
              <TextField
                id="invite-email"
                name="email"
                type="email"
                label={t("common.email")}
                required
              />
              <MailFields realm={realm} id="invite" />
            </>
          ),
        },
        {
          value: "roles",
          label: t("realms.tab.roles"),
          content: <RoleFields roles={roles} id="invite" />,
        },
      ]}
    />
  )
}
