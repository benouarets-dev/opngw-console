import { RadioTowerIcon, Trash2Icon } from "lucide-react"
import type { Metadata } from "next"

import { ActionForm } from "@/components/app/action-form"
import { CopyButton } from "@/components/app/copy-button"
import { NameCell } from "@/components/app/name-cell"
import { NewButton } from "@/components/app/new-button"
import { Pager } from "@/components/app/pager"
import { ResourceList } from "@/components/app/resource-list"
import { SectionCard } from "@/components/app/section-card"
import { PageHeader } from "@/components/opngw/page-header"
import { load } from "@/lib/control"
import { getLocale, getT } from "@/lib/i18n/server"
import { PAGE_SIZE, pageOf } from "@/lib/paging"
import { canWrite, getTenant } from "@/lib/session"
import type { TurnKey } from "@/lib/types"

import { deleteTurnKey } from "./actions"

export async function generateMetadata(): Promise<Metadata> {
  const t = await getT()
  return { title: t("realtime.keysTitle") }
}

/**
 * TURN keys (opngw ADR-0154): an application's backend asks the credentials API for short-lived
 * ICE servers with a key's token, like Cloudflare's TURN service.
 */
export default async function TurnKeysPage({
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
    load<{ keys: TurnKey[]; total: number }>(
      `/tenants/${tenant}/realtime/turn/keys?offset=${(page - 1) * PAGE_SIZE}&limit=${PAGE_SIZE}`
    ),
  ])
  const writable = canWrite(entry)
  const date = new Intl.DateTimeFormat(locale, { dateStyle: "medium" })
  const add = writable && (
    <NewButton href={`/t/${tenant}/realtime/keys/new`}>
      {t("realtime.newKey")}
    </NewButton>
  )
  const example = `curl -X POST <api>/realtime/v1/turn/keys/<uid>/credentials/generate-ice-servers \\
  -H "Authorization: Bearer <key token>" -H "Content-Type: application/json" \\
  -d '{"ttl": 86400}'`
  return (
    <>
      <PageHeader
        title={t("realtime.keysTitle")}
        description={t("realtime.keysHint")}
      >
        {add}
      </PageHeader>
      <ResourceList
        id="turn-keys"
        columns={[
          { id: "name", header: t("common.name") },
          { id: "uid", header: t("realtime.keyId") },
          { id: "scope", header: t("realtime.scope") },
          { id: "created", header: t("common.created") },
          { id: "actions", header: "", align: "right", className: "w-0" },
        ]}
        empty={t("realtime.emptyKeys")}
        emptyIcon={RadioTowerIcon}
        emptyAction={add}
        rows={keys.keys.map((k) => ({
          id: k.uid,
          cells: {
            name: <NameCell icon={RadioTowerIcon}>{k.name}</NameCell>,
            uid: (
              <span className="flex items-center gap-1">
                <code className="font-mono text-xs">{k.uid}</code>
                <CopyButton value={k.uid} />
              </span>
            ),
            scope: k.environment
              ? t("realtime.scopeBinding", { environment: k.environment })
              : k.application_id
                ? t("realtime.scopeApplication")
                : t("realtime.scopeTenant"),
            created: date.format(new Date(k.created)),
            actions:
              writable && !k.environment ? (
                <ActionForm
                  action={deleteTurnKey.bind(null, tenant, k.uid)}
                  submit={t("realtime.deleteKey")}
                  confirm={t("realtime.deleteKeyConfirm")}
                  icon={<Trash2Icon />}
                  variant="destructive"
                />
              ) : null,
          },
        }))}
        footer={<Pager page={page} total={keys.total} />}
      />
      <SectionCard
        title={t("realtime.credentials")}
        description={t("realtime.credentialsHint")}
      >
        <pre className="overflow-x-auto rounded-md bg-muted p-3 font-mono text-xs">
          {example}
        </pre>
      </SectionCard>
    </>
  )
}
