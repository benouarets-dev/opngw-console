import { notFound } from "next/navigation"

import { CreateFlow } from "@/components/page/create-flow"
import { OrganizationField, TextField } from "@/components/page/fields"
import { getT } from "@/lib/i18n/server"
import { getMe } from "@/lib/session"

import { addDomain } from "@/app/(console)/settings/actions"

/** A new domain of an organization the user manages (ADR-0043), proven afterwards by DNS. */
export default async function NewDomainPage() {
  const [me, t] = await Promise.all([getMe(), getT()])
  const managed = me.organizations
    .filter((o) => o.role === "owner" || o.role === "admin")
    .map((o) => o.organization)
  if (managed.length === 0) notFound()
  return (
    <CreateFlow
      title={t("domains.add")}
      description={t("domains.hint")}
      context={managed.length === 1 ? managed[0].name : t("settings.title")}
      action={addDomain}
      submit={t("domains.add")}
      cancelHref="/settings/domains"
      steps={[
        {
          value: "domain",
          label: t("domains.domain"),
          description: t("domains.addHint"),
          content: (
            <>
              <OrganizationField
                label={t("settings.organization")}
                organizations={managed}
              />
              <TextField
                name="domain"
                label={t("domains.domain")}
                required
                placeholder="example.com"
              />
            </>
          ),
        },
      ]}
    />
  )
}
