import { GitBranchIcon, Trash2Icon } from "lucide-react"

import { ActionForm } from "@/components/page/action-form"
import { DataTable } from "@/components/page/data-table"
import { PageHeader } from "@/components/page/page-header"
import { SectionCard } from "@/components/page/section-card"
import { Button } from "@/components/ui/button"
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
      <PageHeader title={t("github.title")} description={t("github.hint")}>
        {writable && connection.install_url && (
          <Button
            nativeButton={false}
            render={<a href={connection.install_url} />}
          >
            <GitBranchIcon data-icon="inline-start" />
            {t("github.install")}
          </Button>
        )}
      </PageHeader>
      {!connection.install_url && (
        <p className="text-sm text-muted-foreground">
          {t("github.notConfigured")}
        </p>
      )}
      {pending && writable && (
        <ActionForm
          title={t("github.confirm")}
          description={t("github.confirmHint", {
            installation: pending.installation,
          })}
          action={bindInstallation.bind(
            null,
            tenant,
            pending.installation,
            pending.code
          )}
          submit={t("github.connect")}
        />
      )}
      <SectionCard
        title={t("github.installations")}
        description={t("github.installationsHint")}
        flush
      >
        <DataTable
          bare
          id="github-installations"
          columns={[
            { id: "account", header: t("github.account"), sortable: true },
            {
              id: "connected",
              header: t("github.connectedAt"),
              sortable: true,
            },
            { id: "actions", header: "", align: "right", className: "w-0" },
          ]}
          empty={t("github.none")}
          rows={connection.installations.map((i) => ({
            id: String(i.installation_id),
            sortValues: { account: i.account, connected: i.created_at },
            cells: {
              account: <span className="font-medium">{i.account}</span>,
              connected: date.format(new Date(i.created_at)),
              actions: writable ? (
                <ActionForm
                  action={unbindInstallation.bind(
                    null,
                    tenant,
                    i.installation_id
                  )}
                  submit={t("github.disconnect")}
                  confirm={t("github.disconnectConfirm")}
                  icon={<Trash2Icon />}
                />
              ) : null,
            },
          }))}
        />
      </SectionCard>
    </>
  )
}
