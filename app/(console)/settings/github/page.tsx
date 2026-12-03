import { BuildingIcon, GitBranchIcon, Trash2Icon, UserIcon } from "lucide-react"
import type { Metadata } from "next"

import { ActionForm } from "@/components/page/action-form"
import { DataTable } from "@/components/page/data-table"
import { SelectField } from "@/components/page/fields"
import { NameCell } from "@/components/page/name-cell"
import { PageHeader } from "@/components/page/page-header"
import { SectionCard } from "@/components/page/section-card"
import { Button } from "@/components/ui/button"
import { load } from "@/lib/control"
import { getLocale, getT } from "@/lib/i18n/server"
import { getMe } from "@/lib/session"
import type { GitHubOwnerConnection } from "@/lib/types"

import { bindInstallation, unbindInstallation } from "./actions"

export async function generateMetadata(): Promise<Metadata> {
  const t = await getT()
  return { title: t("github.title") }
}

/**
 * GitHub connections (ADR-0084): the person's own installations, usable in every tenant they work
 * in, and one section per organization, whose installations every tenant of it uses. Owners and
 * admins change an organization's; other members read them. After installing the app on GitHub,
 * the setup callback lands here with the installation and an OAuth code to confirm.
 */
export default async function GitHubSettings({
  searchParams,
}: {
  searchParams: Promise<{
    installation?: string
    code?: string
    target?: string
  }>
}) {
  const [me, t, locale, query] = await Promise.all([
    getMe(),
    getT(),
    getLocale(),
    searchParams,
  ])
  // Organization members read the organization's connections; tenant-only members do not.
  const organizations = me.organizations.filter((o) => o.role !== null)
  const [personal, ...connections] = await Promise.all([
    load<GitHubOwnerConnection>("/me/github"),
    ...organizations.map((o) =>
      load<GitHubOwnerConnection>(`/organizations/${o.organization.id}/github`)
    ),
  ])
  const date = new Intl.DateTimeFormat(locale, { dateStyle: "medium" })
  const targets = [
    { value: "user", label: t("github.targetPersonal") },
    ...organizations
      .filter((_, i) => connections[i].can_manage)
      .map((o) => ({
        value: `organization:${o.organization.id}`,
        label: o.organization.name,
      })),
  ]
  const pending =
    query.installation && query.code && /^\d{1,20}$/.test(query.installation)
      ? { installation: query.installation, code: query.code }
      : null
  const target = targets.some((x) => x.value === query.target)
    ? query.target
    : "user"

  const installButton = (url: string | null, can: boolean) =>
    url && can ? (
      <Button size="sm" nativeButton={false} render={<a href={url} />}>
        <GitBranchIcon data-icon="inline-start" />
        {t("github.install")}
      </Button>
    ) : undefined

  const table = (
    id: string,
    owner: string,
    connection: GitHubOwnerConnection
  ) => (
    <DataTable
      bare
      id={id}
      columns={[
        { id: "account", header: t("github.account"), sortable: true },
        { id: "sources", header: t("github.sources"), sortable: true },
        { id: "connected", header: t("github.connectedAt"), sortable: true },
        { id: "actions", header: "", align: "right", className: "w-0" },
      ]}
      empty={t("github.none")}
      rows={connection.installations.map((i) => ({
        id: String(i.installation_id),
        sortValues: {
          account: i.account,
          sources: i.sources,
          connected: i.created_at,
        },
        cells: {
          account: <NameCell icon={GitBranchIcon}>{i.account}</NameCell>,
          sources: String(i.sources),
          connected: date.format(new Date(i.created_at)),
          actions: connection.can_manage ? (
            <ActionForm
              action={unbindInstallation.bind(
                null,
                owner,
                i.installation_id,
                i.sources > 0
              )}
              submit={t("github.disconnect")}
              confirm={
                i.sources > 0
                  ? t("github.disconnectInUse", { count: String(i.sources) })
                  : t("github.disconnectConfirm")
              }
              icon={<Trash2Icon />}
            />
          ) : null,
        },
      }))}
    />
  )

  return (
    <div className="flex max-w-5xl flex-col gap-8">
      <PageHeader title={t("github.title")} description={t("github.hint")} />
      {!personal.install_url && (
        <p className="text-sm text-muted-foreground">
          {t("github.notConfigured")}
        </p>
      )}
      {pending && (
        <ActionForm
          title={t("github.confirm")}
          description={t("github.confirmHint", {
            installation: pending.installation,
          })}
          action={bindInstallation.bind(
            null,
            pending.installation,
            pending.code
          )}
          submit={t("github.connect")}
        >
          <SelectField
            name="target"
            label={t("github.target")}
            description={t("github.targetHint")}
            required
            defaultValue={target}
            options={targets}
          />
        </ActionForm>
      )}
      <SectionCard
        title={
          <span className="flex items-center gap-2">
            <UserIcon className="size-4 text-muted-foreground" />
            {t("github.personal")}
          </span>
        }
        description={t("github.personalHint")}
        action={installButton(personal.install_url, personal.can_manage)}
        flush
      >
        {table("github-personal", "user", personal)}
      </SectionCard>
      {organizations.map((o, i) => (
        <SectionCard
          key={o.organization.id}
          title={
            <span className="flex items-center gap-2">
              <BuildingIcon className="size-4 text-muted-foreground" />
              {o.organization.name}
            </span>
          }
          description={
            connections[i].can_manage
              ? t("github.organizationHint")
              : t("github.organizationReadOnly")
          }
          action={installButton(
            connections[i].install_url,
            connections[i].can_manage
          )}
          flush
        >
          {table(
            `github-${o.organization.id}`,
            `organization:${o.organization.id}`,
            connections[i]
          )}
        </SectionCard>
      ))}
    </div>
  )
}
