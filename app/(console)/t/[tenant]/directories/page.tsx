import { ShieldCheckIcon, Trash2Icon } from "lucide-react"

import { ActionForm } from "@/components/page/action-form"
import { NewButton } from "@/components/page/new-button"
import { SearchField } from "@/components/page/data-table"
import { PageHeader } from "@/components/page/page-header"
import { PagedTable } from "@/components/page/paged-table"
import { Badge } from "@/components/ui/badge"
import { load } from "@/lib/control"
import { getT } from "@/lib/i18n/server"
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
  searchParams: Promise<{ q?: string; page?: string; sort?: string }>
}) {
  const [{ tenant }, { q, page, sort }] = await Promise.all([
    params,
    searchParams,
  ])
  const { entry } = await getTenant(tenant)
  const t = await getT()
  const directories = await load<Directory[]>(`/tenants/${tenant}/directories`)
  const writable = canWrite(entry)
  return (
    <>
      <PageHeader
        title={t("directories.title")}
        description={t("directories.hint")}
      >
        {writable && (
          <NewButton href={`/t/${tenant}/directories/new`}>
            {t("directories.new")}
          </NewButton>
        )}
      </PageHeader>
      <PagedTable
        page={page}
        params={{ q }}
        id="directories"
        sort={{ value: sort }}
        toolbar={<SearchField placeholder={t("search.table")} value={q} />}
        columns={[
          { id: "name", header: t("common.name"), sortable: true },
          { id: "issuer", header: t("directories.issuer"), sortable: true },
          { id: "audiences", header: t("directories.audiences") },
          { id: "actions", header: "", align: "right", className: "w-0" },
        ]}
        empty={t("directories.empty")}
        emptyIcon={ShieldCheckIcon}
        rows={directories
          .filter((d) => matches(q, d.name, d.issuer))
          .map((d) => ({
            id: d.id,
            sortValues: { name: d.name, issuer: d.issuer },
            cells: {
              name: (
                <span className="flex items-center gap-2 font-medium">
                  {d.name}
                  {d.introspection && (
                    <Badge variant="secondary">{t("directories.opaque")}</Badge>
                  )}
                </span>
              ),
              issuer: <code className="font-mono text-xs">{d.issuer}</code>,
              audiences: (
                <code className="font-mono text-xs">
                  {d.audiences.join(" ")}
                </code>
              ),
              actions: writable ? (
                <ActionForm
                  action={deleteDirectory.bind(null, tenant, d.id)}
                  submit={t("common.delete")}
                  icon={<Trash2Icon />}
                />
              ) : null,
            },
          }))}
      />
    </>
  )
}
