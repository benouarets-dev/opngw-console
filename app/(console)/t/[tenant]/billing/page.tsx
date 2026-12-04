import { AlertTriangleIcon, ExternalLinkIcon, InfoIcon } from "lucide-react"
import type { Metadata } from "next"

import { ActionForm } from "@/components/app/action-form"
import { DataTable } from "@/components/app/data-table"
import { Pager } from "@/components/app/pager"
import { SectionCard } from "@/components/app/section-card"
import { MetricCell } from "@/components/opngw/metric-cell"
import { MetricStrip } from "@/components/opngw/metric-strip"
import { PageHeader } from "@/components/opngw/page-header"
import { StatusBadge, type Tone } from "@/components/opngw/status-badge"
import { TimeSeriesCard } from "@/components/opngw/time-series-card"
import { Alert, AlertDescription, AlertTitle } from "@/components/ui/alert"
import { Button } from "@/components/ui/button"
import { Progress } from "@/components/ui/progress"
import { formatBytes } from "@/lib/bytes"
import { load } from "@/lib/control"
import { getLocale, getT } from "@/lib/i18n/server"
import { PAGE_SIZE, pageOf } from "@/lib/paging"
import { getMe, getTenant } from "@/lib/session"
import type {
  BillingQuota,
  DunningState,
  Invoice,
  InvoicePage,
  TenantBilling,
} from "@/lib/types"

import { addPaymentMethod, managePaymentMethod } from "./actions"

export async function generateMetadata(): Promise<Metadata> {
  const t = await getT()
  return { title: t("billing.title") }
}

const STATE_TONE: Record<DunningState, Tone> = {
  active: "success",
  grace: "warning",
  read_only: "danger",
  suspended: "danger",
}

const INVOICE_TONE: Record<Invoice["status"], Tone> = {
  open: "info",
  paid: "success",
  failed: "danger",
  void: "neutral",
}

/**
 * Usage of the tenant and its organization in the current billing period (ADR-0110); with billing
 * switched on for the installation also the plan with its quotas, the payment state, the invoices
 * and the payment method on the provider's hosted pages (no card data passes through opngw).
 */
export default async function BillingPage({
  params,
  searchParams,
}: {
  params: Promise<{ tenant: string }>
  searchParams: Promise<{ page?: string }>
}) {
  const [{ tenant }, query] = await Promise.all([params, searchParams])
  const [{ organization }, me, t, locale] = await Promise.all([
    getTenant(tenant),
    getMe(),
    getT(),
    getLocale(),
  ])
  const orgRole = me.organizations.find(
    (o) => o.organization.id === organization.id
  )?.role
  const orgAdmin = orgRole === "owner" || orgRole === "admin"
  const page = pageOf(query.page)
  const billing = await load<TenantBilling>(`/tenants/${tenant}/billing`)
  const invoices =
    billing.enabled && orgRole
      ? await load<InvoicePage>(
          `/organizations/${organization.id}/billing/invoices?offset=${(page - 1) * PAGE_SIZE}&limit=${PAGE_SIZE}`
        ).catch(() => ({ invoices: [], total: 0 }) as InvoicePage)
      : { invoices: [], total: 0 }

  const number = new Intl.NumberFormat(locale)
  const compact = new Intl.NumberFormat(locale, { notation: "compact" })
  const date = new Intl.DateTimeFormat(locale, { dateStyle: "medium" })
  const day = new Intl.DateTimeFormat(locale, {
    month: "short",
    day: "numeric",
    timeZone: "UTC",
  })
  const money = (cents: number, currency: string) =>
    new Intl.NumberFormat(locale, { style: "currency", currency }).format(
      cents / 100
    )
  const bytes = (n: number) => formatBytes(locale, n)
  const periodEnd = new Date(new Date(billing.period.end).getTime() - 1)
  const periodLabel = `${date.format(new Date(billing.period.start))} – ${date.format(periodEnd)}`
  const points = (pick: (d: TenantBilling["daily"][number]) => number) =>
    billing.daily.map((d) => ({
      label: day.format(new Date(d.day)),
      value: pick(d),
    }))
  const chart = billing.daily.map((d) => ({
    at: day.format(new Date(d.day)),
    requests: d.requests,
  }))

  const quotaValue = (q: BillingQuota, value: number) =>
    q.unit === "bytes" ? bytes(value) : number.format(value)

  return (
    <>
      <PageHeader
        title={t("billing.title")}
        description={
          billing.enabled ? t("billing.hint") : t("billing.hintUsageOnly")
        }
      />

      {billing.state && billing.state !== "active" && (
        <Alert variant={billing.state === "grace" ? "default" : "destructive"}>
          <AlertTriangleIcon />
          <AlertTitle>{t(`billing.state.${billing.state}`)}</AlertTitle>
          <AlertDescription>
            {t(`billing.stateHint.${billing.state}`)}
          </AlertDescription>
        </Alert>
      )}

      <MetricStrip title={t("billing.usage")} period={periodLabel}>
        <MetricCell
          label={t("billing.requests")}
          value={compact.format(billing.tenant.requests)}
          hint={t("billing.organizationTotal", {
            value: compact.format(billing.organization.requests),
          })}
          points={points((d) => d.requests)}
          noDataLabel={t("billing.noData")}
        />
        <MetricCell
          label={t("billing.bandwidth")}
          value={bytes(billing.tenant.bytes_out)}
          hint={t("billing.organizationTotal", {
            value: bytes(billing.organization.bytes_out),
          })}
          points={points((d) => d.bytes_out)}
          noDataLabel={t("billing.noData")}
        />
        <MetricCell
          label={t("billing.bytesIn")}
          value={bytes(billing.tenant.bytes_in)}
          hint={t("billing.organizationTotal", {
            value: bytes(billing.organization.bytes_in),
          })}
          points={points((d) => d.bytes_in)}
          noDataLabel={t("billing.noData")}
        />
      </MetricStrip>

      <TimeSeriesCard
        title={t("billing.requestsPerDay")}
        description={t("billing.requestsPerDayHint")}
        data={chart}
        series={[{ key: "requests", label: t("billing.requests") }]}
        emptyLabel={t("billing.noData")}
      />

      {!billing.enabled ? (
        <Alert>
          <InfoIcon />
          <AlertDescription>{t("billing.usageOnly")}</AlertDescription>
        </Alert>
      ) : (
        <>
          <SectionCard
            title={t("billing.plan")}
            description={
              billing.plan
                ? t("billing.planHint", {
                    name: billing.plan.name,
                    price: money(
                      billing.plan.price_cents,
                      billing.plan.currency
                    ),
                  })
                : t("billing.noPlan")
            }
            action={
              billing.state && (
                <StatusBadge tone={STATE_TONE[billing.state]}>
                  {t(`billing.state.${billing.state}`)}
                </StatusBadge>
              )
            }
          >
            {billing.plan && (
              <div className="grid gap-5 sm:grid-cols-2">
                {billing.quotas.map((q) => {
                  const percent =
                    q.included && q.included > 0
                      ? Math.min(100, Math.round((q.used / q.included) * 100))
                      : 0
                  return (
                    <div key={q.kind} className="flex flex-col gap-2">
                      <div className="flex items-baseline justify-between gap-2 text-sm">
                        <span className="font-medium">
                          {t(`billing.quota.${q.kind}`)}
                        </span>
                        <span className="text-muted-foreground tabular-nums">
                          {q.included === null
                            ? t(
                                q.unit === "count"
                                  ? "billing.unlimited"
                                  : "billing.notIncluded",
                                { used: quotaValue(q, q.used) }
                              )
                            : t("billing.usedOf", {
                                used: quotaValue(q, q.used),
                                included: quotaValue(q, q.included),
                              })}
                        </span>
                      </div>
                      {q.included !== null && (
                        <Progress
                          value={percent}
                          aria-label={t(`billing.quota.${q.kind}`)}
                        />
                      )}
                      {q.kind === "requests" && !!q.overage_cents && (
                        <span className="text-xs text-muted-foreground">
                          {t("billing.overageRequests", {
                            price: money(
                              q.overage_cents,
                              billing.plan!.currency
                            ),
                          })}
                        </span>
                      )}
                      {q.kind === "bandwidth" && !!q.overage_cents && (
                        <span className="text-xs text-muted-foreground">
                          {t("billing.overageBandwidth", {
                            price: money(
                              q.overage_cents,
                              billing.plan!.currency
                            ),
                          })}
                        </span>
                      )}
                    </div>
                  )
                })}
              </div>
            )}
          </SectionCard>

          <SectionCard
            title={t("billing.paymentMethod")}
            description={
              !billing.provider
                ? t("billing.noProvider")
                : billing.payment_method_ready
                  ? t("billing.paymentMethodReady", {
                      provider: t(`billing.provider.${billing.provider}`),
                    })
                  : t("billing.paymentMethodMissing", {
                      provider: t(`billing.provider.${billing.provider}`),
                    })
            }
          >
            {billing.provider && orgAdmin ? (
              <div className="flex flex-wrap gap-2">
                <ActionForm
                  action={addPaymentMethod.bind(null, organization.id, tenant)}
                  submit={
                    billing.payment_method_ready
                      ? t("billing.replacePaymentMethod")
                      : t("billing.addPaymentMethod")
                  }
                  variant={billing.payment_method_ready ? "outline" : "default"}
                  success={false}
                />
                {billing.payment_method_ready && (
                  <ActionForm
                    action={managePaymentMethod.bind(
                      null,
                      organization.id,
                      tenant
                    )}
                    submit={t("billing.managePaymentMethod")}
                    variant="outline"
                    success={false}
                  />
                )}
              </div>
            ) : (
              billing.provider && (
                <p className="text-sm text-muted-foreground">
                  {t("billing.ownersOnly")}
                </p>
              )
            )}
          </SectionCard>

          <SectionCard
            title={t("billing.invoices")}
            description={t("billing.invoicesHint")}
            flush
          >
            <DataTable
              bare
              id="billing-invoices"
              columns={[
                { id: "number", header: t("billing.invoice.number") },
                { id: "period", header: t("billing.invoice.period") },
                { id: "total", header: t("billing.invoice.total") },
                { id: "status", header: t("billing.invoice.status") },
                { id: "due", header: t("billing.invoice.due") },
                { id: "link", header: "" },
              ]}
              empty={
                orgRole ? t("billing.noInvoices") : t("billing.invoicesHidden")
              }
              rows={invoices.invoices.map((inv) => ({
                id: inv.id,
                cells: {
                  number: (
                    <code className="font-mono text-xs">{inv.number}</code>
                  ),
                  period: inv.period,
                  total: (
                    <span className="tabular-nums">
                      {money(inv.total_cents, inv.currency)}
                    </span>
                  ),
                  status: (
                    <StatusBadge tone={INVOICE_TONE[inv.status]}>
                      {t(`billing.invoice.${inv.status}`)}
                    </StatusBadge>
                  ),
                  due: date.format(new Date(inv.paid_at ?? inv.due_at)),
                  link: inv.hosted_url && (
                    <Button
                      variant="ghost"
                      size="sm"
                      nativeButton={false}
                      render={
                        <a
                          href={inv.hosted_url}
                          target="_blank"
                          rel="noreferrer"
                        />
                      }
                    >
                      {inv.status === "paid"
                        ? t("billing.invoice.view")
                        : t("billing.invoice.pay")}
                      <ExternalLinkIcon />
                    </Button>
                  ),
                },
              }))}
            />
          </SectionCard>
          <Pager page={page} total={invoices.total} />
        </>
      )}
    </>
  )
}
