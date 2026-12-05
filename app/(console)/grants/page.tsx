import {
  CheckCircle2Icon,
  KeyRoundIcon,
  ShieldAlertIcon,
  XCircleIcon,
} from "lucide-react"
import Link from "next/link"

import { ActionForm } from "@/components/app/action-form"
import { DataTable } from "@/components/opngw/data-table"
import { DetailList } from "@/components/opngw/detail-list"
import { EmptyState } from "@/components/opngw/empty-state"
import { PageHeader } from "@/components/opngw/page-header"
import { Pager } from "@/components/opngw/pager"
import { SectionCard } from "@/components/opngw/section-card"
import { TextField } from "@/components/page/fields"
import { Alert, AlertDescription, AlertTitle } from "@/components/ui/alert"
import { Badge } from "@/components/ui/badge"
import { Button } from "@/components/ui/button"
import { Card, CardContent, CardFooter } from "@/components/ui/card"
import { ApiError, load } from "@/lib/control"
import { MESSAGES, type MessageKey, type Translate } from "@/lib/i18n"
import { getLocale, getT } from "@/lib/i18n/server"
import { PAGE_SIZE, pageOf } from "@/lib/paging"
import { getMe } from "@/lib/session"

import { decide } from "./actions"

/** A pending request for more management access (opngw ADR-0138). */
interface GrantRequest {
  scopes: string[]
  directory: string
  realm_id: string
  realm_name: string | null
  code: string
  approval_url: string
  requested_by: string | null
  requested_at: string
  waiting_deployment: boolean
}

/** The management access of one `kind: management_access` resource in one environment. */
interface Grant {
  id: string
  tenant_id: string
  application_id: string
  application: string | null
  environment: string
  resource: string
  status: "pending" | "approved" | "denied"
  scopes: string[]
  directory: string | null
  realm_name: string | null
  request: GrantRequest | null
  resumed_deployment: string | null
  resume_error: string | null
}

/** A scope with its readable name where the console knows it (the API token scopes). */
function scopeLabel(t: Translate, scope: string): string {
  const key = `tokens.scope.${scope}`
  return key in MESSAGES.en ? t(key as MessageKey) : scope
}

/** A grant answer, or the status of the error the page has a message for (404, 403). */
async function loadGrant(path: string): Promise<Grant | 403 | 404> {
  return load<Grant>(path).catch((error: unknown) => {
    if (
      error instanceof ApiError &&
      (error.status === 404 || error.status === 403)
    )
      return error.status
    throw error
  })
}

/**
 * Where the control plane sends people when a deployment asks for management access of an
 * application (opngw ADR-0138, `/grants?code=ABCD-EFGH`): shows which application asks for which
 * scopes in which user directory and lets the signed-in person allow or deny it. Without a code
 * it asks for one and lists the requests waiting in a tenant.
 */
export default async function GrantsPage({
  searchParams,
}: {
  searchParams: Promise<{
    code?: string
    done?: string
    grant?: string
    tenant?: string
    page?: string
  }>
}) {
  const [query, t, locale] = await Promise.all([
    searchParams,
    getT(),
    getLocale(),
  ])
  const date = new Intl.DateTimeFormat(locale, {
    dateStyle: "medium",
    timeStyle: "short",
  })
  const header = (
    <PageHeader title={t("grants.title")} description={t("grants.hint")} />
  )

  if ((query.done === "approved" || query.done === "denied") && query.tenant) {
    if (query.done === "denied") {
      return (
        <>
          {header}
          <EmptyState icon={XCircleIcon} title={t("grants.denied")} />
        </>
      )
    }
    const grant = query.grant
      ? await loadGrant(
          `/tenants/${encodeURIComponent(query.tenant)}/grants/${encodeURIComponent(query.grant)}`
        )
      : null
    const decided = typeof grant === "object" ? grant : null
    return (
      <>
        {header}
        <div className="flex max-w-lg flex-col gap-4">
          <EmptyState
            icon={CheckCircle2Icon}
            title={t("grants.approved")}
            description={
              decided?.resumed_deployment
                ? t("grants.resumed", { id: decided.resumed_deployment })
                : decided?.resume_error
                  ? undefined
                  : t("grants.approvedNext")
            }
          >
            {decided?.resumed_deployment && (
              <Button
                variant="outline"
                nativeButton={false}
                render={
                  <Link
                    href={`/t/${decided.tenant_id}/applications/${decided.application_id}?tab=deployments`}
                  />
                }
              >
                {t("grants.openDeployments")}
              </Button>
            )}
          </EmptyState>
          {decided?.resume_error && (
            <Alert variant="destructive">
              <ShieldAlertIcon />
              <AlertTitle>{t("grants.resumeFailed")}</AlertTitle>
              <AlertDescription>{decided.resume_error}</AlertDescription>
            </Alert>
          )}
        </div>
      </>
    )
  }

  if (!query.code) {
    return (
      <>
        {header}
        <div className="flex flex-col gap-6">
          <form className="max-w-sm">
            <Card>
              <CardContent>
                <TextField
                  name="code"
                  label={t("grants.enter")}
                  required
                  autoComplete="off"
                  autoCapitalize="characters"
                  placeholder="ABCD-EFGH"
                  className="font-mono uppercase"
                />
              </CardContent>
              <CardFooter className="justify-end bg-muted/30">
                <Button type="submit">{t("grants.lookup")}</Button>
              </CardFooter>
            </Card>
          </form>
          <PendingGrants tenant={query.tenant} page={query.page} t={t} />
        </div>
      </>
    )
  }

  const grant = await loadGrant(
    `/grant-codes/${encodeURIComponent(query.code)}`
  )
  if (grant === 403) {
    return (
      <>
        {header}
        <EmptyState icon={ShieldAlertIcon} title={t("grants.noAccess")} />
      </>
    )
  }
  const request = grant === 404 ? null : grant.request
  if (grant === 404 || grant.status !== "pending" || !request) {
    return (
      <>
        {header}
        <EmptyState icon={KeyRoundIcon} title={t("grants.unknown")} />
      </>
    )
  }
  const me = await getMe()
  const application = grant.application ?? grant.application_id
  const realm = request.realm_name ?? request.directory
  const scopes = request.scopes.join(", ")
  return (
    <>
      {header}
      <div className="flex max-w-lg flex-col gap-4">
        <p className="rounded-xl border bg-card py-6 text-center font-mono text-3xl font-semibold tracking-widest">
          <span className="sr-only">{t("grants.code")}: </span>
          {request.code}
        </p>
        <p className="text-sm">
          {t("grants.request", {
            application,
            environment: grant.environment,
            scopes,
            realm,
          })}
        </p>
        <DetailList
          title={t("grants.code")}
          rows
          items={[
            { label: t("grants.application"), value: application },
            { label: t("grants.environment"), value: grant.environment },
            {
              label: t("grants.resource"),
              value: (
                <code className="font-mono text-xs">{grant.resource}</code>
              ),
            },
            {
              label: t("grants.scopes"),
              value: (
                <ul className="flex flex-col gap-1">
                  {request.scopes.map((s) => (
                    <li key={s}>
                      <Badge variant="secondary" className="font-mono">
                        {s}
                      </Badge>{" "}
                      {scopeLabel(t, s)}
                    </li>
                  ))}
                </ul>
              ),
            },
            { label: t("grants.directory"), value: realm },
            ...(grant.scopes.length > 0
              ? [{ label: t("grants.current"), value: grant.scopes.join(", ") }]
              : []),
            {
              label: t("grants.requestedBy"),
              value: !request.requested_by ? (
                t("grants.requestedBySystem")
              ) : request.requested_by === me.user.id ? (
                t("grants.requestedByYou")
              ) : (
                <code className="font-mono text-xs">
                  {request.requested_by}
                </code>
              ),
            },
            {
              label: t("grants.requested"),
              value: date.format(new Date(request.requested_at)),
            },
            {
              label: t("grants.waiting"),
              value: request.waiting_deployment
                ? t("grants.waitingYes")
                : t("grants.waitingNo"),
            },
          ]}
        />
        <div className="flex gap-2">
          <ActionForm
            action={decide.bind(
              null,
              grant.tenant_id,
              grant.id,
              scopes,
              "approve"
            )}
            submit={t("grants.allow")}
            success={false}
          />
          <ActionForm
            action={decide.bind(
              null,
              grant.tenant_id,
              grant.id,
              scopes,
              "deny"
            )}
            submit={t("grants.deny")}
            success={false}
            variant="outline"
          />
        </div>
      </div>
    </>
  )
}

/**
 * The requests waiting in a tenant (`?tenant=`, else the first one), each opening its code.
 * Hidden when the person may not list the tenant's grants.
 */
async function PendingGrants({
  tenant: wanted,
  page: pageParam,
  t,
}: {
  tenant: string | undefined
  page: string | undefined
  t: Translate
}) {
  const me = await getMe()
  const tenants = me.organizations.flatMap((o) => o.tenants)
  const entry = tenants.find((e) => e.tenant.id === wanted) ?? tenants[0]
  if (!entry) return null
  const page = pageOf(pageParam)
  const search = new URLSearchParams({
    status: "pending",
    offset: String((page - 1) * PAGE_SIZE),
    limit: String(PAGE_SIZE),
  })
  const list = await load<{ grants: Grant[]; total: number }>(
    `/tenants/${entry.tenant.id}/grants?${search}`
  ).catch((error: unknown) => {
    if (error instanceof ApiError && error.status === 403) return null
    throw error
  })
  if (!list) return null
  return (
    <SectionCard
      title={t("grants.pending", { tenant: entry.tenant.name })}
      flush
    >
      <DataTable
        bare
        id="grants"
        columnsMenu={false}
        columns={[
          { id: "application", header: t("grants.application") },
          { id: "environment", header: t("grants.environment") },
          { id: "scopes", header: t("grants.scopes") },
          { id: "code", header: t("grants.code"), align: "right" },
        ]}
        empty={t("grants.pendingEmpty")}
        emptyIcon={KeyRoundIcon}
        footer={
          <Pager
            page={page}
            total={list.total}
            params={{ tenant: entry.tenant.id }}
          />
        }
        rows={list.grants.flatMap((g) =>
          g.request
            ? [
                {
                  id: g.id,
                  cells: {
                    application: g.application ?? g.application_id,
                    environment: g.environment,
                    scopes: g.request.scopes.join(", "),
                    code: (
                      <Link
                        href={`/grants?${new URLSearchParams({ code: g.request.code })}`}
                        className="font-mono underline-offset-4 hover:underline"
                      >
                        {g.request.code}
                      </Link>
                    ),
                  },
                },
              ]
            : []
        )}
      />
    </SectionCard>
  )
}
