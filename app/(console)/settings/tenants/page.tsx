import { MapPinIcon } from "lucide-react"
import type { Metadata } from "next"
import Link from "next/link"

import { CreateDialog } from "@/components/page/create-dialog"
import {
  TenantExport,
  TenantImport,
} from "@/components/settings/tenant-transfer"
import { Alert, AlertDescription } from "@/components/ui/alert"
import { DataTable } from "@/components/page/data-table"
import {
  OrganizationField,
  SelectField,
  TextField,
} from "@/components/page/fields"
import { PageHeader } from "@/components/page/page-header"
import { SectionCard } from "@/components/page/section-card"
import { Badge } from "@/components/ui/badge"
import { getT } from "@/lib/i18n/server"
import { load } from "@/lib/control"
import { getMe } from "@/lib/session"

import { createTenant, setTenantRegion } from "../actions"

export const metadata: Metadata = { title: "Tenants" }

const TRANSFER_ERRORS = {
  busy: "transfer.busy",
  passphrase: "transfer.wrongPassphrase",
  failed: "transfer.failed",
} as const

export default async function TenantSettings({
  searchParams,
}: {
  searchParams: Promise<{ transfer?: string }>
}) {
  const { transfer } = await searchParams
  const [me, t, regions] = await Promise.all([
    getMe(),
    getT(),
    load<string[]>("/regions"),
  ])
  const managed = me.organizations
    .filter((o) => o.role === "owner" || o.role === "admin")
    .map((o) => o.organization)
  const transferError =
    transfer && transfer in TRANSFER_ERRORS
      ? t(TRANSFER_ERRORS[transfer as keyof typeof TRANSFER_ERRORS])
      : null
  return (
    <div className="flex max-w-5xl flex-col gap-8">
      <PageHeader
        title={t("settings.tenants")}
        description={t("settings.tenantsHint")}
      >
        {managed.length > 0 && (
          <TenantImport
            organizations={managed.map((o) => ({ id: o.id, name: o.name }))}
          />
        )}
        {managed.length > 0 && (
          <CreateDialog
            trigger={t("settings.newTenant")}
            title={t("settings.newTenant")}
            action={createTenant}
            submit={t("common.create")}
          >
            <OrganizationField
              label={t("settings.organization")}
              organizations={managed}
            />
            <TextField
              name="name"
              label={t("common.name")}
              required
              maxLength={100}
            />
            <TextField
              name="slug"
              label={t("settings.slug")}
              required
              pattern="[a-z0-9-]{1,63}"
            />
          </CreateDialog>
        )}
      </PageHeader>
      {transferError && (
        <Alert variant="destructive" className="mb-4">
          <AlertDescription>{transferError}</AlertDescription>
        </Alert>
      )}
      {me.organizations.map((o) => (
        <SectionCard key={o.organization.id} title={o.organization.name} flush>
          <DataTable
            bare
            columns={[
              t("common.name"),
              t("settings.slug"),
              t("common.role"),
              t("region.title"),
              "",
            ]}
            empty="–"
            rows={o.tenants.map((e) => [
              <Link
                key="n"
                href={`/t/${e.tenant.id}`}
                className="font-medium underline-offset-4 hover:underline"
              >
                {e.tenant.name}
              </Link>,
              <code key="s">{e.tenant.slug}</code>,
              <Badge key="r" variant="secondary">
                {e.role ? t(`roles.tenant.${e.role}`) : "–"}
              </Badge>,
              e.tenant.region ? (
                <Badge key="g" variant="outline">
                  {e.tenant.region}
                </Badge>
              ) : (
                <span key="g" className="text-muted-foreground">
                  {t("region.none")}
                </span>
              ),
              o.role === "owner" || o.role === "admin" ? (
                <div key="x" className="flex justify-end gap-1">
                  {!e.tenant.region && regions.length > 0 && (
                    <CreateDialog
                      icon={<MapPinIcon />}
                      iconOnly
                      trigger={t("region.pin")}
                      title={`${t("region.pin")}: ${e.tenant.name}`}
                      description={t("region.pinHint")}
                      action={setTenantRegion.bind(
                        null,
                        o.organization.id,
                        e.tenant.id
                      )}
                      submit={t("region.pinSubmit")}
                    >
                      <SelectField
                        id={`region-${e.tenant.id}`}
                        name="region"
                        label={t("region.title")}
                        required
                      >
                        {regions.map((r) => (
                          <option key={r} value={r}>
                            {r}
                          </option>
                        ))}
                      </SelectField>
                    </CreateDialog>
                  )}
                  <TenantExport tenant={e.tenant.id} name={e.tenant.name} />
                </div>
              ) : null,
            ])}
          />
        </SectionCard>
      ))}
    </div>
  )
}
