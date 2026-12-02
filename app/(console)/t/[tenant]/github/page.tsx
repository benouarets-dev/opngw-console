import { GitBranchIcon, Trash2Icon } from "lucide-react"

import { ActionForm } from "@/components/action-form"
import { DataTable } from "@/components/data-table"
import { PageHeader } from "@/components/page-header"
import { SettingsSection } from "@/components/settings-list"
import { buttonVariants } from "@/components/ui/button"
import { load } from "@/lib/control"
import { getLocale, getT } from "@/lib/i18n/server"
import { canWrite, getTenant } from "@/lib/session"
import type { GitHubConnection } from "@/lib/types"

import { bindInstallation, unbindInstallation } from "./actions"

/** GitHub for the tenant: install the app, confirm an installation, see the connected accounts. */
export default async function GitHubPage({
  params,
  searchParams,
}: {
  params: Promise<{ tenant: string }>
  searchParams: Promise<{ installation?: string; code?: string }>
}) {
  const [{ tenant }, query] = await Promise.all([params, searchParams])
  const { entry } = await getTenant(tenant)
  const [t, locale, connection] = await Promise.all([
    getT(),
    getLocale(),
    load<GitHubConnection>(`/tenants/${tenant}/github`),
  ])
  const date = new Intl.DateTimeFormat(locale, { dateStyle: "medium" })
  const writable = canWrite(entry)
  const pending =
    query.installation && query.code && /^\d+$/.test(query.installation)
      ? { installation: query.installation, code: query.code }
      : null
  return (
    <>
      <PageHeader
        icon={GitBranchIcon}
        title={t("github.title")}
        description={t("github.hint")}
      >
        {writable && connection.install_url && (
          <a href={connection.install_url} className={buttonVariants()}>
            {t("github.install")}
          </a>
        )}
      </PageHeader>
      <div className="flex flex-col gap-8">
        {!connection.install_url && (
          <p className="text-sm text-kumo-subtle">
            {t("github.notConfigured")}
          </p>
        )}
        {pending && writable && (
          <SettingsSection
            title={t("github.confirm")}
            description={t("github.confirmHint", {
              installation: pending.installation,
            })}
          >
            <ActionForm
              action={bindInstallation.bind(
                null,
                tenant,
                pending.installation,
                pending.code
              )}
              submit={t("github.connect")}
            />
          </SettingsSection>
        )}
        <SettingsSection
          title={t("github.installations")}
          description={t("github.installationsHint")}
        >
          <DataTable
            columns={[t("github.account"), t("github.connectedAt"), ""]}
            empty={t("github.none")}
            rows={connection.installations.map((i) => [
              <span key="a" className="font-medium">
                {i.account}
              </span>,
              date.format(new Date(i.created_at)),
              writable ? (
                <ActionForm
                  key="d"
                  action={unbindInstallation.bind(
                    null,
                    tenant,
                    i.installation_id
                  )}
                  submit={t("github.disconnect")}
                  confirm={t("github.disconnectConfirm")}
                  icon={<Trash2Icon />}
                  size="sm"
                  variant="outline"
                />
              ) : null,
            ])}
          />
        </SettingsSection>
      </div>
    </>
  )
}
