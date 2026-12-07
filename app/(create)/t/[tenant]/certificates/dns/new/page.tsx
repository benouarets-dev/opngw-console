import { notFound } from "next/navigation"

import { CreateFlow } from "@/components/app/create-flow"
import { SelectField, TextField } from "@/components/page/fields"
import { load } from "@/lib/control"
import { getT } from "@/lib/i18n/server"
import { getTenant } from "@/lib/session"
import type { PkiInfo } from "@/lib/types"

import { createDnsProvider } from "@/app/(console)/t/[tenant]/actions"

/** A new DNS provider for DNS-01 challenges of public certificates. */
export default async function NewDnsProviderPage({
  params,
}: {
  params: Promise<{ tenant: string }>
}) {
  const { tenant } = await params
  const [{ organization, entry }, t, pki] = await Promise.all([
    getTenant(tenant),
    getT(),
    load<PkiInfo>("/pki"),
  ])
  if (!pki.acme) notFound()
  return (
    <CreateFlow
      title={t("dns.new")}
      description={t("dns.hint")}
      context={`${organization.name} · ${entry.tenant.name}`}
      action={createDnsProvider.bind(null, tenant)}
      submit={t("common.create")}
      cancelHref={`/t/${tenant}/certificates?tab=public`}
      steps={[
        {
          value: "provider",
          label: t("dns.kind"),
          content: (
            <>
              <TextField
                id="dns-name"
                name="name"
                label={t("common.name")}
                required
                maxLength={64}
                placeholder="cloudflare-prod"
              />
              <SelectField
                name="kind"
                label={t("dns.kind")}
                defaultValue="cloudflare"
                options={[
                  { value: "cloudflare", label: t("dns.cloudflare") },
                  { value: "technitium", label: t("dns.technitium") },
                  { value: "hetzner", label: t("dns.hetzner") },
                  { value: "webhook", label: t("dns.webhook") },
                ]}
              />
            </>
          ),
        },
        {
          value: "access",
          label: t("dns.secret"),
          content: (
            <>
              <TextField
                name="url"
                type="url"
                label={t("dns.url")}
                description={t("dns.urlHint")}
                placeholder="http://10.0.0.10:5380"
              />
              <TextField
                name="secret"
                type="password"
                autoComplete="off"
                label={t("dns.secret")}
              />
              <TextField
                name="propagation_seconds"
                type="number"
                min={0}
                max={600}
                label={t("dns.propagation")}
                description={t("dns.propagationHint")}
                placeholder="30"
              />
            </>
          ),
        },
      ]}
    />
  )
}
