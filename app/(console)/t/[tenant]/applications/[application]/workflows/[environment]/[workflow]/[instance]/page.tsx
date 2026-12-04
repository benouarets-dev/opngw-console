import {
  ArrowLeftIcon,
  OctagonXIcon,
  SendIcon,
  WorkflowIcon,
} from "lucide-react"
import type { Metadata } from "next"
import Link from "next/link"
import { notFound } from "next/navigation"

import {
  finished,
  InstanceBadge,
  StepBadge,
} from "@/components/apps/workflow-status"
import { ActionForm } from "@/components/page/action-form"
import { Code } from "@/components/page/code"
import { CopyButton } from "@/components/page/copy-button"
import { CreateDialog } from "@/components/page/create-dialog"
import { DataTable } from "@/components/page/data-table"
import { DetailList } from "@/components/page/detail-list"
import { TextAreaField, TextField } from "@/components/page/fields"
import { PageHeader } from "@/components/page/page-header"
import { SectionCard } from "@/components/page/section-card"
import { ApiError, control } from "@/lib/control"
import { getLocale, getT } from "@/lib/i18n/server"
import { canDeploy, getTenant } from "@/lib/session"
import type { Application, WorkflowInstance } from "@/lib/types"

import { sendEvent, terminateInstance } from "../../../actions"

type Params = {
  tenant: string
  application: string
  environment: string
  workflow: string
  instance: string
}

export async function generateMetadata({
  params,
}: {
  params: Promise<Params>
}): Promise<Metadata> {
  const { workflow, instance } = await params
  return {
    title: `${decodeURIComponent(workflow)} · ${instance.slice(0, 8)}`,
  }
}

const pretty = (value: unknown) => JSON.stringify(value, null, 2) ?? "null"

/**
 * One workflow instance (ADR-0087): its status, parameters, output or error, and its steps with
 * their attempts, output and error; send it an event or terminate it while it has not ended.
 */
export default async function WorkflowInstancePage({
  params,
}: {
  params: Promise<Params>
}) {
  const p = await params
  const { tenant, application: id } = p
  const environment = decodeURIComponent(p.environment)
  const workflow = decodeURIComponent(p.workflow)
  const { entry } = await getTenant(tenant)
  const [t, locale] = await Promise.all([getT(), getLocale()])
  let app: Application
  let instance: WorkflowInstance
  try {
    ;[app, instance] = await Promise.all([
      control<Application>(`/tenants/${tenant}/applications/${id}`),
      control<WorkflowInstance>(
        `/tenants/${tenant}/applications/${id}/environments/${encodeURIComponent(environment)}/workflows/${encodeURIComponent(workflow)}/instances/${encodeURIComponent(p.instance)}`
      ),
    ])
  } catch (error) {
    if (
      error instanceof ApiError &&
      (error.status === 404 || error.status === 400)
    ) {
      notFound()
    }
    throw error
  }
  const dateTime = new Intl.DateTimeFormat(locale, {
    dateStyle: "medium",
    timeStyle: "medium",
  })
  const at = (iso: string | null) =>
    iso ? dateTime.format(new Date(iso)) : "–"
  const ms = new Intl.NumberFormat(locale, {
    style: "unit",
    unit: "millisecond",
    unitDisplay: "narrow",
    maximumFractionDigits: 0,
  })
  const took = (from: string, to: string | null) =>
    to ? ms.format(Math.max(0, Date.parse(to) - Date.parse(from))) : "–"
  const open = !finished(instance.status)
  const deployable = canDeploy(entry) && open
  const steps = instance.steps ?? []
  const list = `/t/${tenant}/applications/${id}?${new URLSearchParams({
    tab: "workflows",
    workflow,
    env: environment,
  })}`
  return (
    <>
      <Link
        href={list}
        className="inline-flex w-fit items-center gap-1.5 text-sm text-muted-foreground hover:text-foreground"
      >
        <ArrowLeftIcon className="size-4" />
        {t("appWorkflows.back", { application: app.name })}
      </Link>
      <PageHeader
        title={workflow}
        badge={<InstanceBadge t={t} status={instance.status} />}
        meta={
          <>
            <span>
              {t("apps.environment")}: {environment}
            </span>
            <span>
              {t("appWorkflows.created")}: {at(instance.created_at)}
            </span>
            <span className="inline-flex items-center gap-1">
              <code className="font-mono text-xs">{instance.id}</code>
              <CopyButton value={instance.id} label={t("apps.copyId")} />
            </span>
          </>
        }
      >
        {deployable && (
          <>
            <CreateDialog
              trigger={t("appWorkflows.sendEvent")}
              title={t("appWorkflows.sendEvent")}
              description={t("appWorkflows.sendEventHint")}
              action={sendEvent.bind(
                null,
                tenant,
                id,
                environment,
                workflow,
                instance.id
              )}
              submit={t("appWorkflows.sendEvent")}
              icon={<SendIcon data-icon="inline-start" />}
              variant="outline"
            >
              <TextField
                name="type"
                label={t("appWorkflows.eventType")}
                defaultValue={instance.waiting_for ?? ""}
                required
                maxLength={256}
              />
              <TextAreaField
                name="payload"
                label={t("appWorkflows.payload")}
                description={t("appWorkflows.payloadHint")}
                defaultValue="{}"
                rows={6}
                className="font-mono text-xs"
              />
            </CreateDialog>
            <ActionForm
              action={terminateInstance.bind(
                null,
                tenant,
                id,
                environment,
                workflow,
                instance.id
              )}
              submit={
                <>
                  <OctagonXIcon data-icon="inline-start" />
                  {t("appWorkflows.terminate")}
                </>
              }
              confirm={t("appWorkflows.terminateConfirm")}
              confirmLabel={t("appWorkflows.terminate")}
              success={t("appWorkflows.terminated")}
              variant="destructive"
            />
          </>
        )}
      </PageHeader>
      <div className="grid gap-4 lg:grid-cols-[minmax(0,2fr)_minmax(0,1fr)] lg:items-start">
        <div className="flex min-w-0 flex-col gap-4">
          {instance.error && (
            <SectionCard title={t("appWorkflows.error")}>
              <p className="text-sm whitespace-pre-wrap text-destructive">
                {instance.error}
              </p>
            </SectionCard>
          )}
          <SectionCard
            title={t("appWorkflows.steps")}
            description={t("appWorkflows.stepsHint")}
            flush
          >
            <DataTable
              bare
              id="workflow-steps"
              columns={[
                { id: "name", header: t("appWorkflows.step") },
                { id: "status", header: t("apps.status") },
                {
                  id: "attempts",
                  header: t("appWorkflows.attempts"),
                  align: "right",
                },
                { id: "started", header: t("appWorkflows.started") },
                { id: "duration", header: t("appWorkflows.duration") },
                { id: "result", header: t("appWorkflows.result") },
              ]}
              empty={t("appWorkflows.noSteps")}
              emptyIcon={WorkflowIcon}
              rows={steps.map((s, i) => ({
                id: `${i}|${s.name}`,
                cells: {
                  name: <code className="font-mono text-xs">{s.name}</code>,
                  status: <StepBadge t={t} status={s.status} />,
                  attempts: <span className="tabular-nums">{s.attempts}</span>,
                  started: (
                    <span className="whitespace-nowrap text-muted-foreground">
                      {at(s.started_at)}
                    </span>
                  ),
                  duration: (
                    <span className="text-muted-foreground tabular-nums">
                      {took(s.started_at, s.finished_at)}
                    </span>
                  ),
                  result: s.error ? (
                    <span className="block max-w-sm text-xs whitespace-pre-wrap text-destructive">
                      {s.error}
                    </span>
                  ) : s.output !== null && s.output !== undefined ? (
                    <details className="max-w-sm [&_summary::-webkit-details-marker]:hidden">
                      <summary className="cursor-pointer list-none text-xs text-muted-foreground hover:text-foreground">
                        {t("appWorkflows.output")}
                      </summary>
                      <Code
                        value={pretty(s.output)}
                        language="json"
                        size="sm"
                        wrap
                        className="mt-2"
                        contentClassName="max-h-64"
                      />
                    </details>
                  ) : (
                    <span className="text-muted-foreground">–</span>
                  ),
                },
              }))}
            />
          </SectionCard>
          {instance.output !== null && instance.output !== undefined && (
            <SectionCard title={t("appWorkflows.output")}>
              <Code
                value={pretty(instance.output)}
                language="json"
                size="sm"
                wrap
                contentClassName="max-h-96"
              />
            </SectionCard>
          )}
        </div>
        <div className="flex min-w-0 flex-col gap-4">
          <DetailList
            title={t("appWorkflows.facts")}
            rows
            items={[
              {
                label: t("apps.status"),
                value: <InstanceBadge t={t} status={instance.status} />,
              },
              {
                label: t("appWorkflows.waitingForLabel"),
                value: instance.waiting_for ? (
                  <code className="font-mono text-xs">
                    {instance.waiting_for}
                  </code>
                ) : (
                  "–"
                ),
              },
              {
                label: t("appWorkflows.nextCall"),
                value: at(instance.next_at),
              },
              {
                label: t("appWorkflows.attempts"),
                value: <span className="tabular-nums">{instance.attempt}</span>,
              },
              {
                label: t("appWorkflows.updated"),
                value: at(instance.updated_at),
              },
              {
                label: t("appWorkflows.finished"),
                value: at(instance.finished_at),
              },
            ]}
          />
          <SectionCard title={t("appWorkflows.paramsTitle")}>
            <Code
              value={pretty(instance.params)}
              language="json"
              size="sm"
              wrap
              contentClassName="max-h-96"
            />
          </SectionCard>
        </div>
      </div>
    </>
  )
}
