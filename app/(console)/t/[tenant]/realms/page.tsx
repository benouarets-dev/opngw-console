import { UsersRoundIcon } from "lucide-react"
import Link from "next/link"

import { CreateDialog } from "@/components/create-dialog"
import { DataTable } from "@/components/data-table"
import { CheckboxField, TextField } from "@/components/field"
import { PageHeader } from "@/components/page-header"
import { Badge } from "@/components/ui/badge"
import { load } from "@/lib/control"
import { getT } from "@/lib/i18n/server"
import { canWrite, getTenant } from "@/lib/session"
import type { Realm } from "@/lib/types"

import { createRealm } from "./actions"

/** User directories: people of the tenant's applications and their sign-in pages (ADR-0048). */
export default async function RealmsPage({
  params,
}: {
  params: Promise<{ tenant: string }>
}) {
  const { tenant } = await params
  const { entry } = await getTenant(tenant)
  const [t, realms] = await Promise.all([
    getT(),
    load<Realm[]>(`/tenants/${tenant}/realms`),
  ])
  return (
    <>
      <PageHeader
        icon={UsersRoundIcon}
        title={t("realms.title")}
        description={t("realms.hint")}
      >
        {canWrite(entry) && (
          <CreateDialog
            trigger={t("realms.new")}
            title={t("realms.new")}
            description={t("realms.newHint")}
            action={createRealm.bind(null, tenant)}
            submit={t("common.create")}
          >
            <TextField
              name="name"
              label={t("common.name")}
              required
              maxLength={100}
              placeholder="customers"
            />
            <TextField
              name="domain"
              label={t("realms.domain")}
              hint={t("realms.domainHint")}
              required
              placeholder="id.example.com"
            />
            <CheckboxField
              name="passwords"
              label={t("realms.passwords")}
              defaultChecked
            />
          </CreateDialog>
        )}
      </PageHeader>
      <DataTable
        columns={[t("common.name"), t("realms.domain"), t("domains.status")]}
        empty={t("realms.empty")}
        rows={realms.map((realm) => [
          <Link
            key="n"
            href={`/t/${tenant}/realms/${realm.id}`}
            className="font-medium underline-offset-4 hover:underline"
          >
            {realm.name}
          </Link>,
          <code key="d" className="text-xs">
            {realm.domain}
          </code>,
          realm.domain_verified_at ? (
            <Badge key="s" variant="secondary">
              {t("domains.verified")}
            </Badge>
          ) : (
            <Badge key="s" variant="outline">
              {t("domains.pending")}
            </Badge>
          ),
        ])}
      />
    </>
  )
}
