import { ShieldCheckIcon, Trash2Icon } from "lucide-react"

import { ActionForm } from "@/components/action-form"
import { PagedTable } from "@/components/paged-table"
import { SearchBar } from "@/components/search-bar"
import { CreateDialog } from "@/components/create-dialog"
import { TextField } from "@/components/field"
import { FieldDescription, FieldLegend, FieldSet } from "@/components/ui/field"
import { PageHeader } from "@/components/page-header"
import { Badge } from "@/components/ui/badge"
import { load } from "@/lib/control"
import { matches } from "@/lib/search"
import { getT } from "@/lib/i18n/server"
import { canWrite, getTenant } from "@/lib/session"
import type { Directory } from "@/lib/types"

import { createDirectory, deleteDirectory } from "../actions"

export default async function DirectoriesPage({
  params,
  searchParams,
}: {
  params: Promise<{ tenant: string }>
  searchParams: Promise<{ q?: string; page?: string }>
}) {
  const [{ tenant }, { q, page }] = await Promise.all([params, searchParams])
  const { entry } = await getTenant(tenant)
  const t = await getT()
  const directories = await load<Directory[]>(`/tenants/${tenant}/directories`)
  const writable = canWrite(entry)
  return (
    <>
      <PageHeader
        icon={ShieldCheckIcon}
        title={t("directories.title")}
        description={t("directories.hint")}
      >
        {writable && (
          <CreateDialog
            trigger={t("directories.new")}
            title={t("directories.new")}
            action={createDirectory.bind(null, tenant)}
            submit={t("common.create")}
          >
            <TextField
              name="name"
              label={t("common.name")}
              required
              maxLength={100}
              placeholder="corporate-idp"
            />
            <TextField
              name="issuer"
              label={t("directories.issuer")}
              required
              placeholder="https://login.example.com/"
            />
            <TextField
              name="jwks_uri"
              type="url"
              label={t("directories.jwksUri")}
              required
              placeholder="https://login.example.com/.well-known/jwks.json"
            />
            <TextField
              name="audiences"
              label={t("directories.audiences")}
              hint={t("directories.audiencesHint")}
              required
              placeholder="api://orders"
            />
            <FieldSet className="rounded-lg border p-4">
              <FieldLegend>{t("directories.introspection")}</FieldLegend>
              <FieldDescription>
                {t("directories.introspectionHint")}
              </FieldDescription>
              <TextField
                name="introspection_endpoint"
                type="url"
                label={t("directories.introspectionEndpoint")}
                placeholder="https://login.example.com/oauth2/introspect"
              />
              <TextField
                name="introspection_client_id"
                label={t("directories.introspectionClient")}
              />
              <TextField
                name="introspection_secret"
                type="password"
                autoComplete="off"
                label={t("directories.introspectionSecret")}
              />
            </FieldSet>
          </CreateDialog>
        )}
      </PageHeader>
      <SearchBar
        placeholder={t("search.table")}
        value={q}
        reload={t("search.reload")}
      />
      <PagedTable
        paged={{ page, params: { q } }}
        columns={[
          t("common.name"),
          t("directories.issuer"),
          t("directories.audiences"),
          "",
        ]}
        empty={t("directories.empty")}
        rows={directories
          .filter((d) => matches(q, d.name, d.issuer))
          .map((d) => [
            <span key="n" className="flex items-center gap-2 font-medium">
              {d.name}
              {d.introspection && (
                <Badge variant="secondary">{t("directories.opaque")}</Badge>
              )}
            </span>,
            <code key="i" className="text-xs">
              {d.issuer}
            </code>,
            <code key="a" className="text-xs">
              {d.audiences.join(" ")}
            </code>,
            writable ? (
              <ActionForm
                key="d"
                action={deleteDirectory.bind(null, tenant, d.id)}
                submit={t("common.delete")}
                icon={<Trash2Icon />}
              />
            ) : null,
          ])}
      />
    </>
  )
}
