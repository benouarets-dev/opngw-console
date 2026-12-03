import { KeyRoundIcon } from "lucide-react"

import { NewButton } from "@/components/page/new-button"
import { ListToolbar } from "@/components/page/list-toolbar"
import { NameCell } from "@/components/page/name-cell"
import { PageHeader } from "@/components/page/page-header"
import { Pager } from "@/components/page/pager"
import { ResourceList } from "@/components/page/resource-list"
import { RowActions } from "@/components/page/row-actions"
import { load } from "@/lib/control"
import { getLocale, getT } from "@/lib/i18n/server"
import { listUrl, newestFirst, oneOf } from "@/lib/list"
import { paginate } from "@/lib/paging"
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
  searchParams: Promise<{
    q?: string
    page?: string
    sort?: string
    status?: string
  }>
}) {
  const [{ tenant }, query] = await Promise.all([params, searchParams])
  const { q } = query
  const sort = oneOf(["newest", "expires"] as const, query.sort)
  const status = oneOf(["active", "expired"] as const, query.status)
  const state = { q, sort, status }
  const url = listUrl(state)
  const { entry } = await getTenant(tenant)
  const [t, locale] = await Promise.all([getT(), getLocale()])
  const keys = await load<ApiKey[]>(`/tenants/${tenant}/api-keys`)
  const writable = canWrite(entry)
  const date = new Intl.DateTimeFormat(locale, { dateStyle: "medium" })
  // Rendered per request on the server, so the current time is the request time.
  const now = new Date().toISOString()
  // The API returns every key: search, filter, sort and paging happen here.
  const list = paginate(
    keys
      .filter((k) => matches(q, k.name, k.id))
      .filter(
        (k) =>
          !status ||
          (k.expires_at !== null && k.expires_at < now) ===
            (status === "expired")
      )
      .sort((a, b) =>
        sort === "newest"
          ? newestFirst(a.created_at, b.created_at)
          : sort === "expires"
            ? (a.expires_at ?? "~").localeCompare(b.expires_at ?? "~")
            : a.name.localeCompare(b.name)
      ),
    query.page
  )
  const newKey = writable && (
    <NewButton href={`/t/${tenant}/api-keys/new`}>{t("apiKeys.new")}</NewButton>
  )
  return (
    <>
      <PageHeader title={t("apiKeys.title")} description={t("apiKeys.hint")}>
        {newKey}
      </PageHeader>
      <ResourceList
        id="api-keys"
        toolbar={
          <ListToolbar
            state={state}
            filters={[
              {
                param: "status",
                options: [
                  { value: "active", label: t("filter.active") },
                  { value: "expired", label: t("filter.expired") },
                ],
              },
            ]}
            sorts={[
              { label: t("common.name") },
              { value: "newest", label: t("filter.newest") },
              { value: "expires", label: t("apiKeys.expires") },
            ]}
          />
        }
        filtered={!!q || !!status}
        columns={[
          {
            id: "name",
            header: t("common.name"),
            sortHref: url({ sort: undefined }),
            sorted: !sort ? "asc" : undefined,
          },
          { id: "id", header: "ID" },
          { id: "scopes", header: t("apiKeys.scopes") },
          {
            id: "created",
            header: t("common.created"),
            sortHref: url({ sort: "newest" }),
            sorted: sort === "newest" ? "desc" : undefined,
          },
          {
            id: "expires",
            header: t("apiKeys.expires"),
            sortHref: url({ sort: "expires" }),
            sorted: sort === "expires" ? "asc" : undefined,
          },
          { id: "actions", header: "", align: "right", className: "w-0" },
        ]}
        empty={t("apiKeys.empty")}
        emptyIcon={KeyRoundIcon}
        emptyAction={newKey}
        footer={<Pager page={list.page} total={list.total} params={state} />}
        rows={list.rows.map((k) => ({
          id: k.id,
          cells: {
            name: <NameCell icon={KeyRoundIcon}>{k.name}</NameCell>,
            id: (
              <code className="font-mono text-xs text-muted-foreground">
                {k.id}
              </code>
            ),
            scopes: k.scopes.length ? (
              <code className="font-mono text-xs text-muted-foreground">
                {k.scopes.join(" ")}
              </code>
            ) : (
              "–"
            ),
            created: date.format(new Date(k.created_at)),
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
                          confirm: t("apiKeys.revokeConfirm"),
                          destructive: true,
                        },
                      ]
                    : []),
                  ...(entry.role === "admin"
                    ? [
                        {
                          label: t("apiKeys.eraseData"),
                          action: eraseCredentialData.bind(null, tenant, k.id),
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
