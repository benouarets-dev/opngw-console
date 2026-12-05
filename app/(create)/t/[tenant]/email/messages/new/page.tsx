import Link from "next/link"

import { CreateFlow, type CreateStep } from "@/components/app/create-flow"
import { SelectField, TextAreaField, TextField } from "@/components/page/fields"
import { Alert, AlertDescription, AlertTitle } from "@/components/ui/alert"
import { load } from "@/lib/control"
import { getT } from "@/lib/i18n/server"
import { getTenant } from "@/lib/session"
import type { EmailDomain } from "@/lib/types"

import { sendTestMessage } from "@/app/(console)/t/[tenant]/email/actions"

/**
 * Sends a test message from a verified sending domain through the REST send API
 * (`POST …/email/sending/send`, ADR-0117 §1) and opens its message page with the delivery events.
 */
export default async function NewTestMessagePage({
  params,
}: {
  params: Promise<{ tenant: string }>
}) {
  const { tenant } = await params
  const [{ organization, entry }, t, domains] = await Promise.all([
    getTenant(tenant),
    getT(),
    load<{ domains: EmailDomain[] }>(
      `/tenants/${tenant}/email/domains?limit=100`
    ).catch(() => ({ domains: [] as EmailDomain[] })),
  ])
  const verified = domains.domains.filter((d) => d.status === "verified")
  const steps: CreateStep[] = [
    {
      value: "message",
      label: t("email.test.message"),
      description: t("email.test.hint"),
      content:
        verified.length === 0 ? (
          <Alert>
            <AlertTitle>{t("email.test.noDomain")}</AlertTitle>
            <AlertDescription>
              <Link
                href={`/t/${tenant}/email`}
                className="underline underline-offset-4"
              >
                {t("email.test.noDomainHint")}
              </Link>
            </AlertDescription>
          </Alert>
        ) : (
          <>
            <div className="grid gap-4 sm:grid-cols-2">
              <TextField
                name="local"
                label={t("email.test.fromLocal")}
                required
                maxLength={64}
                defaultValue="test"
                autoComplete="off"
              />
              <SelectField
                name="domain"
                label={t("email.domain")}
                required
                options={verified.map((d) => ({
                  value: d.domain,
                  label: `@${d.domain}`,
                }))}
              />
            </div>
            <TextField
              name="to"
              label={t("email.to")}
              description={t("email.test.toHint")}
              type="text"
              required
              autoComplete="email"
              placeholder="me@example.net"
            />
            <TextField
              name="subject"
              label={t("email.test.subject")}
              required
              maxLength={998}
              defaultValue={t("email.test.subjectDefault")}
            />
            <TextAreaField
              name="text"
              label={t("email.test.text")}
              required
              rows={5}
              defaultValue={t("email.test.textDefault")}
            />
          </>
        ),
    },
  ]
  return (
    <CreateFlow
      title={t("email.test.title")}
      description={t("email.test.hint")}
      context={`${organization.name} · ${entry.tenant.name}`}
      action={sendTestMessage.bind(null, tenant)}
      submit={t("email.test.send")}
      cancelHref={`/t/${tenant}/email/messages`}
      steps={steps}
    />
  )
}
