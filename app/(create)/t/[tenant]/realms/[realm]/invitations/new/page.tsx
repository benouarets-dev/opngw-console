import { CreateFlow } from "@/components/page/create-flow"
import { SelectField, TextField } from "@/components/page/fields"
import { MailFields } from "@/components/realms/realm-fields"
import { load } from "@/lib/control"
import type { RealmClient } from "@/lib/types"

import { inviteToRealm } from "@/app/(console)/t/[tenant]/realms/actions"

import { realmPage } from "../../realm"

/**
 * Invites a person into a user directory. Tenant admins only; `?tab=` is the tab of the directory
 * to return to (people or invitations).
 */
export default async function InviteToRealmPage({
  params,
  searchParams,
}: {
  params: Promise<{ tenant: string; realm: string }>
  searchParams: Promise<{ tab?: string }>
}) {
  const [{ tenant, realm: id }, { tab }] = await Promise.all([
    params,
    searchParams,
  ])
  const [{ t, realm, context, back }, clients] = await Promise.all([
    realmPage(tenant, id, { admin: true }),
    load<RealmClient[]>(`/tenants/${tenant}/realms/${id}/clients`),
  ])
  return (
    <CreateFlow
      title={t("realms.invite")}
      description={realm.name}
      context={context}
      action={inviteToRealm.bind(null, tenant, realm.id, null)}
      submit={t("realms.invite")}
      cancelHref={back(tab === "people" ? "people" : "invitations")}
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
              <SelectField name="client_id" label={t("realms.inviteTo")}>
                <option value="">–</option>
                {clients
                  .filter((c) => c.kind !== "service")
                  .map((c) => (
                    <option key={c.id} value={c.id}>
                      {c.name}
                    </option>
                  ))}
              </SelectField>
              <MailFields realm={realm} id="invite" />
            </>
          ),
        },
      ]}
    />
  )
}
