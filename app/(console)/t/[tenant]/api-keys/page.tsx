import { KeyRoundIcon } from "lucide-react"

import { NewButton } from "@/components/page/new-button"
import { SearchField } from "@/components/page/data-table"
import { PageHeader } from "@/components/page/page-header"
import { PagedTable } from "@/components/page/paged-table"
import { RowActions } from "@/components/page/row-actions"
import { load } from "@/lib/control"
import { getLocale, getT } from "@/lib/i18n/server"
import { matches } from "@/lib/search"
import { canWrite, getTenant } from "@/lib/session"
import type { ApiKey } from "@/lib/types"

import { eraseCredentialData, revokeApiKey, rotateApiKey } from "../actions"

/** API keys of the tenant: the secret is shown once at creation and rotation. */
export default async function ApiKeysPage({
  params,
  searchParams,
}: {
  params: Promise<{ tenant: string }>
  searchParams: Promise<{ q?: string; page?: string; sort?: string }>
}) {
  const [{ tenant }, { q, page, sort }] = await Promise.all([
    params,
    searchParams,
  ])
  const { entry } = await getTenant(tenant)
  const [t, locale] = await Promise.all([getT(), getLocale()])
  const keys = await load<ApiKey[]>(`/tenants/${tenant}/api-keys`)
  const writable = canWrite(entry)
  const date = new Intl.DateTimeFormat(locale, {
    dateStyle: "medium",
    timeStyle: "short",
  })
  return (
    <>
      <PageHeader title={t("apiKeys.title")} description={t("apiKeys.hint")}>
        {writable && (
          <NewButton href={`/t/${tenant}/api-keys/new`}>
            {t("apiKeys.new")}
          </NewButton>
        )}
      </PageHeader>
      <PagedTable
        page={page}
        params={{ q }}
        id="api-keys"
        sort={{ value: sort }}
        toolbar={<SearchField placeholder={t("search.table")} value={q} />}
        columns={[
          { id: "name", header: t("common.name"), sortable: true },
          { id: "id", header: "ID" },
          { id: "scopes", header: t("apiKeys.scopes") },
          { id: "expires", header: t("apiKeys.expires"), sortable: true },
          { id: "actions", header: "", align: "right", className: "w-0" },
        ]}
        empty={t("apiKeys.empty")}
        emptyIcon={KeyRoundIcon}
        rows={keys
          .filter((k) => matches(q, k.name))
          .map((k) => ({
            id: k.id,
            sortValues: { name: k.name, expires: k.expires_at },
            cells: {
              name: <span className="font-medium">{k.name}</span>,
              id: (
                <code className="font-mono text-xs text-muted-foreground">
                  {k.id}
                </code>
              ),
              scopes: k.scopes.length ? (
                <code className="font-mono text-xs">{k.scopes.join(" ")}</code>
              ) : (
                "–"
              ),
              expires: k.expires_at
                ? date.format(new Date(k.expires_at))
                : t("apiKeys.never"),
              actions: (
                <RowActions
                  label={k.name}
                  actions={[
                    ...(writable
                      ? [
                          // A dialog, so the new secret shows once after the rotation.
                          {
                            kind: "form" as const,
                            label: t("apiKeys.rotate"),
                            title: `${t("apiKeys.rotate")}: ${k.name}`,
                            action: rotateApiKey.bind(null, tenant, k.id),
                            submit: t("apiKeys.rotate"),
                            fields: null,
                          },
                          {
                            label: t("apiKeys.revoke"),
                            action: revokeApiKey.bind(null, tenant, k.id),
                            destructive: true,
                          },
                        ]
                      : []),
                    ...(entry.role === "admin"
                      ? [
                          {
                            label: t("apiKeys.eraseData"),
                            action: eraseCredentialData.bind(
                              null,
                              tenant,
                              k.id
                            ),
                            confirm: t("apiKeys.eraseConfirm"),
                            destructive: true,
                          },
                        ]
                      : []),
                  ]}
                />
              ),
            },
          }))}
      />
    </>
  )
}
