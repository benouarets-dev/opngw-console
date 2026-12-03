import { notFound } from "next/navigation"

import { CreateFlow } from "@/components/page/create-flow"
import { TextField } from "@/components/page/fields"
import { load } from "@/lib/control"
import { getT } from "@/lib/i18n/server"
import { getTenant } from "@/lib/session"
import type { AcmeServerInfo } from "@/lib/types"

import { createEabKey } from "@/app/(console)/t/[tenant]/actions"

/** A new external account key of the tenant's ACME server; the key is shown once here. */
export default async function NewEabKeyPage({
  params,
}: {
  params: Promise<{ tenant: string }>
}) {
  const { tenant } = await params
  const [{ organization, entry }, t, acmeServer] = await Promise.all([
    getTenant(tenant),
    getT(),
    load<AcmeServerInfo>(`/tenants/${tenant}/acme-server`),
  ])
  if (!acmeServer.directory) notFound()
  return (
    <CreateFlow
      title={t("acmeServer.create")}
      description={t("acmeServer.hint")}
      context={`${organization.name} · ${entry.tenant.name}`}
      action={createEabKey.bind(null, tenant)}
      submit={t("acmeServer.create")}
      cancelHref={`/t/${tenant}/certificates?tab=acme-server`}
      steps={[
        {
          value: "name",
          label: t("acmeServer.keyName"),
          content: (
            <TextField
              name="name"
              label={t("acmeServer.keyName")}
              required
              maxLength={64}
              placeholder="orders team"
            />
          ),
        },
      ]}
    />
  )
}
