import { BanIcon, FileBadgeIcon, Trash2Icon } from "lucide-react"

import { ActionForm } from "@/components/page/action-form"
import { Code } from "@/components/page/code"
import { CopyValue } from "@/components/page/copy-button"
import { NewButton } from "@/components/page/new-button"
import { DataTable, SearchField } from "@/components/page/data-table"
import { FilterMenu } from "@/components/page/filter-menu"
import { LinkTabs } from "@/components/page/link-tabs"
import { PageHeader } from "@/components/page/page-header"
import { PagedTable } from "@/components/page/paged-table"
import { SectionCard } from "@/components/page/section-card"
import { StatusBadge } from "@/components/page/status-badge"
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
  deleteDnsProvider,
  deleteEabKey,
  deletePublicCertificate,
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
    sort?: string
    publicSort?: string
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
          <NewButton href={`/t/${tenant}/certificates/new`}>
            {t("certs.issue")}
          </NewButton>
        )}
        {tab === "public" && pki.acme && writable && (
          <NewButton href={`/t/${tenant}/certificates/public/new`}>
            {t("public.request")}
          </NewButton>
        )}
        {tab === "acme-server" && writable && acmeServer.directory && (
          <NewButton href={`/t/${tenant}/certificates/acme-server/keys/new`}>
            {t("acmeServer.create")}
          </NewButton>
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
            id="certificates"
            sort={{ value: query.sort }}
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
              {
                id: "commonName",
                header: t("certs.commonName"),
                sortable: true,
              },
              { id: "names", header: t("certs.names") },
              { id: "profile", header: t("certs.profile"), sortable: true },
              { id: "expires", header: t("certs.expires"), sortable: true },
              { id: "actions", header: "", align: "right", className: "w-0" },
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
                  id: c.serial,
                  sortValues: { commonName: c.common_name, expires },
                  cells: {
                    commonName: (
                      <span className="font-medium">{c.common_name}</span>
                    ),
                    names: (
                      <code className="font-mono text-xs">
                        {c.names.join(" ") || "–"}
                      </code>
                    ),
                    profile: c.profile,
                    expires: (
                      <span className="flex items-center gap-2">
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
                      </span>
                    ),
                    actions:
                      writable && !c.revoked_at ? (
                        <ActionForm
                          action={revokeCertificate.bind(
                            null,
                            tenant,
                            c.serial
                          )}
                          submit={t("certs.revoke")}
                          icon={<BanIcon />}
                        />
                      ) : null,
                  },
                }
              })}
          />
          {root && (
            <SectionCard
              title={t("certs.root")}
              description={t("certs.rootHint")}
            >
              <Code
                value={root.pem}
                language="pem"
                title="ca.pem"
                size="sm"
                contentClassName="max-h-64"
              />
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
            id="public-certificates"
            sort={{ value: query.publicSort, name: "publicSort" }}
            columns={[
              { id: "hosts", header: t("public.hosts"), sortable: true },
              { id: "challenge", header: t("public.challenge") },
              { id: "status", header: t("databases.status"), sortable: true },
              { id: "expires", header: t("certs.expires"), sortable: true },
              { id: "actions", header: "", align: "right", className: "w-0" },
            ]}
            empty={t("public.empty")}
            emptyIcon={FileBadgeIcon}
            rows={publicCerts.map((c) => ({
              id: c.id,
              sortValues: {
                hosts: c.hosts.join(" "),
                status: c.status,
                expires: c.not_after,
              },
              cells: {
                hosts: (
                  <code className="font-mono text-xs">{c.hosts.join(" ")}</code>
                ),
                challenge: c.dns_provider_id
                  ? `${CHALLENGE[c.challenge]} · ${providerName.get(c.dns_provider_id) ?? "?"}`
                  : CHALLENGE[c.challenge],
                status: (
                  <span className="flex flex-col items-start gap-1">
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
                  </span>
                ),
                expires: c.not_after ? date.format(new Date(c.not_after)) : "–",
                actions: writable ? (
                  <ActionForm
                    action={deletePublicCertificate.bind(null, tenant, c.id)}
                    submit={t("common.delete")}
                    icon={<Trash2Icon />}
                  />
                ) : null,
              },
            }))}
          />
          <SectionCard
            title={t("dns.title")}
            description={t("dns.hint")}
            flush
            action={
              pki.acme &&
              writable && (
                <NewButton
                  href={`/t/${tenant}/certificates/dns/new`}
                  variant="outline"
                  size="sm"
                >
                  {t("dns.new")}
                </NewButton>
              )
            }
          >
            <DataTable
              bare
              id="dns-providers"
              columns={[
                { id: "name", header: t("common.name"), sortable: true },
                { id: "kind", header: t("dns.kind") },
                { id: "url", header: t("dns.url") },
                {
                  id: "propagation",
                  header: t("dns.propagation"),
                  align: "right",
                },
                { id: "actions", header: "", align: "right", className: "w-0" },
              ]}
              empty={t("dns.empty")}
              rows={dnsProviders.map((p) => ({
                id: p.id,
                sortValues: { name: p.name },
                cells: {
                  name: <span className="font-medium">{p.name}</span>,
                  kind: p.kind === "cloudflare" ? "Cloudflare" : "Webhook",
                  url: p.url ? (
                    <code className="font-mono text-xs">{p.url}</code>
                  ) : (
                    "–"
                  ),
                  propagation: `${p.propagation_seconds} s`,
                  actions: writable ? (
                    <ActionForm
                      action={deleteDnsProvider.bind(null, tenant, p.id)}
                      submit={t("common.delete")}
                      icon={<Trash2Icon />}
                    />
                  ) : null,
                },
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
            id="eab-keys"
            columns={[
              { id: "name", header: t("common.name"), sortable: true },
              { id: "keyId", header: t("acmeServer.keyId") },
              { id: "actions", header: "", align: "right", className: "w-0" },
            ]}
            empty={t("acmeServer.empty")}
            rows={acmeServer.eab_keys.map((k) => ({
              id: k.id,
              sortValues: { name: k.name },
              cells: {
                name: <span className="font-medium">{k.name}</span>,
                keyId: <code className="font-mono text-xs">{k.id}</code>,
                actions: writable ? (
                  <ActionForm
                    action={deleteEabKey.bind(null, tenant, k.id)}
                    submit={t("common.delete")}
                    icon={<Trash2Icon />}
                  />
                ) : null,
              },
            }))}
          />
        </SectionCard>
      )}
    </>
  )
}
