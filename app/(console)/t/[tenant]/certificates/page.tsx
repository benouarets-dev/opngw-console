import { BanIcon, FileBadgeIcon, Trash2Icon } from "lucide-react"

import { ActionForm } from "@/components/action-form"
import { DataTable } from "@/components/data-table"
import { PagedTable } from "@/components/paged-table"
import { CreateDialog } from "@/components/create-dialog"
import { SecretValue } from "@/components/secret-value"
import { SelectField, TextAreaField, TextField } from "@/components/field"
import { PageHeader } from "@/components/page-header"
import { SettingsSection } from "@/components/settings-list"
import { Badge } from "@/components/ui/badge"
import { TabsContent, TabsList, TabsTrigger } from "@/components/ui/tabs"
import { TabOnly, UrlTabs } from "@/components/url-tabs"
import { load } from "@/lib/control"
import { getLocale, getT } from "@/lib/i18n/server"
import { canWrite, getTenant } from "@/lib/session"
import type {
  AcmeServerInfo,
  CertificateInfo,
  DnsProvider,
  PkiInfo,
  PublicCertificate,
} from "@/lib/types"

import {
  createDnsProvider,
  createEabKey,
  deleteDnsProvider,
  deleteEabKey,
  deletePublicCertificate,
  issueCertificate,
  requestPublicCertificate,
  revokeCertificate,
} from "../actions"

const SOON_MS = 30 * 24 * 3600 * 1000

export default async function CertificatesPage({
  params,
  searchParams,
}: {
  params: Promise<{ tenant: string }>
  searchParams: Promise<{ tab?: string; page?: string; public?: string }>
}) {
  const [{ tenant }, { tab: requested, page, public: publicPage }] =
    await Promise.all([params, searchParams])
  // The sidebar links to a tab with ?tab=.
  const tab =
    (["internal", "public"] as const).find((t) => t === requested) ?? "internal"
  const { entry } = await getTenant(tenant)
  const [t, locale] = await Promise.all([getT(), getLocale()])
  const [certificates, pki, publicCerts, acmeServer, dnsProviders] =
    await Promise.all([
      load<CertificateInfo[]>(`/tenants/${tenant}/certificates`),
      load<PkiInfo>("/pki"),
      load<PublicCertificate[]>(`/tenants/${tenant}/public-certificates`),
      load<AcmeServerInfo>(`/tenants/${tenant}/acme-server`),
      load<DnsProvider[]>(`/tenants/${tenant}/dns-providers`),
    ])
  const providerName = new Map(dnsProviders.map((p) => [p.id, p.name]))
  const challengeName = {
    "http-01": "HTTP-01",
    "tls-alpn-01": "TLS-ALPN-01",
    "dns-01": "DNS-01",
  } as const
  const writable = canWrite(entry)
  const ready = pki.authorities.length > 0
  const root = pki.authorities.find((a) => a.id === "root")
  const date = new Intl.DateTimeFormat(locale, { dateStyle: "medium" })
  // Rendered per request on the server, so the current time is the request time.
  // eslint-disable-next-line react-hooks/purity
  const now = Date.now()
  return (
    <>
      <UrlTabs key={tab} defaultValue={tab}>
        <PageHeader
          icon={FileBadgeIcon}
          title={t("certs.title")}
          description={t("certs.hint")}
        >
          <TabOnly value="internal">
            {ready && writable && (
              <CreateDialog
                trigger={t("certs.issue")}
                title={t("certs.issue")}
                action={issueCertificate.bind(null, tenant)}
                submit={t("certs.issue")}
              >
                <SelectField
                  id="profile"
                  label={t("certs.profile")}
                  name="profile"
                  defaultValue="server"
                >
                  <option value="server">{t("certs.server")}</option>
                  <option value="client">{t("certs.client")}</option>
                </SelectField>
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
                  hint={t("certs.namesHint")}
                  placeholder="orders.internal 10.0.0.7"
                />
                <TextField
                  name="validity_days"
                  type="number"
                  min={1}
                  max={397}
                  defaultValue={90}
                  label={t("certs.validity")}
                />
                <TextAreaField
                  name="csr"
                  label={t("certs.csr")}
                  hint={t("certs.csrHint")}
                  className="font-mono text-xs"
                />
                <TextField
                  name="pkcs12_password"
                  type="password"
                  autoComplete="new-password"
                  minLength={8}
                  label={t("certs.p12")}
                />
              </CreateDialog>
            )}
          </TabOnly>
          <TabOnly value="public">
            {pki.acme && writable && (
              <CreateDialog
                trigger={t("public.request")}
                title={t("public.request")}
                description={t("public.challengeHint")}
                action={requestPublicCertificate.bind(null, tenant)}
                submit={t("public.request")}
              >
                <TextField
                  name="hosts"
                  label={t("public.hosts")}
                  hint={t("certs.namesHint")}
                  required
                  placeholder="api.example.com *.apps.example.com"
                />
                <SelectField
                  id="challenge"
                  label={t("public.challenge")}
                  name="challenge"
                  defaultValue="http-01"
                >
                  <option value="http-01">{t("public.http01")}</option>
                  <option value="tls-alpn-01">{t("public.tlsAlpn01")}</option>
                  <option value="dns-01" disabled={dnsProviders.length === 0}>
                    {t("public.dns01")}
                  </option>
                </SelectField>
                {dnsProviders.length > 0 && (
                  <SelectField
                    id="dns_provider_id"
                    label={t("public.dnsProvider")}
                    name="dns_provider_id"
                    defaultValue=""
                  >
                    <option value="">{t("public.none")}</option>
                    {dnsProviders.map((p) => (
                      <option key={p.id} value={p.id}>
                        {p.name}
                      </option>
                    ))}
                  </SelectField>
                )}
              </CreateDialog>
            )}
          </TabOnly>
          <TabOnly value="acme-server">
            {writable && acmeServer.directory && (
              <CreateDialog
                trigger={t("acmeServer.create")}
                title={t("acmeServer.create")}
                description={t("acmeServer.hint")}
                action={createEabKey.bind(null, tenant)}
                submit={t("acmeServer.create")}
              >
                <TextField
                  name="name"
                  label={t("acmeServer.keyName")}
                  required
                  maxLength={64}
                  placeholder="orders team"
                />
              </CreateDialog>
            )}
          </TabOnly>
        </PageHeader>
        <TabsList className="mt-4">
          <TabsTrigger value="internal">{t("certs.tabInternal")}</TabsTrigger>
          <TabsTrigger value="public">{t("certs.tabPublic")}</TabsTrigger>
          {ready && (
            <TabsTrigger value="acme-server">
              {t("certs.tabAcmeServer")}
            </TabsTrigger>
          )}
        </TabsList>
        <TabsContent value="internal" className="flex flex-col gap-6 pt-4">
          <SettingsSection
            title={t("certs.tabInternal")}
            description={t("certs.internalHint")}
          >
            {!ready && (
              <p className="text-sm text-muted-foreground">
                {t("certs.notSetUp")}
              </p>
            )}
            <PagedTable
              paged={{ page, params: { tab: "internal" } }}
              columns={[
                t("certs.commonName"),
                t("certs.names"),
                t("certs.profile"),
                t("certs.expires"),
                "",
              ]}
              empty={t("certs.empty")}
              rows={certificates.map((c) => {
                const expires = new Date(c.not_after).getTime()
                return [
                  <span key="n" className="font-medium">
                    {c.common_name}
                  </span>,
                  <code key="s" className="text-xs">
                    {c.names.join(" ") || "–"}
                  </code>,
                  c.profile,
                  <span key="e" className="flex items-center gap-2">
                    {date.format(expires)}
                    {c.revoked_at ? (
                      <Badge variant="destructive">{t("certs.revoked")}</Badge>
                    ) : (
                      expires - now < SOON_MS && (
                        <Badge variant="secondary">
                          {t("certs.expiringSoon")}
                        </Badge>
                      )
                    )}
                  </span>,
                  writable && !c.revoked_at ? (
                    <ActionForm
                      key="r"
                      action={revokeCertificate.bind(null, tenant, c.serial)}
                      submit={t("certs.revoke")}
                      icon={<BanIcon />}
                    />
                  ) : null,
                ]
              })}
            />
          </SettingsSection>
          {root && (
            <SettingsSection
              title={t("certs.root")}
              description={t("certs.rootHint")}
            >
              <SecretValue value={root.pem} label={t("certs.root")} />
            </SettingsSection>
          )}
        </TabsContent>
        <TabsContent value="public" className="flex flex-col gap-6 pt-4">
          <SettingsSection
            title={t("public.title")}
            description={t("public.hint")}
          >
            {!pki.acme && (
              <p className="text-sm text-muted-foreground">
                {t("public.disabled")}
              </p>
            )}
            <PagedTable
              paged={{
                page: publicPage,
                name: "public",
                params: { tab: "public" },
              }}
              columns={[
                t("public.hosts"),
                t("public.challenge"),
                "Status",
                t("certs.expires"),
                "",
              ]}
              empty={t("public.empty")}
              rows={publicCerts.map((c) => [
                <code key="h" className="text-xs">
                  {c.hosts.join(" ")}
                </code>,
                c.dns_provider_id
                  ? `${challengeName[c.challenge]} · ${providerName.get(c.dns_provider_id) ?? "?"}`
                  : challengeName[c.challenge],
                <span key="s" className="flex flex-col gap-1">
                  <Badge
                    variant={
                      c.status === "failed"
                        ? "destructive"
                        : c.status === "valid"
                          ? "secondary"
                          : "outline"
                    }
                  >
                    {t(`public.${c.status}`)}
                  </Badge>
                  {c.last_error && (
                    <span className="text-xs text-muted-foreground">
                      {c.last_error}
                    </span>
                  )}
                </span>,
                c.not_after ? date.format(new Date(c.not_after)) : "–",
                writable ? (
                  <ActionForm
                    key="d"
                    action={deletePublicCertificate.bind(null, tenant, c.id)}
                    submit={t("common.delete")}
                    icon={<Trash2Icon />}
                  />
                ) : null,
              ])}
            />
          </SettingsSection>
          <SettingsSection
            title={t("dns.title")}
            description={t("dns.hint")}
            action={
              pki.acme &&
              writable && (
                <CreateDialog
                  trigger={t("dns.new")}
                  title={t("dns.new")}
                  description={t("dns.hint")}
                  action={createDnsProvider.bind(null, tenant)}
                  submit={t("common.create")}
                >
                  <TextField
                    id="dns-name"
                    name="name"
                    label={t("common.name")}
                    required
                    maxLength={64}
                    placeholder="cloudflare-prod"
                  />
                  <SelectField
                    id="kind"
                    label={t("dns.kind")}
                    name="kind"
                    defaultValue="cloudflare"
                  >
                    <option value="cloudflare">{t("dns.cloudflare")}</option>
                    <option value="webhook">{t("dns.webhook")}</option>
                  </SelectField>
                  <TextField
                    name="url"
                    type="url"
                    label={t("dns.url")}
                    hint={t("dns.urlHint")}
                    placeholder="https://dns-hook.example.com/acme"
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
                    hint={t("dns.propagationHint")}
                    placeholder="30"
                  />
                </CreateDialog>
              )
            }
          >
            <DataTable
              columns={[
                t("common.name"),
                t("dns.kind"),
                t("dns.url"),
                t("dns.propagation"),
                "",
              ]}
              empty={t("dns.empty")}
              rows={dnsProviders.map((p) => [
                <span key="n" className="font-medium">
                  {p.name}
                </span>,
                p.kind === "cloudflare" ? "Cloudflare" : "Webhook",
                p.url ? (
                  <code key="u" className="text-xs">
                    {p.url}
                  </code>
                ) : (
                  "–"
                ),
                `${p.propagation_seconds} s`,
                writable ? (
                  <ActionForm
                    key="d"
                    action={deleteDnsProvider.bind(null, tenant, p.id)}
                    submit={t("common.delete")}
                    icon={<Trash2Icon />}
                  />
                ) : null,
              ])}
            />
          </SettingsSection>
        </TabsContent>
        {ready && (
          <TabsContent value="acme-server" className="flex flex-col gap-6 pt-4">
            <SettingsSection
              title={t("acmeServer.title")}
              description={t("acmeServer.hint")}
            >
              {acmeServer.directory ? (
                <p className="text-sm">
                  {t("acmeServer.directory")}:{" "}
                  <code className="text-xs select-all">
                    {acmeServer.directory}
                  </code>
                </p>
              ) : (
                <p className="text-sm text-muted-foreground">
                  {t("acmeServer.noUrl")}
                </p>
              )}
              <DataTable
                columns={[t("common.name"), t("acmeServer.keyId"), ""]}
                empty={t("acmeServer.empty")}
                rows={acmeServer.eab_keys.map((k) => [
                  <span key="n" className="font-medium">
                    {k.name}
                  </span>,
                  <code key="i" className="text-xs">
                    {k.id}
                  </code>,
                  writable ? (
                    <ActionForm
                      key="d"
                      action={deleteEabKey.bind(null, tenant, k.id)}
                      submit={t("common.delete")}
                      icon={<Trash2Icon />}
                    />
                  ) : null,
                ])}
              />
            </SettingsSection>
          </TabsContent>
        )}
      </UrlTabs>
    </>
  )
}
