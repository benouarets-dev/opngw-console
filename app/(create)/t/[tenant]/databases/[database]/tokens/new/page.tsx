import { notFound } from "next/navigation"

import { CreateFlow } from "@/components/page/create-flow"
import { TextField } from "@/components/page/fields"
import { ApiError, control } from "@/lib/control"
import { getT } from "@/lib/i18n/server"
import { getTenant } from "@/lib/session"
import type { HostedDatabase } from "@/lib/types"

import { createToken } from "@/app/(console)/t/[tenant]/databases/actions"

/** A new token for one SQLite database; the token is shown once here. */
export default async function NewDatabaseTokenPage({
  params,
}: {
  params: Promise<{ tenant: string; database: string }>
}) {
  const { tenant, database: id } = await params
  const [{ organization, entry }, t] = await Promise.all([
    getTenant(tenant),
    getT(),
  ])
  let database: HostedDatabase
  try {
    database = await control<HostedDatabase>(
      `/tenants/${tenant}/databases/${id}`
    )
  } catch (error) {
    if (error instanceof ApiError && error.status === 404) notFound()
    throw error
  }
  return (
    <CreateFlow
      title={t("databases.newToken")}
      description={database.name}
      context={`${organization.name} · ${entry.tenant.name}`}
      action={createToken.bind(null, tenant, id)}
      submit={t("common.create")}
      cancelHref={`/t/${tenant}/databases/${id}`}
      steps={[
        {
          value: "name",
          label: t("common.name"),
          description: t("databases.newTokenHint"),
          content: (
            <TextField
              name="name"
              label={t("common.name")}
              required
              maxLength={100}
              placeholder="web"
            />
          ),
        },
      ]}
    />
  )
}
