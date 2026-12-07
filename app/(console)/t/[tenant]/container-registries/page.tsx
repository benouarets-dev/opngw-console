import { ContainerIcon, PencilIcon, Trash2Icon } from "lucide-react"
import type { Metadata } from "next"
import Link from "next/link"

import { ActionForm } from "@/components/app/action-form"
import { NameCell } from "@/components/app/name-cell"
import { NewButton } from "@/components/app/new-button"
import { ResourceList } from "@/components/app/resource-list"
import { PageHeader } from "@/components/opngw/page-header"
import { Button } from "@/components/ui/button"
import { load } from "@/lib/control"
import { getLocale, getT } from "@/lib/i18n/server"
import { canWrite, getTenant } from "@/lib/session"
import type { ContainerRegistry } from "@/lib/types"

import { deleteRegistry } from "./actions"

export async function generateMetadata(): Promise<Metadata> {
  const t = await getT()
  return { title: t("containerRegistries.title") }
}

/**
 * External container registries of the tenant (opngw ADR-0167): builds push to them
 * (`build.registry` in the manifest) and runners pull with the same login. The password is
 * write-only: it can be replaced, never shown.
 */
export default async function ContainerRegistriesPage({
  params,
}: {
  params: Promise<{ tenant: string }>
}) {
  const { tenant } = await params
  const [{ entry }, t, locale, registries] = await Promise.all([
    getTenant(tenant),
    getT(),
    getLocale(),
    load<ContainerRegistry[]>(`/tenants/${tenant}/container-registries`),
  ])
  const writable = canWrite(entry)
  const date = new Intl.DateTimeFormat(locale, { dateStyle: "medium" })
  const base = `/t/${tenant}/container-registries`
  const add = writable && (
    <NewButton href={`${base}/new`}>{t("containerRegistries.new")}</NewButton>
  )
  return (
    <>
      <PageHeader
        title={t("containerRegistries.title")}
        description={t("containerRegistries.hint")}
      >
        {add}
      </PageHeader>
      <ResourceList
        id="container-registries"
        columns={[
          { id: "name", header: t("common.name") },
          { id: "host", header: t("containerRegistries.host") },
          { id: "username", header: t("containerRegistries.username") },
          { id: "changed", header: t("containerRegistries.changed") },
          { id: "actions", header: "", align: "right", className: "w-0" },
        ]}
        empty={t("containerRegistries.empty")}
        emptyIcon={ContainerIcon}
        emptyAction={add}
        rows={registries.map((r) => ({
          id: r.id,
          cells: {
            name: <NameCell icon={ContainerIcon}>{r.name}</NameCell>,
            host: <code className="font-mono text-xs">{r.host}</code>,
            username: <code className="font-mono text-xs">{r.username}</code>,
            changed: (
              <span className="whitespace-nowrap">
                {date.format(new Date(r.updated_at))}
              </span>
            ),
            actions: writable ? (
              <div className="flex items-center justify-end gap-1">
                <Button
                  variant="ghost"
                  size="sm"
                  nativeButton={false}
                  render={
                    <Link
                      href={`${base}/new?${new URLSearchParams({ id: r.id })}`}
                    />
                  }
                >
                  <PencilIcon data-icon="inline-start" />
                  {t("containerRegistries.replace")}
                </Button>
                <ActionForm
                  action={deleteRegistry.bind(null, tenant, r.id)}
                  submit={t("containerRegistries.delete")}
                  confirm={t("containerRegistries.deleteConfirm")}
                  icon={<Trash2Icon />}
                  variant="destructive"
                />
              </div>
            ) : null,
          },
        }))}
      />
    </>
  )
}
