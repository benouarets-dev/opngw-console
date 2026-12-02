import { TagsIcon, Trash2Icon } from "lucide-react"
import { notFound } from "next/navigation"

import { ActionForm } from "@/components/action-form"
import { CopyId } from "@/components/copy-id"
import { CreateDialog } from "@/components/create-dialog"
import { DataTable } from "@/components/data-table"
import { CheckboxField, TextField } from "@/components/field"
import { PageHeader } from "@/components/page-header"
import { Pager } from "@/components/pager"
import { MailFields, RoleFields } from "@/components/realm-fields"
import { SearchBar } from "@/components/search-bar"
import { SettingsPanel, SettingsSection } from "@/components/settings-list"
import { Badge } from "@/components/ui/badge"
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
  inviteToRealm,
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
  return (
    <>
      <PageHeader title={organization.name} description={realm.name}>
        <CopyId value={organization.id} label={t("realms.org.copyId")} />
        {organization.disabled_at && (
          <Badge variant="destructive">{t("realms.people.disabled")}</Badge>
        )}
        <CreateDialog
          trigger={t("realms.invite")}
          title={t("realms.invite")}
          description={t(
            realm.mail ? "realms.inviteMailHint" : "realms.inviteHint"
          )}
          action={inviteToRealm.bind(null, tenant, realm.id, id)}
          submit={t("realms.invite")}
        >
          <TextField
            id="invite-email"
            name="email"
            type="email"
            label={t("common.email")}
            required
          />
          <RoleFields roles={roles} id="invite" />
          <MailFields realm={realm} id="invite" />
        </CreateDialog>
      </PageHeader>
      <SearchBar
        placeholder={t("realms.people.search")}
        value={query.q}
        reload={t("search.reload")}
      />
      <DataTable
        columns={[
          t("common.name"),
          t("common.email"),
          t("realms.tab.roles"),
          "",
        ]}
        empty={t("realms.org.noMembers")}
        rows={list.members.map((m) => [
          <span key="n" className="font-medium">
            {m.display_name}
          </span>,
          m.email,
          names(m.roles),
          <div key="x" className="flex justify-end gap-1">
            <CreateDialog
              icon={<TagsIcon />}
              trigger={t("realms.tab.roles")}
              title={m.display_name}
              action={setMember.bind(null, tenant, realm.id, id, m.user_id)}
              submit={t("common.save")}
            >
              <RoleFields roles={roles} chosen={m.roles} id={m.user_id} />
            </CreateDialog>
            <ActionForm
              action={removeMember.bind(null, tenant, realm.id, id, m.user_id)}
              submit={t("realms.org.removeMember")}
              confirm={t("realms.org.removeConfirm")}
              icon={<Trash2Icon />}
            />
          </div>,
        ])}
      />
      <Pager page={page} total={list.total} params={{ q: query.q }} />
      <SettingsSection title={t("realms.tab.invitations")}>
        <DataTable
          columns={[
            t("common.email"),
            t("realms.tab.roles"),
            t("realms.inviteExpires"),
            "",
          ]}
          empty={t("realms.inviteEmpty")}
          rows={invitations.map((i) => [
            i.email,
            names(i.roles),
            date.format(new Date(i.expires_at)),
            <div key="x" className="flex justify-end">
              <ActionForm
                action={withdrawInvitation.bind(
                  null,
                  tenant,
                  realm.id,
                  i.email,
                  id
                )}
                submit={t("realms.inviteWithdraw")}
                icon={<Trash2Icon />}
              />
            </div>,
          ])}
        />
      </SettingsSection>
      <SettingsSection title={t("realms.settings")}>
        <SettingsPanel>
          <ActionForm
            action={updateOrganization.bind(null, tenant, realm.id, id)}
            submit={t("common.save")}
            className="grid max-w-2xl gap-4"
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
              hint={t("realms.org.disabledHint")}
              defaultChecked={organization.disabled_at !== null}
            />
          </ActionForm>
        </SettingsPanel>
      </SettingsSection>
      <SettingsSection
        title={t("realms.org.delete")}
        description={t("realms.org.deleteHint")}
      >
        <SettingsPanel>
          <ActionForm
            action={deleteOrganization.bind(null, tenant, realm.id, id)}
            submit={t("realms.org.delete")}
            confirm={t("realms.org.deleteHint")}
            variant="destructive"
          />
        </SettingsPanel>
      </SettingsSection>
    </>
  )
}
