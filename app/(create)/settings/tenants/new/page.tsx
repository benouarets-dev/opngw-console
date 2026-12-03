import { notFound } from "next/navigation"

import { CreateFlow } from "@/components/page/create-flow"
import { OrganizationField, TextField } from "@/components/page/fields"
import { getT } from "@/lib/i18n/server"
import { getMe } from "@/lib/session"

import { createTenant } from "@/app/(console)/settings/actions"

/** A new tenant in one of the organizations the user manages. */
export default async function NewTenantPage() {
  const [me, t] = await Promise.all([getMe(), getT()])
  const managed = me.organizations
    .filter((o) => o.role === "owner" || o.role === "admin")
    .map((o) => o.organization)
  if (managed.length === 0) notFound()
  return (
    <CreateFlow
      title={t("settings.newTenant")}
      description={t("settings.tenantsHint")}
      context={managed.length === 1 ? managed[0].name : t("settings.title")}
      action={createTenant}
      submit={t("common.create")}
      cancelHref="/settings/tenants"
      steps={[
        {
          value: "tenant",
          label: t("common.name"),
          content: (
            <>
              <OrganizationField
                label={t("settings.organization")}
                organizations={managed}
              />
              <TextField
                name="name"
                label={t("common.name")}
                required
                maxLength={100}
              />
              <TextField
                name="slug"
                label={t("settings.slug")}
                required
                pattern="[a-z0-9-]{1,63}"
              />
            </>
          ),
        },
      ]}
    />
  )
}
