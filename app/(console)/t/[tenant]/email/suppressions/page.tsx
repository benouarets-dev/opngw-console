import { LockIcon, MailXIcon, UploadIcon } from "lucide-react"
import type { Metadata } from "next"
import Link from "next/link"

import { ActionForm } from "@/components/app/action-form"
import { ScrollLink } from "@/components/app/link"
import { NameCell } from "@/components/app/name-cell"
import { CursorPager } from "@/components/app/pager"
import { ResourceList } from "@/components/app/resource-list"
import { RowActions } from "@/components/app/row-actions"
import { FilterMenu } from "@/components/opngw/filter-menu"
import { PageHeader } from "@/components/opngw/page-header"
import { SearchField } from "@/components/opngw/search-field"
import { StatusBadge, type Tone } from "@/components/opngw/status-badge"
import { TextAreaField, TextField } from "@/components/page/fields"
import { Button } from "@/components/ui/button"
import { getLocale, getT } from "@/lib/i18n/server"
import { listUrl, oneOf } from "@/lib/list"
import { PAGE_SIZE } from "@/lib/paging"
import { canWrite, getTenant } from "@/lib/session"
import type {
  CloudflareEnvelope,
  EmailDomain,
  EmailSuppression,
  SuppressionReason,
} from "@/lib/types"

import {
  addSuppression,
  deleteSuppression,
  updateSuppression,
} from "../actions"
import { loadEmail, NotConfigured, SUPPRESSION_REASONS } from "../shared"
import { ExpiryFields, ScopeFields } from "./fields"

export async function generateMetadata(): Promise<Metadata> {
  const t = await getT()
  return { title: t("email.suppressionsTitle") }
}

const TONE: Record<SuppressionReason, Tone> = {
  manual: "neutral",
  complaint: "danger",
  hard_bounce: "danger",
  soft_bounce: "warning",
  policy: "info",
}

const SCOPE_TYPES = ["account", "sending_domain"] as const

type Query = {
  search?: string
  email?: string
  reason?: string
  scope_type?: string
  scope_value?: string
  per_page?: string
  cursor?: string
  trail?: string
}

/** Entries per page from `per_page` (the API takes at most 1,000). */
function perPage(value: string | undefined): number | undefined {
  const n = Number(value)
  return Number.isSafeInteger(n) && n >= 1 && n <= 1000 ? n : undefined
}

/**
 * The tenant's suppressions (ADR-0117 §6): per address and scope (the whole tenant or one
 * sending domain), from bounces and complaints on their own or added by hand, with an optional
 * expiry. Newest first, paged by the API's cursor (`cursor`, `trail`, `per_page` in the URL).
 */
export default async function EmailSuppressionsPage({
  params,
  searchParams,
}: {
  params: Promise<{ tenant: string }>
  searchParams: Promise<Query>
}) {
  const [{ tenant }, query] = await Promise.all([params, searchParams])
  const scopeType = oneOf(SCOPE_TYPES, query.scope_type)
  const size = perPage(query.per_page)
  // The list's state without paging; changing it starts on the first page.
  const state = {
    search: query.search?.trim() || undefined,
    email: query.email?.trim() || undefined,
    reason: oneOf(SUPPRESSION_REASONS, query.reason),
    scope_type: scopeType,
    scope_value:
      scopeType === "sending_domain"
        ? query.scope_value?.trim() || undefined
        : undefined,
    per_page: size ? String(size) : undefined,
  }
  const cursor = query.cursor || undefined
  const trail = (query.trail ?? "").split(",").filter(Boolean)
  const api = new URLSearchParams({ per_page: String(size ?? PAGE_SIZE) })
  for (const key of [
    "search",
    "email",
    "reason",
    "scope_type",
    "scope_value",
  ] as const) {
    const value = state[key]
    if (value) api.set(key, value)
  }
  if (cursor) api.set("cursor", cursor)
  const [{ entry }, t, locale, list, domains] = await Promise.all([
    getTenant(tenant),
    getT(),
    getLocale(),
    loadEmail<CloudflareEnvelope<EmailSuppression[]>>(
      `/tenants/${tenant}/email/sending/suppressions?${api}`
    ),
    loadEmail<{ domains: EmailDomain[] }>(
      `/tenants/${tenant}/email/domains?limit=100`
    ).catch(() => null),
  ])
  const writable = canWrite(entry)
  const domainNames = (domains?.domains ?? []).map((d) => d.domain)
  const date = new Intl.DateTimeFormat(locale, {
    dateStyle: "medium",
    timeStyle: "short",
  })
  const base = `/t/${tenant}/email/suppressions`
  const header = (
    <PageHeader
      title={t("email.suppressionsTitle")}
      description={t("email.suppressionsHint")}
    >
      {writable && list && (
        <Button
          variant="outline"
          nativeButton={false}
          render={<Link href={`${base}/import`} />}
        >
          <UploadIcon data-icon="inline-start" />
          {t("email.import.title")}
        </Button>
      )}
    </PageHeader>
  )
  if (!list) {
    return (
      <>
        {header}
        <NotConfigured />
      </>
    )
  }
  const url = listUrl(state)
  const pageHref = (next: string | undefined, nextTrail: string[]) =>
    url({
      cursor: next,
      trail: nextTrail.length > 0 ? nextTrail.join(",") : undefined,
    })
  const scopeLabel = (s: EmailSuppression["scope"]) =>
    s.type === "account" ? (
      <StatusBadge tone="neutral">
        {t("email.suppression.scope.account")}
      </StatusBadge>
    ) : (
      <div className="flex flex-col gap-1">
        <span className="text-xs text-muted-foreground">
          {t("email.suppression.scope.sending_domain")}
        </span>
        <code className="font-mono text-xs break-all">{s.value}</code>
      </div>
    )
  const rows = list.result
  return (
    <>
      {header}
      {writable && (
        <ActionForm
          action={addSuppression.bind(null, tenant)}
          submit={t("email.addSuppression")}
          title={t("email.addSuppression")}
          description={t("email.addSuppressionHint")}
          success={t("email.suppressionAdded")}
        >
          <TextField
            name="email"
            label={t("email.address")}
            type="email"
            required
            maxLength={254}
            placeholder="someone@example.net"
          />
          <ScopeFields t={t} domains={domainNames} />
          <ExpiryFields t={t} />
          <TextField
            name="note"
            label={t("email.suppression.note")}
            maxLength={1000}
            placeholder={t("email.suppression.notePlaceholder")}
          />
        </ActionForm>
      )}
      <ResourceList
        id="email-suppressions"
        toolbar={
          <>
            <SearchField
              name="search"
              value={state.search}
              keep={{ ...state, search: undefined }}
              placeholder={t("email.suppression.search")}
            />
            <FilterMenu
              label={t("filter.title")}
              linkAs={ScrollLink}
              active={!!(state.reason || state.scope_type)}
              groups={[
                {
                  label: t("email.reason"),
                  items: [
                    {
                      label: t("filter.all"),
                      href: url({ reason: undefined }),
                      checked: !state.reason,
                    },
                    ...SUPPRESSION_REASONS.map((r) => ({
                      label: t(`email.reason.${r}`),
                      href: url({ reason: r }),
                      checked: state.reason === r,
                    })),
                  ],
                },
                {
                  label: t("email.suppression.scope"),
                  items: [
                    {
                      label: t("filter.all"),
                      href: url({
                        scope_type: undefined,
                        scope_value: undefined,
                      }),
                      checked: !state.scope_type,
                    },
                    {
                      label: t("email.suppression.scope.account"),
                      href: url({
                        scope_type: "account",
                        scope_value: undefined,
                      }),
                      checked: state.scope_type === "account",
                    },
                    {
                      label: t("email.suppression.anyDomain"),
                      href: url({
                        scope_type: "sending_domain",
                        scope_value: undefined,
                      }),
                      checked:
                        state.scope_type === "sending_domain" &&
                        !state.scope_value,
                    },
                    ...domainNames.map((d) => ({
                      label: d,
                      href: url({
                        scope_type: "sending_domain",
                        scope_value: d,
                      }),
                      checked: state.scope_value === d,
                    })),
                  ],
                },
              ]}
            />
          </>
        }
        filtered={
          !!(state.search || state.email || state.reason || state.scope_type)
        }
        columns={[
          { id: "email", header: t("email.address") },
          { id: "reason", header: t("email.reason") },
          { id: "scope", header: t("email.suppression.scope") },
          { id: "note", header: t("email.suppression.note") },
          { id: "created", header: t("common.created") },
          { id: "expires", header: t("email.suppression.expires") },
          { id: "actions", header: "", align: "right", className: "w-0" },
        ]}
        empty={t("email.emptySuppressions")}
        emptyDescription={t("email.emptySuppressionsHint")}
        emptyIcon={MailXIcon}
        rows={rows.map((s) => ({
          id: s.id,
          cells: {
            email: (
              <NameCell icon={MailXIcon}>
                <code className="font-mono">{s.email}</code>
              </NameCell>
            ),
            reason: (
              <div className="flex flex-col gap-1">
                <StatusBadge tone={TONE[s.reason] ?? "neutral"}>
                  {t(`email.reason.${s.reason}`)}
                </StatusBadge>
                {s.message_id && (
                  <Link
                    href={`/t/${tenant}/email/messages/${s.message_id}`}
                    className="font-mono text-xs text-muted-foreground underline-offset-4 hover:underline"
                  >
                    {t("email.messageTitle")} {s.message_id.slice(0, 8)}
                  </Link>
                )}
              </div>
            ),
            scope: scopeLabel(s.scope),
            note:
              s.note || s.detail ? (
                <div className="flex max-w-sm flex-col gap-1">
                  {s.note && <span className="text-sm">{s.note}</span>}
                  {s.detail && (
                    <span className="text-xs text-muted-foreground">
                      {s.detail}
                    </span>
                  )}
                </div>
              ) : (
                "–"
              ),
            created: date.format(new Date(s.created_at)),
            expires: s.expires_at
              ? date.format(new Date(s.expires_at))
              : t("email.suppression.never"),
            actions: s.read_only ? (
              <span
                className="inline-flex items-center gap-1 text-xs text-muted-foreground"
                title={t("email.suppression.readOnlyHint")}
              >
                <LockIcon className="size-3" />
                {t("email.suppression.readOnly")}
              </span>
            ) : writable ? (
              <RowActions
                label={s.email}
                actions={[
                  {
                    kind: "form",
                    label: t("email.suppression.edit"),
                    title: `${t("email.suppression.edit")}: ${s.email}`,
                    description: t("email.suppression.editHint"),
                    action: updateSuppression.bind(null, tenant, s.id),
                    submit: t("common.save"),
                    fields: (
                      <>
                        <ExpiryFields t={t} id={`edit-expires-${s.id}`} keep />
                        <TextAreaField
                          name="note"
                          id={`edit-note-${s.id}`}
                          label={t("email.suppression.note")}
                          description={t("email.suppression.noteClears")}
                          maxLength={1000}
                          rows={3}
                          defaultValue={s.note ?? ""}
                        />
                      </>
                    ),
                  },
                  {
                    label: t("email.removeSuppression"),
                    action: deleteSuppression.bind(null, tenant, s.id),
                    confirm: t("email.removeSuppressionConfirm", {
                      address: s.email,
                    }),
                    destructive: true,
                    success: t("email.suppressionRemoved"),
                  },
                ]}
              />
            ) : null,
          },
        }))}
        footer={
          <CursorPager
            href={pageHref}
            cursor={cursor}
            trail={trail}
            next={list.result_info?.next_cursor ?? null}
            range={t("email.suppression.page", {
              page: trail.length + (cursor ? 2 : 1),
            })}
          />
        }
      />
    </>
  )
}
