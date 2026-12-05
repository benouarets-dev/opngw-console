import { MailXIcon, Trash2Icon } from "lucide-react"
import type { Metadata } from "next"
import Link from "next/link"

import { ActionForm } from "@/components/app/action-form"
import { NameCell } from "@/components/app/name-cell"
import { Pager } from "@/components/app/pager"
import { ResourceList } from "@/components/app/resource-list"
import { PageHeader } from "@/components/opngw/page-header"
import { StatusBadge, type Tone } from "@/components/opngw/status-badge"
import { TextField } from "@/components/page/fields"
import { getLocale, getT } from "@/lib/i18n/server"
import { oneOf } from "@/lib/list"
import { PAGE_SIZE, pageOf } from "@/lib/paging"
import { canWrite, getTenant } from "@/lib/session"
import type { EmailSuppression, SuppressionReason } from "@/lib/types"

import { addSuppression, removeSuppression } from "../actions"
import {
  FilterToolbar,
  loadEmail,
  NotConfigured,
  pageQuery,
  SUPPRESSION_REASONS,
} from "../shared"

export async function generateMetadata(): Promise<Metadata> {
  const t = await getT()
  return { title: t("email.suppressionsTitle") }
}

const TONE: Record<SuppressionReason, Tone> = {
  hard_bounce: "danger",
  complaint: "danger",
  unsubscribe: "info",
  manual: "neutral",
}

/**
 * The tenant's suppression list (ADR-0108 §11): hard bounces, complaints and one-click
 * unsubscribes add addresses on their own; a send to one of them fails fast.
 */
export default async function EmailSuppressionsPage({
  params,
  searchParams,
}: {
  params: Promise<{ tenant: string }>
  searchParams: Promise<{ page?: string; q?: string; reason?: string }>
}) {
  const [{ tenant }, query] = await Promise.all([params, searchParams])
  const page = pageOf(query.page)
  const state = {
    q: query.q?.trim() || undefined,
    reason: oneOf(SUPPRESSION_REASONS, query.reason),
  }
  const [{ entry }, t, locale, list] = await Promise.all([
    getTenant(tenant),
    getT(),
    getLocale(),
    loadEmail<{ suppressions: EmailSuppression[]; total: number }>(
      `/tenants/${tenant}/email/suppressions?${pageQuery(page, PAGE_SIZE, state)}`
    ),
  ])
  const writable = canWrite(entry)
  const date = new Intl.DateTimeFormat(locale, {
    dateStyle: "medium",
    timeStyle: "short",
  })
  const header = (
    <PageHeader
      title={t("email.suppressionsTitle")}
      description={t("email.suppressionsHint")}
    />
  )
  if (!list) {
    return (
      <>
        {header}
        <NotConfigured />
      </>
    )
  }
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
            name="address"
            label={t("email.address")}
            type="email"
            required
            maxLength={254}
            placeholder="someone@example.net"
          />
          <TextField
            name="detail"
            label={t("email.suppressionDetail")}
            maxLength={200}
            placeholder={t("email.suppressionDetailPlaceholder")}
          />
        </ActionForm>
      )}
      <ResourceList
        id="email-suppressions"
        toolbar={
          <FilterToolbar
            state={state}
            search="q"
            placeholder={t("email.searchAddress")}
            filters={[
              {
                param: "reason",
                label: t("email.reason"),
                options: SUPPRESSION_REASONS.map((r) => ({
                  value: r,
                  label: t(`email.reason.${r}`),
                })),
              },
            ]}
          />
        }
        filtered={!!(state.q || state.reason)}
        columns={[
          { id: "address", header: t("email.address") },
          { id: "reason", header: t("email.reason") },
          { id: "message", header: t("email.messageTitle") },
          { id: "created", header: t("common.created") },
          { id: "actions", header: "", align: "right", className: "w-0" },
        ]}
        empty={t("email.emptySuppressions")}
        emptyDescription={t("email.emptySuppressionsHint")}
        emptyIcon={MailXIcon}
        rows={list.suppressions.map((s) => ({
          id: s.address,
          cells: {
            address: (
              <NameCell icon={MailXIcon}>
                <code className="font-mono">{s.address}</code>
              </NameCell>
            ),
            reason: (
              <div className="flex flex-col gap-1">
                <StatusBadge tone={TONE[s.reason]}>
                  {t(`email.reason.${s.reason}`)}
                </StatusBadge>
                {s.detail && (
                  <span className="max-w-sm text-xs text-muted-foreground">
                    {s.detail}
                  </span>
                )}
              </div>
            ),
            message: s.message_id ? (
              <Link
                href={`/t/${tenant}/email/messages/${s.message_id}`}
                className="font-mono text-xs underline-offset-4 hover:underline"
              >
                {s.message_id.slice(0, 8)}
              </Link>
            ) : (
              "–"
            ),
            created: date.format(new Date(s.created_at)),
            actions: writable ? (
              <ActionForm
                action={removeSuppression.bind(null, tenant, s.address)}
                submit={t("email.removeSuppression")}
                confirm={t("email.removeSuppressionConfirm", {
                  address: s.address,
                })}
                icon={<Trash2Icon />}
                variant="destructive"
                success={t("email.suppressionRemoved")}
              />
            ) : null,
          },
        }))}
        footer={<Pager page={page} total={list.total} params={state} />}
      />
    </>
  )
}
