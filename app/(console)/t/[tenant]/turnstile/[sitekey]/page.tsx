import type { Metadata } from "next"
import { notFound } from "next/navigation"

import { ActionForm } from "@/components/app/action-form"
import { Code } from "@/components/app/code"
import { CopyValue } from "@/components/app/copy-button"
import { SectionCard } from "@/components/app/section-card"
import { DetailList } from "@/components/opngw/detail-list"
import { PageHeader } from "@/components/opngw/page-header"
import { CheckboxField } from "@/components/page/fields"
import { ApiError, load } from "@/lib/control"
import { getLocale, getT } from "@/lib/i18n/server"
import { canWrite, getTenant } from "@/lib/session"
import type { TurnstileWidgetAnswer } from "@/lib/types"

import { deleteWidget, rotateSecret, updateWidget } from "../actions"
import { WidgetFields } from "../shared"

export async function generateMetadata(): Promise<Metadata> {
  const t = await getT()
  return { title: t("turnstile.widget") }
}

async function widgetOf(tenant: string, sitekey: string) {
  try {
    return await load<TurnstileWidgetAnswer>(
      `/tenants/${tenant}/challenges/widgets/${encodeURIComponent(sitekey)}`
    )
  } catch (error) {
    if (error instanceof ApiError && error.status === 404) notFound()
    throw error
  }
}

/**
 * One Turnstile widget (opngw ADR-0160): site key, secret, the snippets for the page and the
 * server, its settings, secret rotation and deletion.
 */
export default async function TurnstileWidgetPage({
  params,
}: {
  params: Promise<{ tenant: string; sitekey: string }>
}) {
  const { tenant, sitekey: raw } = await params
  const sitekey = decodeURIComponent(raw)
  const [{ entry }, t, locale, answer] = await Promise.all([
    getTenant(tenant),
    getT(),
    getLocale(),
    widgetOf(tenant, sitekey),
  ])
  const { result: widget, endpoints } = answer
  const writable = canWrite(entry)
  const time = new Intl.DateTimeFormat(locale, {
    dateStyle: "medium",
    timeStyle: "short",
  })
  const page = `<script src="${endpoints.script}" async defer></script>
<form method="post">
  <div class="cf-turnstile" data-sitekey="${widget.sitekey}"></div>
  <button>Submit</button>
</form>`
  const server = `const answer = await fetch("${endpoints.siteverify}", {
  method: "POST",
  body: new URLSearchParams({
    secret: process.env.TURNSTILE_SECRET_KEY,
    response: form.get("cf-turnstile-response"),
    idempotency_key: crypto.randomUUID(),
  }),
}).then((r) => r.json())
if (!answer.success) throw new Error(answer["error-codes"].join(", "))`
  return (
    <div className="flex flex-col gap-6">
      <PageHeader title={widget.name} description={t("turnstile.widgetHint")} />

      <DetailList
        columns={3}
        items={[
          {
            label: t("turnstile.sitekey"),
            value: <CopyValue value={widget.sitekey} />,
          },
          {
            label: t("turnstile.secret"),
            value: widget.secret ? <CopyValue value={widget.secret} /> : "–",
          },
          {
            label: t("turnstile.mode"),
            value: t(`turnstile.modes.${widget.mode}`),
          },
          {
            label: t("turnstile.domains"),
            value: widget.domains.length
              ? widget.domains.join(", ")
              : t("turnstile.anyHost"),
          },
          {
            label: t("turnstile.difficulty"),
            value: t("turnstile.bits", { bits: String(widget.difficulty) }),
          },
          {
            label: t("turnstile.modified"),
            value: time.format(new Date(widget.modified_on)),
          },
        ]}
      />

      <SectionCard
        title={t("turnstile.embed")}
        description={t("turnstile.embedHint")}
      >
        <div className="flex flex-col gap-4">
          <Code
            value={page}
            language="html"
            title={t("turnstile.pageSnippet")}
          />
          <Code
            value={server}
            language="javascript"
            title={t("turnstile.serverSnippet")}
          />
        </div>
      </SectionCard>

      {writable && (
        <ActionForm
          action={updateWidget.bind(null, tenant, widget.sitekey)}
          title={t("turnstile.settings")}
          submit={t("common.save")}
          success={t("common.saved")}
        >
          <WidgetFields widget={widget} />
        </ActionForm>
      )}
      {writable && (
        <ActionForm
          action={rotateSecret.bind(null, tenant, widget.sitekey)}
          title={t("turnstile.rotate")}
          description={t("turnstile.rotateHint")}
          submit={t("turnstile.rotate")}
          confirm={t("turnstile.rotateConfirm")}
          success={t("turnstile.rotated")}
        >
          <CheckboxField
            name="invalidate_immediately"
            id="turnstile-invalidate"
            label={t("turnstile.invalidateNow")}
            description={t("turnstile.invalidateNowHint")}
          />
        </ActionForm>
      )}
      {writable && (
        <ActionForm
          action={deleteWidget.bind(null, tenant, widget.sitekey)}
          title={t("turnstile.delete")}
          description={t("turnstile.deleteHint")}
          submit={t("turnstile.delete")}
          confirm={t("turnstile.deleteConfirm")}
          variant="destructive"
          danger
        />
      )}
    </div>
  )
}
