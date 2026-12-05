import { ArrowLeftIcon } from "lucide-react"
import type { Metadata } from "next"
import Link from "next/link"
import { notFound } from "next/navigation"

import { SectionCard } from "@/components/app/section-card"
import { PageHeader } from "@/components/opngw/page-header"
import { TextAreaField, TextField } from "@/components/page/fields"
import { Button } from "@/components/ui/button"
import { getT } from "@/lib/i18n/server"
import { canWrite, getTenant } from "@/lib/session"
import type { EmailDomain } from "@/lib/types"

import { importSuppressions } from "../../actions"
import { loadEmail } from "../../shared"
import { ExpiryFields, ScopeFields } from "../fields"
import { ImportForm } from "./import-form"

export async function generateMetadata(): Promise<Metadata> {
  const t = await getT()
  return { title: t("email.import.title") }
}

/**
 * Imports many suppressions at once (ADR-0117 §6 bulk import): pasted lines or an uploaded
 * `.csv`/`.txt`/`.json` file, with a default expiry and scope; sent in batches of at most 1,000.
 */
export default async function ImportSuppressionsPage({
  params,
}: {
  params: Promise<{ tenant: string }>
}) {
  const { tenant } = await params
  const [{ entry }, t, domains] = await Promise.all([
    getTenant(tenant),
    getT(),
    loadEmail<{ domains: EmailDomain[] }>(
      `/tenants/${tenant}/email/domains?limit=100`
    ).catch(() => null),
  ])
  if (!canWrite(entry)) notFound()
  const back = `/t/${tenant}/email/suppressions`
  return (
    <>
      <PageHeader
        title={t("email.import.title")}
        description={t("email.import.hint")}
      >
        <Button
          variant="outline"
          nativeButton={false}
          render={<Link href={back} />}
        >
          <ArrowLeftIcon data-icon="inline-start" />
          {t("email.suppressionsTitle")}
        </Button>
      </PageHeader>
      <SectionCard
        title={t("email.import.entries")}
        description={t("email.import.formats")}
      >
        <ImportForm
          action={importSuppressions.bind(null, tenant)}
          submit={t("email.import.submit")}
        >
          <TextField
            name="file"
            label={t("email.import.file")}
            description={t("email.import.fileHint")}
            type="file"
            accept=".csv,.txt,.json,text/csv,text/plain,application/json"
          />
          <TextAreaField
            name="entries"
            label={t("email.import.paste")}
            description={t("email.import.pasteHint")}
            rows={8}
            className="font-mono text-xs"
            placeholder={
              "someone@example.net\nother@example.net,2027-01-31T00:00:00Z,mail.example.com"
            }
          />
          <div className="flex flex-col gap-4 rounded-lg border border-dashed p-4">
            <p className="text-sm text-muted-foreground">
              {t("email.import.defaults")}
            </p>
            <ScopeFields
              t={t}
              domains={(domains?.domains ?? []).map((d) => d.domain)}
              prefix="default_"
            />
            <ExpiryFields t={t} name="default_expires" />
          </div>
        </ImportForm>
      </SectionCard>
    </>
  )
}
