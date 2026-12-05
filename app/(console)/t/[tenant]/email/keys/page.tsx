import { KeyRoundIcon, ServerIcon, Trash2Icon } from "lucide-react"
import type { Metadata } from "next"

import { ActionForm } from "@/components/app/action-form"
import { NameCell } from "@/components/app/name-cell"
import { NewButton } from "@/components/app/new-button"
import { Pager } from "@/components/app/pager"
import { ResourceList } from "@/components/app/resource-list"
import { SectionCard } from "@/components/app/section-card"
import { CopyButton } from "@/components/app/copy-button"
import { DetailList } from "@/components/opngw/detail-list"
import { PageHeader } from "@/components/opngw/page-header"
import { Alert, AlertDescription, AlertTitle } from "@/components/ui/alert"
import { getLocale, getT } from "@/lib/i18n/server"
import { PAGE_SIZE, pageOf } from "@/lib/paging"
import { canWrite, getTenant } from "@/lib/session"
import type { EmailKey } from "@/lib/types"

import { deleteKey } from "../actions"
import { loadEmail, NotConfigured } from "../shared"
import { SUBMISSION } from "../submission"

export async function generateMetadata(): Promise<Metadata> {
  const t = await getT()
  return { title: t("email.keysTitle") }
}

/**
 * Sending keys (`opngw_mail_…`): they reach only the send API, from the allowed addresses. A key
 * created for SMTP submission is also an application's SMTP credential (its username here, the
 * key as password; ADR-0108 §10).
 */
export default async function EmailKeysPage({
  params,
  searchParams,
}: {
  params: Promise<{ tenant: string }>
  searchParams: Promise<{ page?: string }>
}) {
  const [{ tenant }, query] = await Promise.all([params, searchParams])
  const page = pageOf(query.page)
  const [{ entry }, t, locale, keys] = await Promise.all([
    getTenant(tenant),
    getT(),
    getLocale(),
    loadEmail<{ keys: EmailKey[]; total: number }>(
      `/tenants/${tenant}/email/keys?offset=${(page - 1) * PAGE_SIZE}&limit=${PAGE_SIZE}`
    ),
  ])
  const writable = canWrite(entry)
  const date = new Intl.DateTimeFormat(locale, { dateStyle: "medium" })
  const add = writable && keys && (
    <NewButton href={`/t/${tenant}/email/keys/new`}>
      {t("email.newKey")}
    </NewButton>
  )
  return (
    <>
      <PageHeader
        title={t("email.keysTitle")}
        description={t("email.keysHint")}
      >
        {add}
      </PageHeader>
      {keys ? (
        <ResourceList
          id="email-keys"
          columns={[
            { id: "name", header: t("common.name") },
            { id: "from", header: t("email.allowedFrom") },
            { id: "smtp", header: t("email.smtp.username") },
            { id: "used", header: t("email.lastUsed") },
            { id: "created", header: t("common.created") },
            { id: "actions", header: "", align: "right", className: "w-0" },
          ]}
          empty={t("email.emptyKeys")}
          emptyIcon={KeyRoundIcon}
          emptyAction={add}
          rows={keys.keys.map((k) => ({
            id: k.id,
            cells: {
              name: <NameCell icon={KeyRoundIcon}>{k.name}</NameCell>,
              from: (
                <span className="font-mono text-xs">
                  {k.allowed_from.join(", ")}
                </span>
              ),
              smtp: k.smtp_username ? (
                <span className="flex items-center gap-1">
                  <code className="font-mono text-xs">{k.smtp_username}</code>
                  <CopyButton value={k.smtp_username} />
                </span>
              ) : (
                <span className="text-muted-foreground">–</span>
              ),
              used: k.last_used_at
                ? date.format(new Date(k.last_used_at))
                : t("common.never"),
              created: date.format(new Date(k.created_at)),
              actions: writable ? (
                <ActionForm
                  action={deleteKey.bind(null, tenant, k.id)}
                  submit={t("email.deleteKey")}
                  confirm={t("email.deleteKeyConfirm")}
                  icon={<Trash2Icon />}
                  variant="destructive"
                />
              ) : null,
            },
          }))}
          footer={<Pager page={page} total={keys.total} />}
        />
      ) : (
        <NotConfigured />
      )}
      {keys && (
        <SectionCard
          title={t("email.smtp.title")}
          description={t("email.smtp.hint")}
        >
          <div className="flex flex-col gap-4">
            <DetailList
              columns={3}
              items={[
                {
                  label: t("email.smtp.host"),
                  value: (
                    <span className="flex items-center gap-1">
                      <code className="font-mono text-xs">
                        {SUBMISSION.hostname}
                      </code>
                      <CopyButton value={SUBMISSION.hostname} />
                    </span>
                  ),
                },
                {
                  label: t("email.smtp.starttls"),
                  value: (
                    <code className="font-mono text-xs">
                      {SUBMISSION.starttlsPort}
                    </code>
                  ),
                },
                {
                  label: t("email.smtp.tls"),
                  value: (
                    <code className="font-mono text-xs">
                      {SUBMISSION.tlsPort}
                    </code>
                  ),
                },
                {
                  label: t("email.smtp.auth"),
                  value: t("email.smtp.authValue"),
                },
                {
                  label: t("email.smtp.username"),
                  value: t("email.smtp.usernameValue"),
                },
                {
                  label: t("email.smtp.password"),
                  value: t("email.smtp.passwordValue"),
                },
              ]}
            />
            <Alert>
              <ServerIcon />
              <AlertTitle>{t("email.smtp.privateName")}</AlertTitle>
              <AlertDescription>
                {t("email.smtp.privateNameHint", {
                  hostname: SUBMISSION.hostname,
                })}
              </AlertDescription>
            </Alert>
          </div>
        </SectionCard>
      )}
    </>
  )
}
