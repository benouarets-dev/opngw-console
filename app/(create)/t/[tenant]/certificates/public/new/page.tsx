import { notFound } from "next/navigation"

import { CreateFlow } from "@/components/page/create-flow"
import { SelectField, TextField } from "@/components/page/fields"
import { NativeSelectOption } from "@/components/ui/native-select"
import { load } from "@/lib/control"
import { getT } from "@/lib/i18n/server"
import { getTenant } from "@/lib/session"
import type { DnsProvider, PkiInfo } from "@/lib/types"

import { requestPublicCertificate } from "@/app/(console)/t/[tenant]/actions"

/** A new public certificate from ACME for hosts of the tenant. */
export default async function RequestPublicCertificatePage({
  params,
}: {
  params: Promise<{ tenant: string }>
}) {
  const { tenant } = await params
  const [{ organization, entry }, t, pki, dnsProviders] = await Promise.all([
    getTenant(tenant),
    getT(),
    load<PkiInfo>("/pki"),
    load<DnsProvider[]>(`/tenants/${tenant}/dns-providers`),
  ])
  if (!pki.acme) notFound()
  return (
    <CreateFlow
      title={t("public.request")}
      description={t("certs.hint")}
      context={`${organization.name} · ${entry.tenant.name}`}
      action={requestPublicCertificate.bind(null, tenant)}
      submit={t("public.request")}
      cancelHref={`/t/${tenant}/certificates?tab=public`}
      steps={[
        {
          value: "hosts",
          label: t("public.hosts"),
          content: (
            <TextField
              name="hosts"
              label={t("public.hosts")}
              description={t("certs.namesHint")}
              required
              placeholder="api.example.com *.apps.example.com"
              className="font-mono"
            />
          ),
        },
        {
          value: "challenge",
          label: t("public.challenge"),
          description: t("public.challengeHint"),
          content: (
            <>
              <SelectField
                name="challenge"
                label={t("public.challenge")}
                defaultValue="http-01"
              >
                <NativeSelectOption value="http-01">
                  {t("public.http01")}
                </NativeSelectOption>
                <NativeSelectOption value="tls-alpn-01">
                  {t("public.tlsAlpn01")}
                </NativeSelectOption>
                <NativeSelectOption
                  value="dns-01"
                  disabled={dnsProviders.length === 0}
                >
                  {t("public.dns01")}
                </NativeSelectOption>
              </SelectField>
              {dnsProviders.length > 0 && (
                <SelectField
                  name="dns_provider_id"
                  label={t("public.dnsProvider")}
                  defaultValue=""
                  options={[
                    { value: "", label: t("public.none") },
                    ...dnsProviders.map((p) => ({
                      value: p.id,
                      label: p.name,
                    })),
                  ]}
                />
              )}
            </>
          ),
        },
      ]}
    />
  )
}
