import { MailIcon, Trash2Icon, UserIcon } from "lucide-react"
import Link from "next/link"
import { notFound } from "next/navigation"

import { ActionForm } from "@/components/app/action-form"
import { CopyValue } from "@/components/app/copy-button"
import { NameCell } from "@/components/app/name-cell"
import { NewButton } from "@/components/app/new-button"
import { DataTable } from "@/components/app/data-table"
import { CheckboxField, TextField } from "@/components/page/fields"
import { PageHeader } from "@/components/opngw/page-header"
import { Pager } from "@/components/app/pager"
import { RowActions } from "@/components/app/row-actions"
import { RoleFields } from "@/components/realms/realm-fields"
import { SearchField } from "@/components/opngw/search-field"
import { DangerZone } from "@/components/opngw/danger-zone"
import { SectionCard } from "@/components/app/section-card"
import { Badge } from "@/components/ui/badge"
import { buttonVariants } from "@/components/ui/button"
import { ApiError, control, load } from "@/lib/control"
import { getLocale, getT } from "@/lib/i18n/server"
import { PAGE_SIZE, pageOf } from "@/lib/paging"
import { getTenant } from "@/lib/session"
import type {
  Realm,
  RealmInvitation,
  RealmMember,
  RealmOrganization,
  RealmRole,
} from "@/lib/types"

import {
  deleteOrganization,
  removeMember,
  setMember,
  updateOrganization,
  withdrawInvitation,
} from "../../../actions"

/** An organization of a user directory: members, invitations, settings. */
export default async function OrganizationPage({
  params,
  searchParams,
}: {
  params: Promise<{ tenant: string; realm: string; organization: string }>
  searchParams: Promise<{ q?: string; page?: string }>
}) {
  const [{ tenant, realm: realmId, organization: id }, query] =
    await Promise.all([params, searchParams])
  const { entry } = await getTenant(tenant)
  if (entry.role !== "admin") notFound()
  const base = `/tenants/${tenant}/realms/${realmId}`
  const page = pageOf(query.page)
  const search = new URLSearchParams({
    q: query.q ?? "",
    offset: String((page - 1) * PAGE_SIZE),
    limit: String(PAGE_SIZE),
  })
  let organization: RealmOrganization
  try {
    organization = await control<RealmOrganization>(
      `${base}/organizations/${id}`
    )
  } catch (error) {
    if (error instanceof ApiError && error.status === 404) notFound()
    throw error
  }
  const [t, locale, realm, allRoles, list, allInvitations] = await Promise.all([
    getT(),
    getLocale(),
    load<Realm>(base),
    load<RealmRole[]>(`${base}/roles`),
    load<{ members: RealmMember[]; total: number }>(
      `${base}/organizations/${id}/members?${search}`
    ),
    load<RealmInvitation[]>(`${base}/invitations`),
  ])
  const roles = allRoles.filter((r) => r.kind === "organization")
  const invitations = allInvitations.filter((i) => i.organization_id === id)
  const names = (ids: string[]) =>
    ids
      .map((r) => roles.find((x) => x.id === r)?.name)
      .filter(Boolean)
      .join(", ") || "–"
  const date = new Intl.DateTimeFormat(locale, { dateStyle: "medium" })
  const invite = (
    <NewButton
      href={`/t/${tenant}/realms/${realmId}/organizations/${id}/invitations/new`}
    >
      {t("realms.invite")}
    </NewButton>
  )
  return (
    <>
      <PageHeader
        title={organization.name}
        description={realm.name}
        badge={
          organization.disabled_at && (
            <Badge variant="destructive">{t("realms.people.disabled")}</Badge>
          )
        }
        meta={
          <CopyValue value={organization.id} label={t("realms.org.copyId")} />
        }
      >
        <Link
          href={`/t/${tenant}/realms/${realmId}/organizations/${id}/sso`}
          className={buttonVariants({ variant: "outline" })}
        >
          {t("realmSso.title")}
        </Link>
        {invite}
      </PageHeader>
      <DataTable
        toolbar={
          <SearchField
            placeholder={t("realms.people.search")}
            value={query.q}
          />
        }
        id="realm-org-members"
        // The API has no sort: these headers sort only the loaded page in the browser.
        columns={[
          { id: "name", header: t("common.name"), sortable: true },
          { id: "roles", header: t("realms.tab.roles") },
          { id: "actions", header: "", align: "right", className: "w-0" },
        ]}
        empty={t("realms.org.noMembers")}
        emptyIcon={UserIcon}
        emptyAction={invite}
        rows={list.members.map((m) => ({
          id: m.user_id,
          sortValues: { name: m.display_name },
          cells: {
            name: (
              <NameCell icon={UserIcon} description={m.email}>
                {m.display_name}
              </NameCell>
            ),
            roles: names(m.roles),
            actions: (
              <RowActions
                label={m.display_name}
                actions={[
                  {
                    kind: "form",
                    label: t("realms.tab.roles"),
                    title: m.display_name,
                    action: setMember.bind(
                      null,
                      tenant,
                      realm.id,
                      id,
                      m.user_id
                    ),
                    submit: t("common.save"),
                    fields: (
                      <RoleFields
                        roles={roles}
                        chosen={m.roles}
                        id={m.user_id}
                      />
                    ),
                  },
                  {
                    label: t("realms.org.removeMember"),
                    action: removeMember.bind(
                      null,
                      tenant,
                      realm.id,
                      id,
                      m.user_id
                    ),
                    confirm: t("realms.org.removeConfirm"),
                    destructive: true,
                  },
                ]}
              />
            ),
          },
        }))}
      />
      <Pager page={page} total={list.total} params={{ q: query.q }} />
      <SectionCard title={t("realms.tab.invitations")} flush>
        <DataTable
          bare
          id="realm-org-invitations"
          columns={[
            { id: "email", header: t("common.email"), sortable: true },
            { id: "roles", header: t("realms.tab.roles") },
            {
              id: "expires",
              header: t("realms.inviteExpires"),
              sortable: true,
            },
            { id: "actions", header: "", align: "right", className: "w-0" },
          ]}
          empty={t("realms.inviteEmpty")}
          emptyIcon={MailIcon}
          rows={invitations.map((i) => ({
            id: i.email,
            sortValues: { email: i.email, expires: i.expires_at },
            cells: {
              email: <NameCell icon={MailIcon}>{i.email}</NameCell>,
              roles: names(i.roles),
              expires: date.format(new Date(i.expires_at)),
              actions: (
                <ActionForm
                  action={withdrawInvitation.bind(
                    null,
                    tenant,
                    realm.id,
                    i.email,
                    id
                  )}
                  submit={t("realms.inviteWithdraw")}
                  confirm={t("realms.inviteWithdrawConfirm")}
                  variant="destructive"
                  icon={<Trash2Icon />}
                />
              ),
            },
          }))}
        />
      </SectionCard>
      <ActionForm
        title={t("realms.settings")}
        action={updateOrganization.bind(null, tenant, realm.id, id)}
        submit={t("common.save")}
      >
        <TextField
          name="name"
          label={t("common.name")}
          required
          maxLength={100}
          defaultValue={organization.name}
        />
        <CheckboxField
          name="disabled"
          label={t("realms.org.disabled")}
          description={t("realms.org.disabledHint")}
          defaultChecked={organization.disabled_at !== null}
        />
      </ActionForm>
      <DangerZone
        title={t("realms.org.delete")}
        rows={[
          {
            title: t("realms.org.delete"),
            description: t("realms.org.deleteHint"),
            action: (
              <ActionForm
                action={deleteOrganization.bind(null, tenant, realm.id, id)}
                submit={t("realms.org.delete")}
                confirm={t("realms.org.deleteHint")}
                variant="destructive"
                success={false}
              />
            ),
          },
        ]}
      />
    </>
  )
}
