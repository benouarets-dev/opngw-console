import { Code } from "@/components/app/code"
import { CreateFlow, type CreateStep } from "@/components/app/create-flow"
import { CheckboxField, SelectField, TextField } from "@/components/page/fields"
import { load } from "@/lib/control"
import { getT } from "@/lib/i18n/server"
import { getTenant } from "@/lib/session"

import { createWebhook } from "@/app/(console)/t/[tenant]/email/actions"
import { EVENT_TYPES } from "@/app/(console)/t/[tenant]/email/shared"

/** How a receiver checks `x-opngw-signature` (as log export, ADR-0040). */
const VERIFY = `import { createHmac, timingSafeEqual } from "node:crypto"

// header: x-opngw-signature = "t=<unix>,v1=<hex>", body: the raw request body
export function verify(header, body, secret) {
  const parts = Object.fromEntries(header.split(",").map((p) => p.split("=")))
  const expected = createHmac("sha256", secret)
    .update(\`\${parts.t}.\${body}\`)
    .digest("hex")
  const fresh = Math.abs(Date.now() / 1000 - Number(parts.t)) < 300
  return (
    fresh &&
    expected.length === parts.v1?.length &&
    timingSafeEqual(Buffer.from(expected), Buffer.from(parts.v1))
  )
}`

/**
 * A new webhook for delivery events (opngw ADR-0108 §12): its URL, the event types and how to
 * verify the signature; the signing secret is shown once on this page.
 */
export default async function NewEmailWebhookPage({
  params,
}: {
  params: Promise<{ tenant: string }>
}) {
  const { tenant } = await params
  const [{ organization, entry }, t, applications] = await Promise.all([
    getTenant(tenant),
    getT(),
    load<{ applications: { id: string; name: string }[] }>(
      `/tenants/${tenant}/applications?limit=200`
    ).catch(() => ({ applications: [] })),
  ])
  const steps: CreateStep[] = [
    {
      value: "endpoint",
      label: t("email.webhooks.endpoint"),
      description: t("email.webhooks.endpointHint"),
      content: (
        <>
          <TextField
            name="url"
            label={t("email.webhooks.url")}
            type="url"
            required
            placeholder="https://example.com/hooks/opngw-email"
          />
          <TextField
            name="description"
            label={t("email.webhooks.description")}
            maxLength={200}
          />
          {applications.applications.length > 0 && (
            <SelectField
              name="application_id"
              label={t("email.application")}
              description={t("email.webhooks.applicationHint")}
              options={[
                { value: "", label: t("email.webhooks.allApplications") },
                ...applications.applications.map((a) => ({
                  value: a.id,
                  label: a.name,
                })),
              ]}
            />
          )}
        </>
      ),
    },
    {
      value: "events",
      label: t("email.webhooks.events"),
      description: t("email.webhooks.eventsHint"),
      content: (
        <>
          <div className="grid gap-3 sm:grid-cols-2">
            {EVENT_TYPES.map((type) => (
              <CheckboxField
                key={type}
                id={`event-${type}`}
                name="events"
                value={type}
                label={t(`email.event.${type}`)}
                description={t(`email.eventHint.${type}`)}
                defaultChecked
              />
            ))}
          </div>
          <div className="flex flex-col gap-2">
            <h3 className="text-sm font-medium">
              {t("email.webhooks.verify")}
            </h3>
            <p className="text-sm text-muted-foreground">
              {t("email.webhooks.verifyHint")}
            </p>
            <Code
              value={
                'x-opngw-signature: t=<unix>,v1=<hex HMAC-SHA-256 over "<t>.<body>">'
              }
              size="sm"
              wrap
            />
            <Code
              value={VERIFY}
              language="javascript"
              title="verify.mjs"
              size="sm"
            />
          </div>
        </>
      ),
    },
  ]
  return (
    <CreateFlow
      title={t("email.webhooks.new")}
      description={t("email.webhooksHint")}
      context={`${organization.name} · ${entry.tenant.name}`}
      action={createWebhook.bind(null, tenant)}
      submit={t("common.create")}
      cancelHref={`/t/${tenant}/email/webhooks`}
      steps={steps}
      labels={{
        secretTitle: t("email.webhooks.secret"),
        secretDescription: t("email.webhooks.secretHint"),
      }}
    />
  )
}
