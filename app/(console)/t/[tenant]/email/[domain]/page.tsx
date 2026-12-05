import {
  ListChecksIcon,
  MailWarningIcon,
  RefreshCwIcon,
  Trash2Icon,
} from "lucide-react"
import type { Metadata } from "next"
import Link from "next/link"
import { notFound } from "next/navigation"

import { ActionForm } from "@/components/app/action-form"
import { SectionCard } from "@/components/app/section-card"
import { DangerZone } from "@/components/opngw/danger-zone"
import { DetailList } from "@/components/opngw/detail-list"
import { PageHeader } from "@/components/opngw/page-header"
import { StatusBadge } from "@/components/opngw/status-badge"
import { CheckboxField, TextField } from "@/components/page/fields"
import { Alert, AlertDescription, AlertTitle } from "@/components/ui/alert"
import { Button } from "@/components/ui/button"
import { ApiError, load } from "@/lib/control"
import { getLocale, getT } from "@/lib/i18n/server"
import { canWrite, getTenant } from "@/lib/session"
import type { DnsProvider, EmailDomain, RoutingDomain } from "@/lib/types"

import {
  deleteDomain,
  saveRouting,
  saveSendingSettings,
  takeOverDomain,
  verifyDomain,
  verifyRouting,
} from "../actions"
import {
  DmarcNote,
  ExistingRecordsTable,
  loadEmail,
  NotConfigured,
  RecordsTable,
} from "../shared"
import { AutomaticDns } from "./automatic-dns"

export async function generateMetadata({
  params,
}: {
  params: Promise<{ domain: string }>
}): Promise<Metadata> {
  return { title: decodeURIComponent((await params).domain) }
}

async function orNotFound<T>(load: Promise<T>): Promise<T> {
  try {
    return await load
  } catch (error) {
    if (error instanceof ApiError && error.status === 404) notFound()
    throw error
  }
}

/**
 * One email domain: the DNS plan for sending with its verification (ADR-0108), and receiving
 * (ADR-0111) with the MX records of the edges and subaddressing.
 */
export default async function EmailDomainPage({
  params,
  searchParams,
}: {
  params: Promise<{ tenant: string; domain: string }>
  searchParams: Promise<{ provider?: string }>
}) {
  const [{ tenant, domain: raw }, query] = await Promise.all([
    params,
    searchParams,
  ])
  const domain = decodeURIComponent(raw)
  const path = encodeURIComponent(domain)
  const [{ entry }, t, locale, sending, routing, providers] = await Promise.all(
    [
      getTenant(tenant),
      getT(),
      getLocale(),
      orNotFound(
        loadEmail<EmailDomain>(`/tenants/${tenant}/email/domains/${path}`)
      ),
      orNotFound(
        loadEmail<RoutingDomain>(
          `/tenants/${tenant}/email/routing/domains/${path}`
        )
      ),
      load<DnsProvider[]>(`/tenants/${tenant}/dns-providers`).catch(
        () => [] as DnsProvider[]
      ),
    ]
  )
  if (!sending) return <NotConfigured />
  const writable = canWrite(entry)
  const date = new Intl.DateTimeFormat(locale, {
    dateStyle: "medium",
    timeStyle: "short",
  })
  const when = (at: string | null) =>
    at ? date.format(new Date(at)) : t("common.never")
  const sendingRecords = sending.records.filter(
    (r) => !r.purpose.startsWith("routing_")
  )
  return (
    <>
      <PageHeader
        title={domain}
        description={t("email.domainHint")}
        badge={
          <StatusBadge
            tone={sending.status === "verified" ? "success" : "warning"}
          >
            {t(`email.status.${sending.status}`)}
          </StatusBadge>
        }
      >
        <Button
          variant="outline"
          nativeButton={false}
          render={
            <Link href={`/t/${tenant}/email/new?domain=${path}&step=verify`} />
          }
        >
          <ListChecksIcon data-icon="inline-start" />
          {t("email.onboarding.resume")}
        </Button>
        {writable && (
          <ActionForm
            action={verifyDomain.bind(null, tenant, domain)}
            submit={t("email.verify")}
            icon={<RefreshCwIcon />}
            variant="outline"
            success={t("email.checked")}
          />
        )}
      </PageHeader>
      <DetailList
        columns={3}
        items={[
          { label: t("email.zone"), value: sending.zone },
          {
            label: t("email.selector"),
            value: (
              <code className="font-mono text-xs">{sending.selector}</code>
            ),
          },
          {
            label: t("email.returnPath"),
            value: (
              <code className="font-mono text-xs">{sending.return_path}</code>
            ),
          },
          { label: t("email.checkedAt"), value: when(sending.checked_at) },
          {
            label: t("email.dns.mode"),
            value:
              sending.dns_mode === "automatic"
                ? t("email.dns.automatic")
                : t("email.dns.manual"),
          },
        ]}
      />
      <SectionCard
        title={t("email.settings.title")}
        description={t("email.settings.hint")}
        action={
          <StatusBadge tone={sending.enabled ? "success" : "neutral"}>
            {sending.enabled ? t("email.settings.on") : t("email.settings.off")}
          </StatusBadge>
        }
      >
        {writable ? (
          <ActionForm
            action={saveSendingSettings.bind(null, tenant, domain)}
            submit={t("common.save")}
          >
            <CheckboxField
              name="enabled"
              id="sending-enabled"
              label={t("email.settings.enabled")}
              description={t("email.settings.enabledHint")}
              defaultChecked={sending.enabled}
            />
            <CheckboxField
              name="drop_suppressed_recipients"
              label={t("email.settings.dropSuppressed")}
              description={t("email.settings.dropSuppressedHint")}
              defaultChecked={sending.drop_suppressed_recipients}
            />
          </ActionForm>
        ) : (
          <dl className="grid gap-3 text-sm sm:grid-cols-2">
            {(
              [
                ["email.settings.enabled", sending.enabled],
                [
                  "email.settings.dropSuppressed",
                  sending.drop_suppressed_recipients,
                ],
              ] as const
            ).map(([label, on]) => (
              <div key={label} className="grid gap-1">
                <dt className="text-muted-foreground">{t(label)}</dt>
                <dd>{on ? t("common.yes") : t("common.no")}</dd>
              </div>
            ))}
          </dl>
        )}
      </SectionCard>
      <SectionCard
        title={t("email.sendingRecords")}
        description={t("email.sendingRecordsHint")}
        flush
      >
        <RecordsTable id="email-sending-records" records={sendingRecords} />
      </SectionCard>
      {writable && (
        <AutomaticDns
          tenant={tenant}
          domain={sending}
          providers={providers}
          chosen={query.provider}
        />
      )}
      <SectionCard
        title={t("email.existingRecords")}
        description={t("email.existingRecordsHint")}
        flush
      >
        <ExistingRecordsTable
          id="email-existing-records"
          records={sending.existing}
        />
        <div className="border-t px-6 py-4">
          <DmarcNote dmarc={sending.dmarc} />
        </div>
      </SectionCard>
      {routing ? (
        <SectionCard
          title={t("email.receiving")}
          description={t("email.receivingHint")}
          action={
            <StatusBadge
              tone={
                routing.status === "active"
                  ? "success"
                  : routing.status === "pending"
                    ? "warning"
                    : "neutral"
              }
            >
              {t(`email.routingStatus.${routing.status}`)}
            </StatusBadge>
          }
        >
          <div className="flex flex-col gap-6">
            {routing.warning ? (
              <Alert variant="destructive">
                <MailWarningIcon />
                <AlertTitle>{t("email.takeoverActive")}</AlertTitle>
                <AlertDescription>{routing.warning}</AlertDescription>
              </Alert>
            ) : (
              routing.foreign_mx.length > 0 && (
                <Alert>
                  <MailWarningIcon />
                  <AlertTitle>{t("email.foreignMx")}</AlertTitle>
                  <AlertDescription>
                    {t("email.foreignMxHint", {
                      domain,
                      hosts: routing.foreign_mx.join(", "),
                    })}
                  </AlertDescription>
                </Alert>
              )
            )}
            {writable && (
              <ActionForm
                action={saveRouting.bind(null, tenant, domain)}
                submit={t("common.save")}
              >
                <CheckboxField
                  name="enabled"
                  label={t("email.routingEnabled")}
                  description={
                    sending.status === "verified"
                      ? t("email.routingEnabledHint")
                      : t("email.routingNeedsVerification")
                  }
                  defaultChecked={routing.enabled}
                  disabled={sending.status !== "verified" && !routing.enabled}
                />
                <TextField
                  name="subdomain"
                  label={t("email.routingSubdomain")}
                  description={t("email.routingSubdomainHint", { domain })}
                  maxLength={63}
                  placeholder="mail"
                  autoComplete="off"
                  defaultValue={
                    routing.enabled
                      ? routing.subdomain
                      : routing.foreign_mx.length > 0
                        ? (routing.suggested_subdomain ?? "")
                        : ""
                  }
                />
                <CheckboxField
                  name="subaddressing"
                  label={t("email.subaddressing")}
                  description={t("email.subaddressingHint")}
                  defaultChecked={routing.subaddressing}
                />
              </ActionForm>
            )}
            {writable &&
              sending.status === "verified" &&
              routing.foreign_mx.length > 0 &&
              !(routing.takeover_apex && routing.subdomain === "") && (
                <div className="flex flex-wrap items-center justify-between gap-3 rounded-lg border border-dashed p-4">
                  <p className="max-w-xl text-sm text-muted-foreground">
                    {t("email.takeoverHint", { domain })}
                  </p>
                  <ActionForm
                    action={takeOverDomain.bind(null, tenant, domain)}
                    submit={t("email.takeover")}
                    confirm={t("email.takeoverConfirm", {
                      domain,
                      hosts: routing.foreign_mx.join(", "),
                    })}
                    variant="destructive"
                    size="sm"
                  />
                </div>
              )}
            <div className="flex flex-wrap items-center justify-between gap-3">
              <p className="text-sm text-muted-foreground">
                {t("email.mxHint", {
                  address: routing.address_domain,
                  rules: routing.rules,
                  checked: when(routing.checked_at),
                })}
              </p>
              {writable && routing.enabled && (
                <ActionForm
                  action={verifyRouting.bind(null, tenant, domain)}
                  submit={t("email.checkMx")}
                  icon={<RefreshCwIcon />}
                  variant="outline"
                  size="sm"
                  success={t("email.checked")}
                />
              )}
            </div>
          </div>
          <div className="-mx-6 mt-4 border-t">
            <RecordsTable
              id="email-routing-records"
              records={routing.records}
            />
          </div>
        </SectionCard>
      ) : (
        <NotConfigured routing />
      )}
      {writable && (
        <DangerZone
          title={t("email.dangerZone")}
          rows={[
            {
              title: t("email.deleteDomain"),
              description: sending.records.some((r) => r.managed_id)
                ? t("email.dns.deleteTracked")
                : t("email.deleteDomainHint"),
              action: (
                <ActionForm
                  action={deleteDomain.bind(null, tenant, domain)}
                  submit={t("email.deleteDomain")}
                  confirm={t("email.deleteDomainConfirm", { domain })}
                  icon={<Trash2Icon />}
                  variant="destructive"
                />
              ),
            },
          ]}
        />
      )}
    </>
  )
}
