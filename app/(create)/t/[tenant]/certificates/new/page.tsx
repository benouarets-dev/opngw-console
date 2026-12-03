import { notFound } from "next/navigation"

import { CreateFlow } from "@/components/page/create-flow"
import { SelectField, TextAreaField, TextField } from "@/components/page/fields"
import { load } from "@/lib/control"
import { getT } from "@/lib/i18n/server"
import { getTenant } from "@/lib/session"
import type { PkiInfo } from "@/lib/types"

import { issueCertificate } from "@/app/(console)/t/[tenant]/actions"

/** A new certificate from the tenant's internal CA; the key or bundle is offered once here. */
export default async function IssueCertificatePage({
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
  if (pki.authorities.length === 0) notFound()
  return (
    <CreateFlow
      title={t("certs.issue")}
      description={t("certs.internalHint")}
      context={`${organization.name} · ${entry.tenant.name}`}
      action={issueCertificate.bind(null, tenant)}
      submit={t("certs.issue")}
      cancelHref={`/t/${tenant}/certificates`}
      steps={[
        {
          value: "subject",
          label: t("certs.commonName"),
          content: (
            <>
              <SelectField
                name="profile"
                label={t("certs.profile")}
                defaultValue="server"
                options={[
                  { value: "server", label: t("certs.server") },
                  { value: "client", label: t("certs.client") },
                ]}
              />
              <TextField
                name="common_name"
                label={t("certs.commonName")}
                required
                maxLength={64}
                placeholder="orders"
              />
              <TextField
                name="names"
                label={t("certs.names")}
                description={t("certs.namesHint")}
                placeholder="orders.internal 10.0.0.7"
                className="font-mono"
              />
              <TextField
                name="validity_days"
                type="number"
                min={1}
                max={397}
                defaultValue={90}
                label={t("certs.validity")}
              />
            </>
          ),
        },
        {
          value: "csr",
          label: t("certs.csr"),
          content: (
            <TextAreaField
              name="csr"
              label={t("certs.csr")}
              description={t("certs.csrHint")}
              rows={6}
              className="font-mono text-xs"
            />
          ),
        },
        {
          value: "p12",
          label: t("certs.p12"),
          content: (
            <TextField
              name="pkcs12_password"
              type="password"
              autoComplete="new-password"
              minLength={8}
              label={t("certs.p12")}
            />
          ),
        },
      ]}
    />
  )
}
