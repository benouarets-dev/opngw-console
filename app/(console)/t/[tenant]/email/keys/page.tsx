import { KeyRoundIcon, Trash2Icon } from "lucide-react"
import type { Metadata } from "next"

import { ActionForm } from "@/components/app/action-form"
import { NameCell } from "@/components/app/name-cell"
import { NewButton } from "@/components/app/new-button"
import { Pager } from "@/components/app/pager"
import { ResourceList } from "@/components/app/resource-list"
import { PageHeader } from "@/components/opngw/page-header"
import { getLocale, getT } from "@/lib/i18n/server"
import { PAGE_SIZE, pageOf } from "@/lib/paging"
import { canWrite, getTenant } from "@/lib/session"
import type { EmailKey } from "@/lib/types"

import { deleteKey } from "../actions"
import { loadEmail, NotConfigured } from "../shared"

export async function generateMetadata(): Promise<Metadata> {
  const t = await getT()
  return { title: t("email.keysTitle") }
}

/** Sending keys (`opngw_mail_…`): they reach only the send API, from the allowed addresses. */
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
    </>
  )
}
