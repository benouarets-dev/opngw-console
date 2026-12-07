import {
  BanIcon,
  FileBadgeIcon,
  GlobeLockIcon,
  KeyRoundIcon,
  ServerCogIcon,
  Trash2Icon,
} from "lucide-react"

import { ActionForm } from "@/components/app/action-form"
import { Code } from "@/components/app/code"
import { CopyValue } from "@/components/app/copy-button"
import { NewButton } from "@/components/app/new-button"
import { DataTable } from "@/components/app/data-table"
import { LinkTabs } from "@/components/app/link-tabs"
import { ListToolbar } from "@/components/app/list-toolbar"
import { NameCell } from "@/components/app/name-cell"
import { PageHeader } from "@/components/opngw/page-header"
import { Pager } from "@/components/app/pager"
import { ResourceCard } from "@/components/app/resource-grid"
import { ResourceList } from "@/components/app/resource-list"
import { SectionCard } from "@/components/app/section-card"
import { StatusBadge } from "@/components/opngw/status-badge"
import type { View } from "@/components/opngw/view-toggle"
import { load } from "@/lib/control"
import { getLocale, getT } from "@/lib/i18n/server"
import { listUrl, newestFirst, oneOf } from "@/lib/list"
import { paginate } from "@/lib/paging"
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

/** Product names of the DNS provider kinds (not translated). */
const DNS_KINDS: Record<DnsProvider["kind"], string> = {
  cloudflare: "Cloudflare",
  technitium: "Technitium",
  hetzner: "Hetzner DNS",
  webhook: "Webhook",
}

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
    q?: string
    status?: string
    sort?: string
    view?: string
  }>
}) {
  const [{ tenant }, query] = await Promise.all([params, searchParams])
  const { tab: requested, page, q } = query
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
  const status =
    tab === "internal"
      ? oneOf(["active", "expiring", "revoked"] as const, query.status)
      : tab === "public"
        ? oneOf(["valid", "pending", "failed"] as const, query.status)
        : undefined
  const providerName = new Map(dnsProviders.map((p) => [p.id, p.name]))
  const writable = canWrite(entry)
  const root = pki.authorities.find((a) => a.id === "root")
  const date = new Intl.DateTimeFormat(locale, { dateStyle: "medium" })
  // Rendered per request on the server, so the current time is the request time.
  // eslint-disable-next-line react-hooks/purity
  const now = Date.now()
  const view: View = query.view === "grid" ? "grid" : "list"
  const sort = oneOf(["newest", "expires"] as const, query.sort)
  const state = {
    tab,
    q,
    sort,
    status,
    view: view === "grid" ? view : undefined,
  }
  const url = listUrl(state)
  const stateOf = (c: CertificateInfo) =>
    c.revoked_at
      ? "revoked"
      : new Date(c.not_after).getTime() - now < SOON_MS
        ? "expiring"
        : "active"
  const order = <T,>(
    rows: T[],
    name: (row: T) => string,
    created: (row: T) => string,
    expires: (row: T) => string
  ) =>
    rows.sort((a, b) =>
      sort === "newest"
        ? newestFirst(created(a), created(b))
        : sort === "expires"
          ? expires(a).localeCompare(expires(b))
          : name(a).localeCompare(name(b))
    )
  // The API returns every certificate: search, filter, sort and paging happen here.
  const internal = paginate(
    order(
      certificates.filter(
        (c) =>
          (!status || stateOf(c) === status) &&
          matches(q, c.common_name, ...c.names)
      ),
      (c) => c.common_name,
      (c) => c.created_at,
      (c) => c.not_after
    ),
    page
  )
  const publicList = paginate(
    order(
      publicCerts.filter(
        (c) => (!status || c.status === status) && matches(q, ...c.hosts)
      ),
      (c) => c.hosts.join(" "),
      (c) => c.created_at,
      (c) => c.not_after ?? "~"
    ),
    page
  )
  const stateBadge = (c: CertificateInfo) =>
    c.revoked_at ? (
      <StatusBadge tone="danger">{t("certs.revoked")}</StatusBadge>
    ) : stateOf(c) === "expiring" ? (
      <StatusBadge tone="warning">{t("certs.expiringSoon")}</StatusBadge>
    ) : null
  const publicBadge = (c: PublicCertificate) => (
    <StatusBadge
      tone={
        c.status === "failed"
          ? "danger"
          : c.status === "valid"
            ? "success"
            : "warning"
      }
      pulse={c.status === "pending"}
    >
      {t(`public.${c.status}`)}
    </StatusBadge>
  )
  const challenge = (c: PublicCertificate) =>
    c.dns_provider_id
      ? `${CHALLENGE[c.challenge]} · ${providerName.get(c.dns_provider_id) ?? "?"}`
      : CHALLENGE[c.challenge]
  const newInternal = writable && (
    <NewButton href={`/t/${tenant}/certificates/new`}>
      {t("certs.issue")}
    </NewButton>
  )
  const newPublic = writable && (
    <NewButton href={`/t/${tenant}/certificates/public/new`}>
      {t("public.request")}
    </NewButton>
  )
  const labels = {
    internal: t("certs.tabInternal"),
    public: t("certs.tabPublic"),
    "acme-server": t("certs.tabAcmeServer"),
  }
  return (
    <>
      <PageHeader title={t("certs.title")} description={t("certs.hint")}>
        {tab === "internal" && ready && newInternal}
        {tab === "public" && pki.acme && newPublic}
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
          <ResourceList
            view={view}
            id="certificates"
            toolbar={
              <ListToolbar
                state={state}
                view={view}
                filters={[
                  {
                    param: "status",
                    options: [
                      { value: "active", label: t("certs.active") },
                      { value: "expiring", label: t("certs.expiringSoon") },
                      { value: "revoked", label: t("certs.revoked") },
                    ],
                  },
                ]}
                sorts={[
                  { label: t("common.name") },
                  { value: "newest", label: t("filter.newest") },
                  { value: "expires", label: t("certs.expires") },
                ]}
              />
            }
            filtered={!!q || !!status}
            columns={[
              {
                id: "commonName",
                header: t("certs.commonName"),
                sortHref: url({ sort: undefined }),
                sorted: !sort ? "asc" : undefined,
              },
              { id: "names", header: t("certs.names") },
              { id: "profile", header: t("certs.profile") },
              { id: "serial", header: t("certs.serial") },
              {
                id: "created",
                header: t("common.created"),
                sortHref: url({ sort: "newest" }),
                sorted: sort === "newest" ? "desc" : undefined,
              },
              {
                id: "expires",
                header: t("certs.expires"),
                sortHref: url({ sort: "expires" }),
                sorted: sort === "expires" ? "asc" : undefined,
              },
              { id: "actions", header: "", align: "right", className: "w-0" },
            ]}
            empty={t("certs.empty")}
            emptyIcon={FileBadgeIcon}
            emptyAction={ready && newInternal}
            rows={internal.rows.map((c) => ({
              id: c.serial,
              cells: {
                commonName: (
                  <NameCell icon={FileBadgeIcon}>{c.common_name}</NameCell>
                ),
                names: (
                  <code className="font-mono text-xs text-muted-foreground">
                    {c.names.join(" ") || "–"}
                  </code>
                ),
                profile: c.profile,
                serial: (
                  <code className="font-mono text-xs text-muted-foreground">
                    {c.serial}
                  </code>
                ),
                created: date.format(new Date(c.created_at)),
                expires: (
                  <span className="flex items-center gap-2">
                    {date.format(new Date(c.not_after))}
                    {stateBadge(c)}
                  </span>
                ),
                actions:
                  writable && !c.revoked_at ? (
                    <ActionForm
                      action={revokeCertificate.bind(null, tenant, c.serial)}
                      submit={t("certs.revoke")}
                      confirm={t("certs.revokeConfirm")}
                      icon={<BanIcon />}
                      variant="destructive"
                    />
                  ) : null,
              },
            }))}
            cards={internal.rows.map((c) => (
              <ResourceCard
                key={c.serial}
                icon={FileBadgeIcon}
                title={c.common_name}
                status={stateBadge(c)}
                meta={
                  <span className="font-mono text-xs">
                    {c.names.join(" ") || c.profile}
                  </span>
                }
                footer={t("certs.expiresOn", {
                  date: date.format(new Date(c.not_after)),
                })}
              />
            ))}
            footer={
              <Pager
                page={internal.page}
                total={internal.total}
                params={state}
              />
            }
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
          <ResourceList
            view={view}
            id="public-certificates"
            toolbar={
              <ListToolbar
                state={state}
                view={view}
                filters={[
                  {
                    param: "status",
                    options: (["valid", "pending", "failed"] as const).map(
                      (s) => ({ value: s, label: t(`public.${s}`) })
                    ),
                  },
                ]}
                sorts={[
                  { label: t("common.name") },
                  { value: "newest", label: t("filter.newest") },
                  { value: "expires", label: t("certs.expires") },
                ]}
              />
            }
            filtered={!!q || !!status}
            columns={[
              {
                id: "hosts",
                header: t("public.hosts"),
                sortHref: url({ sort: undefined }),
                sorted: !sort ? "asc" : undefined,
              },
              { id: "challenge", header: t("public.challenge") },
              { id: "status", header: t("common.status") },
              {
                id: "created",
                header: t("common.created"),
                sortHref: url({ sort: "newest" }),
                sorted: sort === "newest" ? "desc" : undefined,
              },
              {
                id: "expires",
                header: t("certs.expires"),
                sortHref: url({ sort: "expires" }),
                sorted: sort === "expires" ? "asc" : undefined,
              },
              { id: "actions", header: "", align: "right", className: "w-0" },
            ]}
            empty={t("public.empty")}
            emptyIcon={GlobeLockIcon}
            emptyAction={pki.acme && newPublic}
            rows={publicList.rows.map((c) => ({
              id: c.id,
              cells: {
                hosts: (
                  <NameCell icon={GlobeLockIcon}>{c.hosts.join(" ")}</NameCell>
                ),
                challenge: challenge(c),
                status: (
                  <span className="flex flex-col items-start gap-1">
                    {publicBadge(c)}
                    {c.last_error && (
                      <span className="text-xs whitespace-normal text-muted-foreground">
                        {c.last_error}
                      </span>
                    )}
                  </span>
                ),
                created: date.format(new Date(c.created_at)),
                expires: c.not_after ? date.format(new Date(c.not_after)) : "–",
                actions: writable ? (
                  <ActionForm
                    action={deletePublicCertificate.bind(null, tenant, c.id)}
                    submit={t("common.delete")}
                    confirm={t("public.deleteConfirm")}
                    icon={<Trash2Icon />}
                    variant="destructive"
                  />
                ) : null,
              },
            }))}
            cards={publicList.rows.map((c) => (
              <ResourceCard
                key={c.id}
                icon={GlobeLockIcon}
                title={c.hosts.join(" ")}
                status={publicBadge(c)}
                meta={challenge(c)}
                footer={
                  c.not_after
                    ? t("certs.expiresOn", {
                        date: date.format(new Date(c.not_after)),
                      })
                    : date.format(new Date(c.created_at))
                }
              />
            ))}
            footer={
              <Pager
                page={publicList.page}
                total={publicList.total}
                params={state}
              />
            }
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
                  name: <NameCell icon={ServerCogIcon}>{p.name}</NameCell>,
                  kind: DNS_KINDS[p.kind],
                  url: p.url ? (
                    <code className="font-mono text-xs text-muted-foreground">
                      {p.url}
                    </code>
                  ) : (
                    "–"
                  ),
                  propagation: `${p.propagation_seconds} s`,
                  actions: writable ? (
                    <ActionForm
                      action={deleteDnsProvider.bind(null, tenant, p.id)}
                      submit={t("common.delete")}
                      confirm={t("dns.deleteConfirm")}
                      icon={<Trash2Icon />}
                      variant="destructive"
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
                name: <NameCell icon={KeyRoundIcon}>{k.name}</NameCell>,
                keyId: (
                  <code className="font-mono text-xs text-muted-foreground">
                    {k.id}
                  </code>
                ),
                actions: writable ? (
                  <ActionForm
                    action={deleteEabKey.bind(null, tenant, k.id)}
                    submit={t("common.delete")}
                    confirm={t("acmeServer.deleteConfirm")}
                    icon={<Trash2Icon />}
                    variant="destructive"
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
