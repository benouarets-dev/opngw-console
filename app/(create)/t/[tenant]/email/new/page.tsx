import { CreateFlow, type CreateStep } from "@/components/app/create-flow"
import { TextField } from "@/components/page/fields"
import { getT } from "@/lib/i18n/server"
import { getTenant } from "@/lib/session"

import { addDomain } from "@/app/(console)/t/[tenant]/email/actions"

/** A new email domain: its DKIM key is generated and the DNS plan shown on the next page. */
export default async function NewEmailDomainPage({
  params,
}: {
  params: Promise<{ tenant: string }>
}) {
  const { tenant } = await params
  const [{ organization, entry }, t] = await Promise.all([
    getTenant(tenant),
    getT(),
  ])
  const steps: CreateStep[] = [
    {
      value: "domain",
      label: t("email.domain"),
      description: t("email.addDomainHint"),
      content: (
        <TextField
          name="domain"
          label={t("email.domain")}
          required
          maxLength={253}
          placeholder="example.com"
          autoComplete="off"
        />
      ),
    },
  ]
  return (
    <CreateFlow
      title={t("email.addDomain")}
      description={t("email.domainsHint")}
      context={`${organization.name} · ${entry.tenant.name}`}
      action={addDomain.bind(null, tenant)}
      submit={t("email.addDomain")}
      cancelHref={`/t/${tenant}/email`}
      steps={steps}
    />
  )
}
