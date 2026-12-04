import {
  CircleCheckIcon,
  GlobeIcon,
  KeyRoundIcon,
  LinkIcon,
  ScrollTextIcon,
  TriangleAlertIcon,
} from "lucide-react"
import Link from "next/link"
import { notFound } from "next/navigation"

import { ActionForm } from "@/components/app/action-form"
import { CopyValue } from "@/components/app/copy-button"
import { DataTable } from "@/components/app/data-table"
import { NameCell } from "@/components/app/name-cell"
import { RowActions } from "@/components/app/row-actions"
import { SectionCard } from "@/components/app/section-card"
import { PageHeader } from "@/components/opngw/page-header"
import { IdpForm } from "@/components/sso/idp-form"
import {
  CheckboxField,
  SelectField,
  TextAreaField,
  TextField,
} from "@/components/page/fields"
import { Alert, AlertDescription } from "@/components/ui/alert"
import { Badge } from "@/components/ui/badge"
import { buttonVariants } from "@/components/ui/button"
import { ApiError, control, load } from "@/lib/control"
import { getLocale, getT } from "@/lib/i18n/server"
import { asIdpView, daysLeft, type RealmSsoView } from "@/lib/realm-sso"
import {
  addDomain,
  createScimToken,
  createSetupLink,
  deleteConnection,
  removeDomain,
  revokeScimToken,
  revokeSetupLink,
  saveConnection,
  saveSettings,
  startTest,
  verifyDomain,
} from "@/lib/realm-sso-actions"
import { getTenant } from "@/lib/session"
import type { AuditRecord, RealmOrganization } from "@/lib/types"

const AUDIT_PAGE = 20

/** Enterprise SSO of a directory organization: connection, domains, test, setup links, SCIM, audit. */
export default async function OrganizationSsoPage({
  params,
  searchParams,
}: {
  params: Promise<{ tenant: string; realm: string; organization: string }>
  searchParams: Promise<{ protocol?: string; before?: string }>
}) {
  const [{ tenant, realm, organization: id }, query] = await Promise.all([
    params,
    searchParams,
  ])
  const { entry } = await getTenant(tenant)
  if (entry.role !== "admin") notFound()
  const org = `/tenants/${tenant}/realms/${realm}/organizations/${id}`
  const base = `${org}/sso`
  let organization: RealmOrganization
  try {
    organization = await control<RealmOrganization>(org)
  } catch (error) {
    if (error instanceof ApiError && error.status === 404) notFound()
    throw error
  }
  const before = Number(query.before) || undefined
  const audit = new URLSearchParams({ limit: String(AUDIT_PAGE + 1) })
  if (before) audit.set("before", String(before))
  const [t, locale, view, records] = await Promise.all([
    getT(),
    getLocale(),
    load<RealmSsoView>(base),
    load<AuditRecord[]>(`${base}/audit?${audit}`),
  ])
  const date = new Intl.DateTimeFormat(locale, { dateStyle: "medium" })
  const time = new Intl.DateTimeFormat(locale, {
    dateStyle: "medium",
    timeStyle: "short",
  })
  const c = view.connection
  const left = daysLeft(view.certificates_expire_at)
  const test = c?.last_test
  const shown = records.slice(0, AUDIT_PAGE)
  const older = records.length > AUDIT_PAGE ? shown.at(-1)?.seq : undefined
  return (
    <>
      <PageHeader
        title={t("realmSso.title")}
        description={t("realmSso.for", { organization: organization.name })}
        badge={
          c && (
            <Badge variant={c.enabled ? "secondary" : "outline"}>
              {c.enabled ? t("realmSso.on") : t("realmSso.off")}
            </Badge>
          )
        }
      />
      {left !== null && left <= 30 && (
        <Alert variant={left < 0 ? "destructive" : "default"} role="alert">
          <TriangleAlertIcon />
          <AlertDescription>
            {left < 0
              ? t("realmSso.certExpired")
              : t("realmSso.certExpires", { days: String(left) })}
          </AlertDescription>
        </Alert>
      )}
      <IdpForm
        view={asIdpView(view)}
        save={saveConnection.bind(null, base)}
        remove={deleteConnection.bind(null, base)}
        groups
        protocol={query.protocol}
        enforceNew={false}
      />
      {c && (
        <ActionForm
          title={t("realmSso.settings")}
          action={saveSettings.bind(null, base, {
            name: c.name,
            config: c.config,
          })}
          submit={t("common.save")}
        >
          <CheckboxField
            name="enabled"
            label={t("realmSso.enabled")}
            description={t("realmSso.enabledHint")}
            defaultChecked={c.enabled}
          />
          <SelectField
            name="enforcement"
            label={t("realmSso.enforcement")}
            defaultValue={c.enforcement}
            options={[
              { value: "fallback", label: t("realmSso.fallback") },
              { value: "sso_only", label: t("realmSso.ssoOnly") },
            ]}
          />
          <CheckboxField
            name="jit"
            label={t("realmSso.jit")}
            description={t("realmSso.jitHint")}
            defaultChecked={c.jit}
          />
          <TextField
            name="default_roles"
            label={t("realmSso.defaultRoles")}
            description={t("realmSso.defaultRolesHint")}
            defaultValue={c.default_roles.join(", ")}
          />
          <TextAreaField
            name="group_roles"
            label={t("realmSso.groupRoles")}
            description={t("realmSso.groupRolesHint")}
            rows={4}
            spellCheck={false}
            className="font-mono text-xs"
            defaultValue={c.group_roles
              .map((g) => `${g.group} = ${g.roles.join(", ")}`)
              .join("\n")}
          />
          <TextAreaField
            name="attributes"
            label={t("realmSso.attributes")}
            description={t("realmSso.attributesHint")}
            rows={3}
            spellCheck={false}
            className="font-mono text-xs"
            defaultValue={Object.entries(c.attributes)
              .map(([k, v]) => `${k} = ${v}`)
              .join("\n")}
          />
        </ActionForm>
      )}
      {c && (
        <SectionCard
          title={t("realmSso.test")}
          description={t("realmSso.testHint")}
          action={
            <ActionForm
              action={startTest.bind(null, base)}
              submit={t("realmSso.testStart")}
              variant="outline"
              size="sm"
            />
          }
        >
          {test ? (
            <p className="flex items-center gap-2 text-sm">
              {test.ok ? (
                <CircleCheckIcon className="size-4 text-success" />
              ) : (
                <TriangleAlertIcon className="size-4 text-destructive" />
              )}
              {test.ok
                ? t("realmSso.testOk", {
                    subject: test.subject ?? "–",
                    email: test.email ?? "–",
                    groups: (test.groups ?? []).join(", ") || "–",
                  })
                : t("realmSso.testFailed", { error: test.error ?? "–" })}{" "}
              <span className="text-muted-foreground">
                {time.format(new Date(test.at))}
              </span>
            </p>
          ) : (
            <p className="text-sm text-muted-foreground">
              {t("realmSso.testNever")}
            </p>
          )}
        </SectionCard>
      )}
      <SectionCard
        title={t("realmSso.domains")}
        description={t("realmSso.domainsHint")}
        flush
      >
        <DataTable
          bare
          id="realm-sso-domains"
          columns={[
            { id: "domain", header: t("realmSso.domain") },
            { id: "record", header: t("realmSso.record") },
            { id: "actions", header: "", align: "right", className: "w-0" },
          ]}
          empty={t("realmSso.noDomains")}
          emptyIcon={GlobeIcon}
          rows={view.domains.map((d) => ({
            id: d.domain,
            cells: {
              domain: (
                <NameCell
                  icon={GlobeIcon}
                  description={
                    d.verified_at
                      ? t("realmSso.verifiedAt", {
                          date: date.format(new Date(d.verified_at)),
                        })
                      : t("realmSso.unverified")
                  }
                >
                  {d.domain}
                </NameCell>
              ),
              record: d.verified_at ? (
                "–"
              ) : (
                <div className="flex flex-col gap-1 text-xs">
                  <CopyValue value={d.record_name} />
                  <CopyValue value={d.record_value} />
                </div>
              ),
              actions: (
                <RowActions
                  label={d.domain}
                  actions={[
                    ...(d.verified_at
                      ? []
                      : [
                          {
                            label: t("realmSso.verify"),
                            action: verifyDomain.bind(null, base, d.domain),
                          },
                        ]),
                    {
                      label: t("realmSso.removeDomain"),
                      action: removeDomain.bind(null, base, d.domain),
                      confirm: t("realmSso.removeDomainConfirm"),
                      destructive: true,
                    },
                  ]}
                />
              ),
            },
          }))}
        />
        <div className="p-4">
          <ActionForm
            action={addDomain.bind(null, base)}
            submit={t("realmSso.addDomain")}
            variant="outline"
          >
            <TextField
              name="domain"
              label={t("realmSso.domain")}
              placeholder="contoso.com"
              required
            />
          </ActionForm>
        </div>
      </SectionCard>
      <SectionCard
        title={t("realmSso.setupLinks")}
        description={t("realmSso.setupLinksHint")}
        flush
      >
        <DataTable
          bare
          id="realm-sso-links"
          columns={[
            { id: "created", header: t("realmSso.created") },
            { id: "expires", header: t("realmSso.expires") },
            { id: "actions", header: "", align: "right", className: "w-0" },
          ]}
          empty={t("realmSso.noSetupLinks")}
          emptyIcon={LinkIcon}
          rows={(view.setup_links ?? []).map((l) => ({
            id: l.id,
            cells: {
              created: time.format(new Date(l.created_at)),
              expires: time.format(new Date(l.expires_at)),
              actions: (
                <RowActions
                  label={l.id}
                  actions={[
                    {
                      label: t("realmSso.revoke"),
                      action: revokeSetupLink.bind(null, base, l.id),
                      confirm: t("realmSso.revokeConfirm"),
                      destructive: true,
                    },
                  ]}
                />
              ),
            },
          }))}
        />
        <div className="p-4">
          <ActionForm
            action={createSetupLink.bind(null, base)}
            submit={t("realmSso.createSetupLink")}
            variant="outline"
          >
            <TextField
              name="hours"
              type="number"
              min={1}
              max={168}
              label={t("realmSso.hours")}
              defaultValue="72"
            />
          </ActionForm>
        </div>
      </SectionCard>
      <SectionCard
        title={t("realmSso.scim")}
        description={
          view.scim_url ? t("realmSso.scimHint") : t("realmSso.scimUnavailable")
        }
        flush
      >
        {view.scim_url && (
          <p className="px-4 text-sm">
            {t("realmSso.scimUrl")}: <CopyValue value={view.scim_url} />
          </p>
        )}
        <DataTable
          bare
          id="realm-sso-scim"
          columns={[
            { id: "name", header: t("common.name") },
            { id: "expires", header: t("realmSso.expires") },
            { id: "used", header: t("realmSso.lastUsed") },
            { id: "actions", header: "", align: "right", className: "w-0" },
          ]}
          empty={t("realmSso.noScimTokens")}
          emptyIcon={KeyRoundIcon}
          rows={view.scim_tokens.map((s) => ({
            id: s.id,
            cells: {
              name: <NameCell icon={KeyRoundIcon}>{s.name}</NameCell>,
              expires: date.format(new Date(s.expires_at)),
              used: s.last_used_at
                ? time.format(new Date(s.last_used_at))
                : "–",
              actions: (
                <RowActions
                  label={s.name}
                  actions={[
                    {
                      label: t("realmSso.revoke"),
                      action: revokeScimToken.bind(null, base, s.id),
                      confirm: t("realmSso.revokeConfirm"),
                      destructive: true,
                    },
                  ]}
                />
              ),
            },
          }))}
        />
        <div className="p-4">
          <ActionForm
            action={createScimToken.bind(null, base)}
            submit={t("realmSso.createScimToken")}
            variant="outline"
          >
            <TextField
              name="name"
              label={t("common.name")}
              placeholder="Okta"
              required
              maxLength={64}
            />
            <TextField
              name="days"
              type="number"
              min={1}
              max={365}
              label={t("realmSso.days")}
              defaultValue="365"
            />
          </ActionForm>
        </div>
      </SectionCard>
      <SectionCard title={t("realmSso.audit")} flush>
        <DataTable
          bare
          id="realm-sso-audit"
          columns={[
            { id: "at", header: t("realmSso.when") },
            { id: "action", header: t("realmSso.action") },
            { id: "details", header: t("realmSso.details") },
          ]}
          empty={t("realmSso.noAudit")}
          emptyIcon={ScrollTextIcon}
          rows={shown.map((r) => ({
            id: r.id,
            cells: {
              at: time.format(new Date(r.at)),
              action: <code className="text-xs">{r.action}</code>,
              details: (
                <code className="text-xs break-all text-muted-foreground">
                  {JSON.stringify(r.after ?? r.before ?? {})}
                </code>
              ),
            },
          }))}
        />
        {(before || older) && (
          <div className="flex justify-end gap-2 p-4">
            {before && (
              <Link
                href="?"
                className={buttonVariants({ variant: "outline", size: "sm" })}
              >
                {t("realmSso.newest")}
              </Link>
            )}
            {older && (
              <Link
                href={`?before=${older}`}
                className={buttonVariants({ variant: "outline", size: "sm" })}
              >
                {t("realmSso.older")}
              </Link>
            )}
          </div>
        )}
      </SectionCard>
    </>
  )
}
