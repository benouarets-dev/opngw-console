import { BanIcon, FileBadgeIcon, Trash2Icon } from "lucide-react"

import { ActionForm } from "@/components/page/action-form"
import { CopyButton, CopyValue } from "@/components/page/copy-button"
import { CreateDialog } from "@/components/page/create-dialog"
import { DataTable, SearchField } from "@/components/page/data-table"
import { SelectField, TextAreaField, TextField } from "@/components/page/fields"
import { FilterMenu } from "@/components/page/filter-menu"
import { LinkTabs } from "@/components/page/link-tabs"
import { PageHeader } from "@/components/page/page-header"
import { PagedTable } from "@/components/page/paged-table"
import { SectionCard } from "@/components/page/section-card"
import { StatusBadge } from "@/components/page/status-badge"
import { NativeSelectOption } from "@/components/ui/native-select"
import { load } from "@/lib/control"
import { getLocale, getT } from "@/lib/i18n/server"
import { matches } from "@/lib/search"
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

const CHALLENGE = {
  "http-01": "HTTP-01",
  "tls-alpn-01": "TLS-ALPN-01",
  "dns-01": "DNS-01",
} as const

/**
 * Certificates: the tenant's internal CA (issue, revoke, root), public certificates from ACME
 * with DNS providers, and the tenant's own ACME server (`?tab=acme-server`, once the CA is set up).
 */
export default async function CertificatesPage({
  params,
  searchParams,
}: {
  params: Promise<{ tenant: string }>
  searchParams: Promise<{
    tab?: string
    page?: string
    public?: string
    q?: string
    status?: string
  }>
}) {
  const [{ tenant }, query] = await Promise.all([params, searchParams])
  const { tab: requested, page, public: publicPage, q } = query
  const status = (["active", "expiring", "revoked"] as const).find(
    (s) => s === query.status
  )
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
  const ready = pki.authorities.length > 0
  const tabs = ready
    ? (["internal", "public", "acme-server"] as const)
    : (["internal", "public"] as const)
  const tab = tabs.find((t) => t === requested) ?? "internal"
  const providerName = new Map(dnsProviders.map((p) => [p.id, p.name]))
  const writable = canWrite(entry)
  const root = pki.authorities.find((a) => a.id === "root")
  const date = new Intl.DateTimeFormat(locale, { dateStyle: "medium" })
  // Rendered per request on the server, so the current time is the request time.
  // eslint-disable-next-line react-hooks/purity
  const now = Date.now()
  const labels = {
    internal: t("certs.tabInternal"),
    public: t("certs.tabPublic"),
    "acme-server": t("certs.tabAcmeServer"),
  }
  return (
    <>
      <PageHeader title={t("certs.title")} description={t("certs.hint")}>
        {tab === "internal" && ready && writable && (
          <CreateDialog
            sections={[
              {
                value: "csr",
                label: t("certs.csr"),
                content: (
                  <>
                    <TextAreaField
                      name="csr"
                      label={t("certs.csr")}
                      description={t("certs.csrHint")}
                      rows={6}
                      className="font-mono text-xs"
                    />
                  </>
                ),
              },
              {
                value: "p12",
                label: t("certs.p12"),
                content: (
                  <>
                    <TextField
                      name="pkcs12_password"
                      type="password"
                      autoComplete="new-password"
                      minLength={8}
                      label={t("certs.p12")}
                    />
                  </>
                ),
              },
            ]}
            trigger={t("certs.issue")}
            title={t("certs.issue")}
            action={issueCertificate.bind(null, tenant)}
            submit={t("certs.issue")}
            wide
          >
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
          </CreateDialog>
        )}
        {tab === "public" && pki.acme && writable && (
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
              description={t("certs.namesHint")}
              required
              placeholder="api.example.com *.apps.example.com"
              className="font-mono"
            />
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
                  ...dnsProviders.map((p) => ({ value: p.id, label: p.name })),
                ]}
              />
            )}
          </CreateDialog>
        )}
        {tab === "acme-server" && writable && acmeServer.directory && (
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
      </PageHeader>
      <LinkTabs
        value={tab}
        tabs={tabs.map((value) => ({
          value,
          label: labels[value],
          href: `?tab=${value}`,
        }))}
      />
      {tab === "internal" && (
        <>
          <p className="max-w-3xl text-sm text-muted-foreground">
            {ready ? t("certs.internalHint") : t("certs.notSetUp")}
          </p>
          <PagedTable
            page={page}
            params={{ tab: "internal", q, status }}
            toolbar={
              <>
                <SearchField
                  placeholder={t("search.table")}
                  value={q}
                  keep={{ tab: "internal", status }}
                />
                <FilterMenu
                  label={t("filter.title")}
                  active={!!status}
                  groups={[
                    {
                      label: t("filter.by"),
                      items: [undefined, "active", "expiring", "revoked"].map(
                        (s) => ({
                          label: s
                            ? t(
                                s === "active"
                                  ? "certs.active"
                                  : s === "expiring"
                                    ? "certs.expiringSoon"
                                    : "certs.revoked"
                              )
                            : t("filter.all"),
                          href: `?${new URLSearchParams({ tab: "internal", ...(q ? { q } : {}), ...(s ? { status: s } : {}) })}`,
                          checked: status === s,
                        })
                      ),
                    },
                  ]}
                />
              </>
            }
            columns={[
              t("certs.commonName"),
              t("certs.names"),
              t("certs.profile"),
              t("certs.expires"),
              { label: "", align: "right", className: "w-0" },
            ]}
            empty={t("certs.empty")}
            emptyIcon={FileBadgeIcon}
            rows={certificates
              .filter((c) => {
                const soon = new Date(c.not_after).getTime() - now < SOON_MS
                const state = c.revoked_at
                  ? "revoked"
                  : soon
                    ? "expiring"
                    : "active"
                return (
                  (!status || state === status) &&
                  matches(q, c.common_name, ...c.names)
                )
              })
              .map((c) => {
                const expires = new Date(c.not_after).getTime()
                return {
                  key: c.serial,
                  cells: [
                    <span key="n" className="font-medium">
                      {c.common_name}
                    </span>,
                    <code key="s" className="font-mono text-xs">
                      {c.names.join(" ") || "–"}
                    </code>,
                    c.profile,
                    <span key="e" className="flex items-center gap-2">
                      {date.format(expires)}
                      {c.revoked_at ? (
                        <StatusBadge tone="danger">
                          {t("certs.revoked")}
                        </StatusBadge>
                      ) : (
                        expires - now < SOON_MS && (
                          <StatusBadge tone="warning">
                            {t("certs.expiringSoon")}
                          </StatusBadge>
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
                  ],
                }
              })}
          />
          {root && (
            <SectionCard
              title={t("certs.root")}
              description={t("certs.rootHint")}
              action={<CopyButton value={root.pem} label={t("common.copy")} />}
            >
              <pre className="max-h-64 overflow-auto rounded-lg border bg-muted/50 p-3 font-mono text-xs">
                {root.pem}
              </pre>
            </SectionCard>
          )}
        </>
      )}
      {tab === "public" && (
        <>
          <p className="max-w-3xl text-sm text-muted-foreground">
            {pki.acme ? t("public.hint") : t("public.disabled")}
          </p>
          <PagedTable
            page={publicPage}
            name="public"
            params={{ tab: "public" }}
            columns={[
              t("public.hosts"),
              t("public.challenge"),
              t("databases.status"),
              t("certs.expires"),
              { label: "", align: "right", className: "w-0" },
            ]}
            empty={t("public.empty")}
            emptyIcon={FileBadgeIcon}
            rows={publicCerts.map((c) => ({
              key: c.id,
              cells: [
                <code key="h" className="font-mono text-xs">
                  {c.hosts.join(" ")}
                </code>,
                c.dns_provider_id
                  ? `${CHALLENGE[c.challenge]} · ${providerName.get(c.dns_provider_id) ?? "?"}`
                  : CHALLENGE[c.challenge],
                <span key="s" className="flex flex-col items-start gap-1">
                  <StatusBadge
                    tone={
                      c.status === "failed"
                        ? "danger"
                        : c.status === "valid"
                          ? "success"
                          : "warning"
                    }
                    pulse={c.status !== "failed" && c.status !== "valid"}
                  >
                    {t(`public.${c.status}`)}
                  </StatusBadge>
                  {c.last_error && (
                    <span className="text-xs whitespace-normal text-muted-foreground">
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
              ],
            }))}
          />
          <SectionCard
            title={t("dns.title")}
            description={t("dns.hint")}
            flush
            action={
              pki.acme &&
              writable && (
                <CreateDialog
                  variant="outline"
                  size="sm"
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
                    name="kind"
                    label={t("dns.kind")}
                    defaultValue="cloudflare"
                    options={[
                      { value: "cloudflare", label: t("dns.cloudflare") },
                      { value: "webhook", label: t("dns.webhook") },
                    ]}
                  />
                  <TextField
                    name="url"
                    type="url"
                    label={t("dns.url")}
                    description={t("dns.urlHint")}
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
                    description={t("dns.propagationHint")}
                    placeholder="30"
                  />
                </CreateDialog>
              )
            }
          >
            <DataTable
              bare
              columns={[
                t("common.name"),
                t("dns.kind"),
                t("dns.url"),
                { label: t("dns.propagation"), align: "right" },
                { label: "", align: "right", className: "w-0" },
              ]}
              empty={t("dns.empty")}
              rows={dnsProviders.map((p) => ({
                key: p.id,
                cells: [
                  <span key="n" className="font-medium">
                    {p.name}
                  </span>,
                  p.kind === "cloudflare" ? "Cloudflare" : "Webhook",
                  p.url ? (
                    <code key="u" className="font-mono text-xs">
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
                ],
              }))}
            />
          </SectionCard>
        </>
      )}
      {tab === "acme-server" && (
        <SectionCard
          title={t("acmeServer.title")}
          description={t("acmeServer.hint")}
          flush
        >
          <div className="border-b px-4 pb-4 text-sm">
            {acmeServer.directory ? (
              <span className="flex flex-wrap items-center gap-2">
                <span className="text-muted-foreground">
                  {t("acmeServer.directory")}
                </span>
                <CopyValue value={acmeServer.directory} />
              </span>
            ) : (
              <span className="text-muted-foreground">
                {t("acmeServer.noUrl")}
              </span>
            )}
          </div>
          <DataTable
            bare
            columns={[
              t("common.name"),
              t("acmeServer.keyId"),
              { label: "", align: "right", className: "w-0" },
            ]}
            empty={t("acmeServer.empty")}
            rows={acmeServer.eab_keys.map((k) => ({
              key: k.id,
              cells: [
                <span key="n" className="font-medium">
                  {k.name}
                </span>,
                <code key="i" className="font-mono text-xs">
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
              ],
            }))}
          />
        </SectionCard>
      )}
    </>
  )
}
