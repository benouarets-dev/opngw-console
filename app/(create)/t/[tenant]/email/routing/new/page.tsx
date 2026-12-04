import { CreateFlow, type CreateStep } from "@/components/app/create-flow"
import { CheckboxField, SelectField, TextField } from "@/components/page/fields"
import { FieldSet } from "@/components/ui/field"
import { load } from "@/lib/control"
import { getT } from "@/lib/i18n/server"
import { getTenant } from "@/lib/session"
import type { EmailDestination, RoutingDomain } from "@/lib/types"

import { createRule } from "@/app/(console)/t/[tenant]/email/actions"

/**
 * A new routing rule: which address (or the catch-all) and what happens to its mail. Fields of
 * the actions that are not chosen are ignored.
 */
export default async function NewRoutingRulePage({
  params,
}: {
  params: Promise<{ tenant: string }>
}) {
  const { tenant } = await params
  const [{ organization, entry }, t, domains, destinations, applications] =
    await Promise.all([
      getTenant(tenant),
      getT(),
      load<{ domains: RoutingDomain[] }>(
        `/tenants/${tenant}/email/routing/domains?limit=200`
      ),
      load<{ destinations: EmailDestination[] }>(
        `/tenants/${tenant}/email/routing/destinations?limit=200`
      ),
      load<{ applications: { id: string; name: string }[] }>(
        `/tenants/${tenant}/applications?limit=200`
      ).catch(() => ({ applications: [] })),
    ])
  const routed = domains.domains.filter((d) => d.enabled)
  const steps: CreateStep[] = [
    {
      value: "address",
      label: t("email.address"),
      description: t("email.addressHint"),
      content: (
        <>
          <SelectField
            name="domain"
            label={t("email.domain")}
            required
            options={routed.map((d) => ({
              value: d.address_domain,
              label: d.address_domain,
            }))}
          />
          <SelectField
            name="match"
            label={t("email.match")}
            defaultValue="address"
            options={[
              { value: "address", label: t("email.match.address") },
              { value: "catch_all", label: t("email.match.catch_all") },
            ]}
          />
          <TextField
            name="local_part"
            label={t("email.localPart")}
            description={t("email.localPartHint")}
            maxLength={64}
            placeholder="info"
            autoComplete="off"
          />
          <TextField name="name" label={t("email.ruleName")} maxLength={100} />
        </>
      ),
    },
    {
      value: "action",
      label: t("email.actionTitle"),
      description: t("email.actionHint"),
      content: (
        <>
          <SelectField
            name="action"
            label={t("email.actionTitle")}
            defaultValue="forward"
            options={[
              { value: "forward", label: t("email.action.forward") },
              { value: "drop", label: t("email.action.drop") },
              { value: "worker", label: t("email.action.worker") },
            ]}
          />
          <FieldSet className="gap-3">
            <p className="text-sm font-medium">
              {t("email.destinationsTitle")}
            </p>
            {destinations.destinations.length === 0 ? (
              <p className="text-sm text-muted-foreground">
                {t("email.noDestinations")}
              </p>
            ) : (
              destinations.destinations.map((d) => (
                <CheckboxField
                  key={d.id}
                  id={`destination-${d.id}`}
                  name="destinations"
                  value={d.address}
                  label={<code className="font-mono">{d.address}</code>}
                  description={t(`email.destinationStatus.${d.status}`)}
                />
              ))
            )}
          </FieldSet>
          <SelectField
            name="application_id"
            label={t("email.application")}
            description={t("email.workerHint")}
            options={[
              { value: "", label: t("common.none") },
              ...applications.applications.map((a) => ({
                value: a.id,
                label: a.name,
              })),
            ]}
          />
          <TextField
            name="environment"
            label={t("email.environment")}
            defaultValue="production"
          />
          <TextField
            name="component"
            label={t("email.component")}
            placeholder="web"
          />
        </>
      ),
    },
  ]
  return (
    <CreateFlow
      title={t("email.newRule")}
      description={t("email.rulesHint")}
      context={`${organization.name} · ${entry.tenant.name}`}
      action={createRule.bind(null, tenant)}
      submit={t("common.create")}
      cancelHref={`/t/${tenant}/email/routing`}
      steps={steps}
    />
  )
}
