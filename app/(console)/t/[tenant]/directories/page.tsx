import { ShieldCheckIcon, Trash2Icon } from "lucide-react"

import { ActionForm } from "@/components/page/action-form"
import { ListToolbar } from "@/components/page/list-toolbar"
import { NameCell } from "@/components/page/name-cell"
import { NewButton } from "@/components/page/new-button"
import { PageHeader } from "@/components/page/page-header"
import { Pager } from "@/components/page/pager"
import { ResourceCard } from "@/components/page/resource-grid"
import { ResourceList } from "@/components/page/resource-list"
import type { View } from "@/components/page/view-toggle"
import { Badge } from "@/components/ui/badge"
import { load } from "@/lib/control"
import { getT } from "@/lib/i18n/server"
import { listUrl, oneOf } from "@/lib/list"
import { paginate } from "@/lib/paging"
import { matches } from "@/lib/search"
import { canWrite, getTenant } from "@/lib/session"
import type { Directory } from "@/lib/types"

import { deleteDirectory } from "../actions"

/** Token issuers whose tokens the gateway accepts (JWKS, optional introspection of opaque ones). */
export default async function DirectoriesPage({
  params,
  searchParams,
}: {
  params: Promise<{ tenant: string }>
  searchParams: Promise<{
    q?: string
    page?: string
    sort?: string
    view?: string
    kind?: string
  }>
}) {
  const [{ tenant }, query] = await Promise.all([params, searchParams])
  const { entry } = await getTenant(tenant)
  const view: View = query.view === "grid" ? "grid" : "list"
  const sort = oneOf(["issuer"] as const, query.sort)
  const kind = oneOf(["jwt", "opaque"] as const, query.kind)
  const state = {
    q: query.q,
    sort,
    kind,
    view: view === "grid" ? view : undefined,
  }
  const url = listUrl(state)
  const [t, directories] = await Promise.all([
    getT(),
    load<Directory[]>(`/tenants/${tenant}/directories`),
  ])
  const writable = canWrite(entry)
  // The API returns every issuer: search, filter, sort and paging happen here.
  const { rows, page, total } = paginate(
    directories
      .filter((d) => matches(query.q, d.name, d.issuer))
      .filter((d) => !kind || !!d.introspection === (kind === "opaque"))
      .sort((a, b) =>
        sort === "issuer"
          ? a.issuer.localeCompare(b.issuer)
          : a.name.localeCompare(b.name)
      ),
    query.page
  )
  const newDirectory = writable && (
    <NewButton href={`/t/${tenant}/directories/new`}>
      {t("directories.new")}
    </NewButton>
  )
  const opaque = (d: Directory) =>
    d.introspection ? (
      <Badge variant="secondary">{t("directories.opaque")}</Badge>
    ) : null
  return (
    <>
      <PageHeader
        title={t("directories.title")}
        description={t("directories.hint")}
      >
        {newDirectory}
      </PageHeader>
      <ResourceList
        view={view}
        id="directories"
        toolbar={
          <ListToolbar
            state={state}
            view={view}
            filters={[
              {
                param: "kind",
                options: [
                  { value: "jwt", label: t("directories.jwt") },
                  { value: "opaque", label: t("directories.opaque") },
                ],
              },
            ]}
            sorts={[
              { label: t("common.name") },
              { value: "issuer", label: t("directories.issuer") },
            ]}
          />
        }
        filtered={!!query.q || !!kind}
        columns={[
          {
            id: "name",
            header: t("common.name"),
            sortHref: url({ sort: undefined }),
            sorted: !sort ? "asc" : undefined,
          },
          {
            id: "issuer",
            header: t("directories.issuer"),
            sortHref: url({ sort: "issuer" }),
            sorted: sort === "issuer" ? "asc" : undefined,
          },
          { id: "audiences", header: t("directories.audiences") },
          { id: "actions", header: "", align: "right", className: "w-0" },
        ]}
        empty={t("directories.empty")}
        emptyIcon={ShieldCheckIcon}
        emptyAction={newDirectory}
        rows={rows.map((d) => ({
          id: d.id,
          cells: {
            name: (
              <NameCell icon={ShieldCheckIcon} extra={opaque(d)}>
                {d.name}
              </NameCell>
            ),
            issuer: (
              <code className="font-mono text-xs text-muted-foreground">
                {d.issuer}
              </code>
            ),
            audiences: (
              <code className="font-mono text-xs text-muted-foreground">
                {d.audiences.join(" ")}
              </code>
            ),
            actions: writable ? (
              <ActionForm
                action={deleteDirectory.bind(null, tenant, d.id)}
                submit={t("common.delete")}
                confirm={t("directories.deleteConfirm")}
                icon={<Trash2Icon />}
                variant="destructive"
              />
            ) : null,
          },
        }))}
        cards={rows.map((d) => (
          <ResourceCard
            key={d.id}
            icon={ShieldCheckIcon}
            title={d.name}
            status={opaque(d)}
            meta={<span className="font-mono text-xs">{d.issuer}</span>}
            footer={d.audiences.join(" ")}
          />
        ))}
        footer={<Pager page={page} total={total} params={state} />}
      />
    </>
  )
}
