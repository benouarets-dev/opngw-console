import { CreateFlow, type CreateStep } from "@/components/app/create-flow"
import {
  CheckboxField,
  SelectField,
  TextAreaField,
  TextField,
} from "@/components/page/fields"
import { load } from "@/lib/control"
import { getT } from "@/lib/i18n/server"
import { getTenant } from "@/lib/session"
import type { EmailDomain } from "@/lib/types"

import { createKey } from "@/app/(console)/t/[tenant]/email/actions"
import { SUBMISSION } from "@/app/(console)/t/[tenant]/email/submission"

/**
 * A new sending key, optionally also an SMTP submission credential of an application; the secret
 * (with the SMTP username and endpoint) is shown once on this page.
 */
export default async function NewEmailKeyPage({
  params,
}: {
  params: Promise<{ tenant: string }>
}) {
  const { tenant } = await params
  const [{ organization, entry }, t, domains, applications] = await Promise.all(
    [
      getTenant(tenant),
      getT(),
      load<{ domains: EmailDomain[] }>(
        `/tenants/${tenant}/email/domains?limit=100`
      ),
      load<{ applications: { id: string; name: string }[] }>(
        `/tenants/${tenant}/applications?limit=200`
      ).catch(() => ({ applications: [] })),
    ]
  )
  const steps: CreateStep[] = [
    {
      value: "key",
      label: t("common.name"),
      description: t("email.keysHint"),
      content: (
        <>
          <TextField
            name="name"
            label={t("common.name")}
            required
            maxLength={100}
            placeholder="shop"
          />
          <TextAreaField
            name="allowed_from"
            label={t("email.allowedFrom")}
            description={t("email.allowedFromHint")}
            required
            rows={3}
            defaultValue={domains.domains
              .map((d) => d.domain)
              .slice(0, 1)
              .join("\n")}
          />
          {applications.applications.length > 0 && (
            <>
              <SelectField
                name="application_id"
                label={t("email.application")}
                description={t("email.applicationHint")}
                options={[
                  { value: "", label: t("common.none") },
                  ...applications.applications.map((a) => ({
                    value: a.id,
                    label: a.name,
                  })),
                ]}
              />
              <CheckboxField
                name="smtp"
                label={t("email.smtp.create")}
                description={t("email.smtp.createHint", {
                  hostname: SUBMISSION.hostname,
                })}
              />
            </>
          )}
        </>
      ),
    },
  ]
  return (
    <CreateFlow
      title={t("email.newKey")}
      description={t("email.keysHint")}
      context={`${organization.name} · ${entry.tenant.name}`}
      action={createKey.bind(null, tenant)}
      submit={t("common.create")}
      cancelHref={`/t/${tenant}/email/keys`}
      steps={steps}
      labels={{ secretDescription: t("email.keySecretHint") }}
    />
  )
}
