import { CreateFlow, type CreateStep } from "@/components/app/create-flow"
import { DetailList } from "@/components/opngw/detail-list"
import { load } from "@/lib/control"
import { getT } from "@/lib/i18n/server"
import { getTenant } from "@/lib/session"
import type { EmailDomain, OrgDomain } from "@/lib/types"

import {
  activateDomain,
  addDomain,
} from "@/app/(console)/t/[tenant]/email/actions"
import {
  DmarcNote,
  ExistingRecordsTable,
  loadEmail,
  RecordsTable,
} from "@/app/(console)/t/[tenant]/email/shared"

import { ZoneFields } from "./zone-fields"

/**
 * A new email domain in two steps (opngw ADR-0108): select the zone and an optional subdomain
 * (the domain's DKIM key is generated and its zone surveyed), then verify and activate with the
 * DNS plan: opngw's own records next to the existing ones it keeps. After the first step the page
 * reopens with `?domain=` for the second.
 */
export default async function NewEmailDomainPage({
  params,
  searchParams,
}: {
  params: Promise<{ tenant: string }>
  searchParams: Promise<{ domain?: string }>
}) {
  const [{ tenant }, query] = await Promise.all([params, searchParams])
  const [{ organization, entry }, t] = await Promise.all([
    getTenant(tenant),
    getT(),
  ])
  const context = `${organization.name} · ${entry.tenant.name}`
  const select = {
    value: "domain",
    label: t("email.selectDomain"),
    description: t("email.selectDomainHint"),
  }
  const verify = {
    value: "verify",
    label: t("email.verifyActivate"),
    description: t("email.verifyActivateHint"),
  }
  const added = query.domain
    ? await loadEmail<EmailDomain>(
        `/tenants/${tenant}/email/domains/${encodeURIComponent(query.domain)}`
      ).catch(() => null)
    : null

  if (added) {
    const steps: CreateStep[] = [
      {
        ...select,
        content: (
          <DetailList
            columns={3}
            items={[
              { label: t("email.zone"), value: added.zone },
              {
                label: t("email.subdomain"),
                value: added.subdomain || t("email.topLevel"),
              },
              {
                label: t("email.domain"),
                value: <code className="font-mono">{added.domain}</code>,
              },
            ]}
          />
        ),
      },
      {
        ...verify,
        content: (
          <div className="flex flex-col gap-6">
            <section className="flex flex-col gap-2">
              <h3 className="text-sm font-medium">{t("email.opngwRecords")}</h3>
              <p className="text-sm text-muted-foreground">
                {t("email.opngwRecordsHint")}
              </p>
              <div className="rounded-lg border">
                <RecordsTable
                  id="email-new-records"
                  records={added.records.filter(
                    (r) => !r.purpose.startsWith("routing_")
                  )}
                />
              </div>
            </section>
            <section className="flex flex-col gap-2">
              <h3 className="text-sm font-medium">
                {t("email.existingRecords")}
              </h3>
              <p className="text-sm text-muted-foreground">
                {t("email.existingRecordsHint")}
              </p>
              <div className="rounded-lg border">
                <ExistingRecordsTable
                  id="email-new-existing"
                  records={added.existing}
                />
              </div>
              <DmarcNote dmarc={added.dmarc} />
            </section>
          </div>
        ),
      },
    ]
    return (
      <CreateFlow
        title={t("email.addDomain")}
        description={t("email.domainsHint")}
        context={context}
        action={activateDomain.bind(null, tenant, added.domain)}
        submit={t("email.verifyActivate")}
        cancelHref={`/t/${tenant}/email/${encodeURIComponent(added.domain)}`}
        steps={steps}
      />
    )
  }

  // The zones the tenant knows: its organization's domains and the zones of its email domains.
  const [orgDomains, emailDomains] = await Promise.all([
    load<OrgDomain[]>(`/organizations/${organization.id}/domains`).catch(
      () => [] as OrgDomain[]
    ),
    loadEmail<{ domains: EmailDomain[] }>(
      `/tenants/${tenant}/email/domains?limit=200`
    ).catch(() => null),
  ])
  const zones = [
    ...new Set([
      ...orgDomains.map((d) => d.domain),
      ...(emailDomains?.domains ?? []).map((d) => d.zone),
    ]),
  ].sort()
  const steps: CreateStep[] = [
    {
      ...select,
      content: (
        <ZoneFields
          zones={zones}
          labels={{
            zone: t("email.zone"),
            zoneHint: t("email.zoneHint"),
            subdomain: t("email.subdomain"),
            subdomainHint: t("email.subdomainHint"),
          }}
        />
      ),
    },
    {
      ...verify,
      content: (
        <p className="text-sm text-muted-foreground">{t("email.verifyNext")}</p>
      ),
    },
  ]
  return (
    <CreateFlow
      title={t("email.addDomain")}
      description={t("email.domainsHint")}
      context={context}
      action={addDomain.bind(null, tenant)}
      submit={t("email.addDomain")}
      cancelHref={`/t/${tenant}/email`}
      steps={steps}
    />
  )
}
