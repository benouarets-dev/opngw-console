import { UsersRoundIcon } from "lucide-react"

import { CreateDialog } from "@/components/page/create-dialog"
import { CheckboxField, TextField } from "@/components/page/fields"
import { PageHeader } from "@/components/page/page-header"
import { ResourceCard, ResourceGrid } from "@/components/page/resource-grid"
import { EmptyState } from "@/components/page/empty-state"
import { StatusBadge } from "@/components/page/status-badge"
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
      <PageHeader title={t("realms.title")} description={t("realms.hint")}>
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
              description={t("realms.domainHint")}
              required
              placeholder="id.example.com"
              className="font-mono"
            />
            <CheckboxField
              name="passwords"
              label={t("realms.passwords")}
              defaultChecked
            />
          </CreateDialog>
        )}
      </PageHeader>
      {realms.length === 0 ? (
        <EmptyState icon={UsersRoundIcon} title={t("realms.empty")} />
      ) : (
        <ResourceGrid>
          {realms.map((realm) => (
            <ResourceCard
              key={realm.id}
              href={`/t/${tenant}/realms/${realm.id}`}
              icon={UsersRoundIcon}
              title={realm.name}
              meta={<span className="font-mono text-xs">{realm.domain}</span>}
              status={
                realm.domain_verified_at ? (
                  <StatusBadge tone="success">
                    {t("domains.verified")}
                  </StatusBadge>
                ) : (
                  <StatusBadge tone="warning">
                    {t("domains.pending")}
                  </StatusBadge>
                )
              }
            />
          ))}
        </ResourceGrid>
      )}
    </>
  )
}
