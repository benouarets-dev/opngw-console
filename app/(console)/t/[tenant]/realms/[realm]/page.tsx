import {
  AppWindowIcon,
  BadgeCheckIcon,
  Building2Icon,
  DownloadIcon,
  ExternalLinkIcon,
  MailIcon,
  ShieldIcon,
  Trash2Icon,
  UserIcon,
  UsersIcon,
} from "lucide-react"
import { notFound } from "next/navigation"

import { ActionForm } from "@/components/app/action-form"
import { BrandingForm } from "@/components/realms/branding-form"
import { CopyValue } from "@/components/app/copy-button"
import { NameCell } from "@/components/app/name-cell"
import { NewButton } from "@/components/app/new-button"
import { DataTable } from "@/components/app/data-table"
import {
  CheckboxField,
  SelectField,
  TextAreaField,
  TextField,
} from "@/components/page/fields"
import { PageHeader } from "@/components/opngw/page-header"
import { PagedTable } from "@/components/page/paged-table"
import { RowActions } from "@/components/app/row-actions"
import { Pager } from "@/components/app/pager"
import {
  ManagedActions,
  ManagedBadge,
  applicationNames,
} from "@/components/realms/managed"
import { MailFields, RoleFields } from "@/components/realms/realm-fields"
import { SearchField } from "@/components/opngw/search-field"
import { SectionCard } from "@/components/app/section-card"
import { Badge } from "@/components/ui/badge"
import { Button } from "@/components/ui/button"
import { DangerZone } from "@/components/opngw/danger-zone"
import { DetailList } from "@/components/opngw/detail-list"
import { LinkTabs } from "@/components/app/link-tabs"
import { ApiError, control, load } from "@/lib/control"
import { getLocale, getT } from "@/lib/i18n/server"
import { PAGE_SIZE, pageOf } from "@/lib/paging"
import { canWrite, getTenant } from "@/lib/session"
import type {
  Realm,
  RealmAttribute,
  RealmClient,
  RealmGroup,
  RealmInvitation,
  RealmOrganization,
  RealmProvider,
  RealmRole,
  RealmUser,
} from "@/lib/types"

import {
  deleteClient,
  deleteGroup,
  deleteRealm,
  deleteRealmUser,
  deleteRole,
  exportRealmUser,
  newClientSecret,
  recoverRealmUser,
  removeRealmUserTotp,
  rotateRealmKey,
  saveBranding,
  saveRole,
  setRealmUserDisabled,
  setUserGroups,
  setUserRoles,
  signOutRealmUser,
  updateClient,
  updateRealm,
  verifyRealmDomain,
  withdrawInvitation,
} from "../actions"
import {
  ExternalProviders,
  PersonProfile,
  PersonProviders,
  ProfileSchema,
} from "./directory-profile"

const KINDS = ["web", "spa", "native", "service"] as const

interface Context {
  tenant: string
  realm: Realm
  writable: boolean
  query: { q?: string; page?: string; client?: string; sort?: string }
}

export default async function RealmPage({
  params,
  searchParams,
}: {
  params: Promise<{ tenant: string; realm: string }>
  searchParams: Promise<{
    tab?: string
    q?: string
    page?: string
    client?: string
    sort?: string
  }>
}) {
  const [{ tenant, realm: id }, query] = await Promise.all([
    params,
    searchParams,
  ])
  const { entry } = await getTenant(tenant)
  const t = await getT()
  let realm: Realm
  try {
    realm = await control<Realm>(`/tenants/${tenant}/realms/${id}`)
  } catch (error) {
    if (error instanceof ApiError && error.status === 404) notFound()
    throw error
  }
  const admin = entry.role === "admin"
  const writable = canWrite(entry)
  const tabs = [
    { id: "applications", label: t("realms.tab.applications") },
    ...(admin
      ? [
          { id: "people", label: t("realms.tab.people") },
          { id: "invitations", label: t("realms.tab.invitations") },
          { id: "organizations", label: t("realms.tab.organizations") },
          { id: "roles", label: t("realms.tab.roles") },
          { id: "groups", label: t("realms.tab.groups") },
          { id: "attributes", label: t("realms.tab.attributes") },
          { id: "providers", label: t("realms.tab.providers") },
        ]
      : []),
    { id: "look", label: t("realms.tab.look") },
    { id: "settings", label: t("realms.tab.settings") },
  ]
  const tab = tabs.find((x) => x.id === query.tab)?.id ?? tabs[0].id
  const context: Context = { tenant, realm, writable, query }
  const clients =
    tab === "applications" || tab === "invitations" || tab === "look"
      ? await load<RealmClient[]>(`/tenants/${tenant}/realms/${id}/clients`)
      : []
  return (
    <>
      <PageHeader title={realm.name} description={realm.issuer}>
        {realm.domain_verified_at && (
          <Button
            variant="outline"
            nativeButton={false}
            render={
              <a
                href={`${realm.issuer}/sign-in`}
                target="_blank"
                rel="noreferrer"
              />
            }
          >
            <ExternalLinkIcon />
            {t("realms.open")}
          </Button>
        )}
        {tab === "applications" && writable && (
          <NewButton href={`/t/${tenant}/realms/${realm.id}/clients/new`}>
            {t("realms.client.new")}
          </NewButton>
        )}
        {tab === "organizations" && (
          <NewButton href={`/t/${tenant}/realms/${realm.id}/organizations/new`}>
            {t("realms.org.new")}
          </NewButton>
        )}
        {tab === "roles" && (
          <NewButton href={`/t/${tenant}/realms/${realm.id}/roles/new`}>
            {t("realms.role.new")}
          </NewButton>
        )}
        {tab === "groups" && (
          <NewButton href={`/t/${tenant}/realms/${realm.id}/groups/new`}>
            {t("realms.group.new")}
          </NewButton>
        )}
        {tab === "attributes" && (
          <NewButton href={`/t/${tenant}/realms/${realm.id}/attributes/new`}>
            {t("realms.attribute.new")}
          </NewButton>
        )}
        {tab === "providers" && (
          <NewButton href={`/t/${tenant}/realms/${realm.id}/providers/new`}>
            {t("realms.provider.new")}
          </NewButton>
        )}
        {(tab === "people" || tab === "invitations") && (
          <NewButton
            href={`/t/${tenant}/realms/${realm.id}/invitations/new?tab=${tab}`}
          >
            {t("realms.invite")}
          </NewButton>
        )}
      </PageHeader>
      <LinkTabs
        value={tab}
        label={realm.name}
        tabs={tabs.map(({ id, label }) => ({
          value: id,
          label,
          href: `?tab=${id}`,
        }))}
      />
      {!realm.domain_verified_at && <VerifyDomain {...context} />}
      {tab === "applications" && (
        <Applications {...context} clients={clients} />
      )}
      {tab === "people" && <People {...context} />}
      {tab === "invitations" && <Invitations {...context} clients={clients} />}
      {tab === "organizations" && <Organizations {...context} />}
      {tab === "roles" && <Roles {...context} />}
      {tab === "groups" && <Groups {...context} />}
      {tab === "attributes" && (
        <ProfileSchema tenant={tenant} realm={realm.id} />
      )}
      {tab === "providers" && (
        <ExternalProviders tenant={tenant} realm={realm.id} />
      )}
      {tab === "look" && <Look {...context} clients={clients} />}
      {tab === "settings" && <Settings {...context} admin={admin} />}
    </>
  )
}

/** What to enter at the DNS provider, until the domain is proven. */
async function VerifyDomain({ tenant, realm, writable }: Context) {
  const t = await getT()
  return (
    <SectionCard
      title={t("realms.verifyTitle")}
      description={t("realms.verifyHint")}
      action={
        writable ? (
          <ActionForm
            action={verifyRealmDomain.bind(null, tenant, realm.id)}
            submit={t("domains.verify")}
            variant="outline"
            size="sm"
          />
        ) : undefined
      }
    >
      <div className="flex flex-col gap-3">
        <span className="flex items-center gap-2 font-medium">
          <BadgeCheckIcon className="size-4 text-muted-foreground" />
          {t("domains.record")}
        </span>
        <dl className="grid gap-3 sm:grid-cols-2">
          <div className="flex min-w-0 flex-col gap-1">
            <dt className="text-muted-foreground">{t("common.name")}</dt>
            <dd>
              <CopyValue value={realm.record_name} />
            </dd>
          </div>
          <div className="flex min-w-0 flex-col gap-1">
            <dt className="text-muted-foreground">{t("apps.value")}</dt>
            <dd>
              <CopyValue value={realm.record_value} />
            </dd>
          </div>
        </dl>
        <p className="text-muted-foreground">{t("realms.dnsHint")}</p>
      </div>
    </SectionCard>
  )
}

async function ClientFields({ client }: { client?: RealmClient }) {
  const t = await getT()
  const id = client?.id ?? "new"
  return (
    <>
      <TextField
        id={`name-${id}`}
        name="name"
        label={t("common.name")}
        required
        maxLength={100}
        defaultValue={client?.name}
        placeholder="Manduo"
      />
      {client ? (
        <input type="hidden" name="kind" value={client.kind} />
      ) : (
        <SelectField
          id={`kind-${id}`}
          name="kind"
          label={t("realms.client.kind")}
          description={t("realms.client.kindHint")}
          defaultValue="web"
        >
          {KINDS.map((kind) => (
            <option key={kind} value={kind}>
              {t(`realms.kind.${kind}`)}
            </option>
          ))}
        </SelectField>
      )}
      {client?.kind !== "service" && (
        <>
          <TextAreaField
            id={`redirect-${id}`}
            name="redirect_uris"
            label={t("realms.client.redirect")}
            description={t("realms.client.redirectHint")}
            rows={3}
            spellCheck={false}
            className="font-mono text-xs"
            defaultValue={client?.redirect_uris.join("\n")}
            placeholder="https://app.example.com/auth/callback"
          />
          <TextAreaField
            id={`logout-${id}`}
            name="logout_uris"
            label={t("realms.client.logout")}
            rows={2}
            spellCheck={false}
            className="font-mono text-xs"
            defaultValue={client?.logout_uris.join("\n")}
          />
          <TextField
            id={`home-${id}`}
            name="home_url"
            type="url"
            label={t("realms.client.home")}
            description={t("realms.client.homeHint")}
            defaultValue={client?.home_url ?? ""}
            placeholder="https://app.example.com/"
          />
          <SelectField
            id={`organizations-${id}`}
            name="organizations"
            label={t("realms.client.organizations")}
            description={t("realms.client.organizationsHint")}
            defaultValue={client?.organizations ?? "none"}
          >
            {(["none", "optional", "required"] as const).map((mode) => (
              <option key={mode} value={mode}>
                {t(`realms.client.organizations.${mode}`)}
              </option>
            ))}
          </SelectField>
        </>
      )}
      <TextField
        id={`scopes-${id}`}
        name="scopes"
        label={t("realms.client.scopes")}
        description={t("realms.client.scopesHint")}
        defaultValue={client?.scopes.join(" ")}
        placeholder="orders:read orders:write"
      />
    </>
  )
}

async function Applications({
  tenant,
  realm,
  writable,
  clients,
}: Context & { clients: RealmClient[] }) {
  const t = await getT()
  return (
    <DataTable
      id="realm-clients"
      columns={[
        { id: "name", header: t("common.name"), sortable: true },
        { id: "kind", header: t("realms.client.kind"), sortable: true },
        { id: "clientId", header: "Client ID" },
        { id: "scopes", header: t("realms.client.scopes") },
        { id: "actions", header: "", align: "right", className: "w-0" },
      ]}
      empty={t("realms.client.empty")}
      emptyIcon={AppWindowIcon}
      emptyAction={
        writable && (
          <NewButton href={`/t/${tenant}/realms/${realm.id}/clients/new`}>
            {t("realms.client.new")}
          </NewButton>
        )
      }
      rows={clients.map((client) => ({
        id: client.id,
        sortValues: { name: client.name },
        cells: {
          name: <NameCell icon={AppWindowIcon}>{client.name}</NameCell>,
          kind: t(`realms.kind.${client.kind}`),
          clientId: (
            <code className="font-mono text-xs text-muted-foreground select-all">
              {client.id}
            </code>
          ),
          scopes: client.scopes.length ? (
            <code className="font-mono text-xs text-muted-foreground">
              {client.scopes.join(" ")}
            </code>
          ) : (
            "–"
          ),
          actions: writable ? (
            <RowActions
              label={client.name}
              actions={[
                {
                  kind: "form",
                  label: t("realms.client.edit"),
                  title: client.name,
                  action: updateClient.bind(null, tenant, realm.id, client.id),
                  submit: t("common.save"),
                  fields: <ClientFields client={client} />,
                },
                ...(client.has_secret
                  ? [
                      {
                        kind: "form" as const,
                        label: t("realms.client.secret"),
                        title: t("realms.client.secret"),
                        description: t("realms.client.secretHint"),
                        action: newClientSecret.bind(
                          null,
                          tenant,
                          realm.id,
                          client.id
                        ),
                        submit: t("realms.client.secret"),
                        fields: null,
                      },
                    ]
                  : []),
                {
                  label: t("common.delete"),
                  action: deleteClient.bind(null, tenant, realm.id, client.id),
                  confirm: t("realms.client.deleteConfirm"),
                  destructive: true,
                },
              ]}
            />
          ) : null,
        },
      }))}
    />
  )
}

async function People({ tenant, realm, query }: Context) {
  const page = pageOf(query.page)
  const search = new URLSearchParams({
    q: query.q ?? "",
    offset: String((page - 1) * PAGE_SIZE),
    limit: String(PAGE_SIZE),
  })
  const [t, locale, roles, groups, people, fields, providers] =
    await Promise.all([
      getT(),
      getLocale(),
      load<RealmRole[]>(`/tenants/${tenant}/realms/${realm.id}/roles`),
      load<string[]>(`/tenants/${tenant}/realms/${realm.id}/groups`),
      load<{ users: RealmUser[]; total: number }>(
        `/tenants/${tenant}/realms/${realm.id}/users?${search}`
      ),
      load<RealmAttribute[]>(
        `/tenants/${tenant}/realms/${realm.id}/attributes`
      ),
      load<RealmProvider[]>(`/tenants/${tenant}/realms/${realm.id}/providers`),
    ])
  const date = new Intl.DateTimeFormat(locale, { dateStyle: "medium" })
  const directoryRoles = roles.filter((r) => r.kind === "directory")
  const [roleAssignments, groupAssignments] = await Promise.all([
    directoryRoles.length === 0
      ? []
      : Promise.all(
          people.users.map(
            async (user) =>
              [
                user.id,
                (
                  await load<{ roles: string[] }>(
                    `/tenants/${tenant}/realms/${realm.id}/users/${user.id}/roles`
                  )
                ).roles,
              ] as const
          )
        ),
    groups.length === 0
      ? []
      : Promise.all(
          people.users.map(
            async (user) =>
              [
                user.id,
                await load<string[]>(
                  `/tenants/${tenant}/realms/${realm.id}/users/${user.id}/groups`
                ),
              ] as const
          )
        ),
  ])
  const own = new Map(roleAssignments)
  const memberships = new Map(groupAssignments)
  return (
    <>
      <SearchField
        placeholder={t("realms.people.search")}
        value={query.q}
        keep={{ tab: "people" }}
      />
      <DataTable
        id="realm-people"
        // The API has no sort: these headers sort only the loaded page in the browser.
        columns={[
          { id: "name", header: t("common.name"), sortable: true },
          { id: "id", header: "ID" },
          { id: "methods", header: t("realms.people.methods") },
          {
            id: "lastSignIn",
            header: t("realms.people.lastSignIn"),
            sortable: true,
          },
          { id: "actions", header: "", align: "right", className: "w-0" },
        ]}
        empty={t("realms.people.empty")}
        emptyIcon={UserIcon}
        emptyAction={
          <NewButton
            href={`/t/${tenant}/realms/${realm.id}/invitations/new?tab=people`}
          >
            {t("realms.invite")}
          </NewButton>
        }
        rows={people.users.map((user) => ({
          id: user.id,
          sortValues: {
            name: user.display_name,
            lastSignIn: user.last_sign_in_at,
          },
          cells: {
            name: (
              <NameCell
                icon={UserIcon}
                description={user.email}
                extra={
                  user.disabled_at && (
                    <Badge variant="destructive">
                      {t("realms.people.disabled")}
                    </Badge>
                  )
                }
              >
                {user.display_name}
              </NameCell>
            ),
            id: (
              <code className="font-mono text-xs text-muted-foreground select-all">
                {user.id}
              </code>
            ),
            methods:
              [
                user.passkeys > 0
                  ? t("realms.people.passkeys", { count: user.passkeys })
                  : null,
                user.has_password
                  ? t(
                      user.totp
                        ? "realms.people.passwordTotp"
                        : "realms.people.password"
                    )
                  : null,
              ]
                .filter(Boolean)
                .join(", ") || "–",
            lastSignIn: user.last_sign_in_at
              ? date.format(new Date(user.last_sign_in_at))
              : "–",
            actions: (
              <div className="flex justify-end gap-1">
                {fields.length > 0 && (
                  <PersonProfile
                    tenant={tenant}
                    realm={realm.id}
                    user={user.id}
                    fields={fields}
                  />
                )}
                {providers.length > 0 && (
                  <PersonProviders
                    tenant={tenant}
                    realm={realm.id}
                    user={user.id}
                    providers={providers}
                  />
                )}
                {/* The export returns a download, which the row menu cannot hand over. */}
                <ActionForm
                  action={exportRealmUser.bind(null, tenant, realm.id, user.id)}
                  submit={t("realms.people.export")}
                  success={false}
                  icon={<DownloadIcon />}
                />
                <RowActions
                  label={user.display_name}
                  actions={[
                    ...(groups.length > 0
                      ? [
                          {
                            kind: "form" as const,
                            label: t("realms.tab.groups"),
                            title: t("realms.tab.groups"),
                            action: setUserGroups.bind(
                              null,
                              tenant,
                              realm.id,
                              user.id
                            ),
                            submit: t("common.save"),
                            fields: groups.map((group) => (
                              <CheckboxField
                                key={group}
                                id={`group-${user.id}-${group}`}
                                name="groups"
                                value={group}
                                label={group}
                                defaultChecked={memberships
                                  .get(user.id)
                                  ?.includes(group)}
                              />
                            )),
                          },
                        ]
                      : []),
                    ...(directoryRoles.length > 0
                      ? [
                          {
                            kind: "form" as const,
                            label: t("realms.tab.roles"),
                            title: t("realms.tab.roles"),
                            description: t("realms.role.everywhere"),
                            action: setUserRoles.bind(
                              null,
                              tenant,
                              realm.id,
                              user.id
                            ),
                            submit: t("common.save"),
                            fields: (
                              <RoleFields
                                roles={directoryRoles}
                                chosen={own.get(user.id)}
                                id={user.id}
                              />
                            ),
                          },
                        ]
                      : []),
                    ...(!user.disabled_at
                      ? [
                          {
                            kind: "form" as const,
                            label: t("realms.people.recover"),
                            title: t("realms.people.recover"),
                            description: t("realms.people.recoverHint", {
                              email: user.email,
                            }),
                            action: recoverRealmUser.bind(
                              null,
                              tenant,
                              realm.id,
                              user.id
                            ),
                            submit: t("realms.people.recoverSubmit"),
                            fields: <MailFields realm={realm} id={user.id} />,
                          },
                        ]
                      : []),
                    ...(user.totp
                      ? [
                          {
                            label: t("realms.people.removeTotp"),
                            action: removeRealmUserTotp.bind(
                              null,
                              tenant,
                              realm.id,
                              user.id
                            ),
                            confirm: t("realms.people.removeTotpConfirm"),
                          },
                        ]
                      : []),
                    {
                      label: t("realms.people.signOut"),
                      action: signOutRealmUser.bind(
                        null,
                        tenant,
                        realm.id,
                        user.id
                      ),
                      confirm: t("realms.people.signOutConfirm"),
                    },
                    {
                      label: t(
                        user.disabled_at
                          ? "realms.people.enable"
                          : "realms.people.disable"
                      ),
                      action: setRealmUserDisabled.bind(
                        null,
                        tenant,
                        realm.id,
                        user.id,
                        user.display_name,
                        !user.disabled_at
                      ),
                      confirm: user.disabled_at
                        ? undefined
                        : t("realms.people.disableConfirm"),
                    },
                    {
                      label: t("common.delete"),
                      action: deleteRealmUser.bind(
                        null,
                        tenant,
                        realm.id,
                        user.id
                      ),
                      confirm: t("realms.people.deleteConfirm"),
                      destructive: true,
                    },
                  ]}
                />
              </div>
            ),
          },
        }))}
      />
      <Pager
        page={page}
        total={people.total}
        params={{ tab: "people", q: query.q }}
      />
    </>
  )
}

async function Invitations({
  tenant,
  realm,
  query,
  clients,
}: Context & { clients: RealmClient[] }) {
  const [t, locale, invitations] = await Promise.all([
    getT(),
    getLocale(),
    load<RealmInvitation[]>(
      `/tenants/${tenant}/realms/${realm.id}/invitations`
    ),
  ])
  const date = new Intl.DateTimeFormat(locale, { dateStyle: "medium" })
  return (
    <PagedTable
      id="realm-invitations"
      page={query.page}
      params={{ tab: "invitations" }}
      sort={{ value: query.sort }}
      columns={[
        { id: "email", header: t("common.email"), sortable: true },
        { id: "to", header: t("realms.inviteTo"), sortable: true },
        { id: "expires", header: t("realms.inviteExpires"), sortable: true },
        { id: "actions", header: "", align: "right", className: "w-0" },
      ]}
      empty={t("realms.inviteEmpty")}
      emptyIcon={MailIcon}
      emptyAction={
        <NewButton
          href={`/t/${tenant}/realms/${realm.id}/invitations/new?tab=invitations`}
        >
          {t("realms.invite")}
        </NewButton>
      }
      rows={invitations.map((invitation) => {
        const to = clients.find((c) => c.id === invitation.client_id)?.name
        return {
          id: `${invitation.organization_id ?? ""}:${invitation.email}`,
          sortValues: {
            email: invitation.email,
            to,
            expires: invitation.expires_at,
          },
          cells: {
            email: <NameCell icon={MailIcon}>{invitation.email}</NameCell>,
            to: to ?? "–",
            expires: date.format(new Date(invitation.expires_at)),
            actions: (
              <ActionForm
                action={withdrawInvitation.bind(
                  null,
                  tenant,
                  realm.id,
                  invitation.email,
                  invitation.organization_id
                )}
                submit={t("realms.inviteWithdraw")}
                confirm={t("realms.inviteWithdrawConfirm")}
                variant="destructive"
                icon={<Trash2Icon />}
              />
            ),
          },
        }
      })}
    />
  )
}

async function Organizations({ tenant, realm, query }: Context) {
  const page = pageOf(query.page)
  const search = new URLSearchParams({
    q: query.q ?? "",
    offset: String((page - 1) * PAGE_SIZE),
    limit: String(PAGE_SIZE),
  })
  const [t, list] = await Promise.all([
    getT(),
    load<{ organizations: RealmOrganization[]; total: number }>(
      `/tenants/${tenant}/realms/${realm.id}/organizations?${search}`
    ),
  ])
  return (
    <>
      <SearchField
        placeholder={t("realms.org.search")}
        value={query.q}
        keep={{ tab: "organizations" }}
      />
      <DataTable
        id="realm-organizations"
        // The API has no sort: these headers sort only the loaded page in the browser.
        columns={[
          { id: "name", header: t("common.name"), sortable: true },
          {
            id: "members",
            header: t("realms.org.members"),
            sortable: true,
          },
          { id: "id", header: "ID" },
        ]}
        empty={t("realms.org.empty")}
        emptyIcon={Building2Icon}
        emptyAction={
          <NewButton href={`/t/${tenant}/realms/${realm.id}/organizations/new`}>
            {t("realms.org.new")}
          </NewButton>
        }
        rows={list.organizations.map((o) => ({
          id: o.id,
          sortValues: { name: o.name },
          cells: {
            name: (
              <NameCell
                icon={Building2Icon}
                href={`/t/${tenant}/realms/${realm.id}/organizations/${o.id}`}
                extra={
                  o.disabled_at && (
                    <Badge variant="destructive">
                      {t("realms.people.disabled")}
                    </Badge>
                  )
                }
              >
                {o.name}
              </NameCell>
            ),
            members: o.members,
            id: (
              <code className="font-mono text-xs text-muted-foreground select-all">
                {o.id}
              </code>
            ),
          },
        }))}
      />
      <Pager
        page={page}
        total={list.total}
        params={{ tab: "organizations", q: query.q }}
      />
    </>
  )
}

async function Groups({ tenant, realm }: Context) {
  const [t, groups, names] = await Promise.all([
    getT(),
    load<RealmGroup[]>(
      `/tenants/${tenant}/realms/${realm.id}/groups?details=true`
    ),
    applicationNames(tenant),
  ])
  return (
    <DataTable
      id="realm-groups"
      columns={[
        { id: "name", header: t("common.name"), sortable: true },
        { id: "actions", header: "", align: "right", className: "w-0" },
      ]}
      empty={t("realms.group.empty")}
      emptyIcon={UsersIcon}
      emptyAction={
        <NewButton href={`/t/${tenant}/realms/${realm.id}/groups/new`}>
          {t("realms.group.new")}
        </NewButton>
      }
      rows={groups.map(({ name: group, managed_by }) => ({
        id: group,
        sortValues: { name: group },
        cells: {
          name: (
            <NameCell
              icon={UsersIcon}
              extra={
                managed_by && (
                  <ManagedBadge by={managed_by} names={names} t={t} />
                )
              }
            >
              {group}
            </NameCell>
          ),
          actions: managed_by ? (
            <ManagedActions t={t} />
          ) : (
            <ActionForm
              action={deleteGroup.bind(null, tenant, realm.id, group)}
              submit={t("common.delete")}
              icon={<Trash2Icon />}
              variant="destructive"
              confirm={t("realms.group.deleteHint", { group })}
            />
          ),
        },
      }))}
    />
  )
}

async function RoleForm({ role }: { role?: RealmRole }) {
  const t = await getT()
  const id = role?.id ?? "new"
  return (
    <>
      <TextField
        id={`role-name-${id}`}
        name="name"
        label={t("common.name")}
        description={t("realms.role.nameHint")}
        required
        maxLength={50}
        defaultValue={role?.name}
        placeholder="clerk"
      />
      <TextField
        id={`role-description-${id}`}
        name="description"
        label={t("realms.role.description")}
        maxLength={200}
        defaultValue={role?.description}
      />
      {role ? (
        <input type="hidden" name="kind" value={role.kind} />
      ) : (
        <SelectField
          id={`role-kind-${id}`}
          name="kind"
          label={t("realms.role.kind")}
          description={t("realms.role.kindHint")}
          defaultValue="organization"
        >
          <option value="organization">
            {t("realms.role.kind.organization")}
          </option>
          <option value="directory">{t("realms.role.kind.directory")}</option>
        </SelectField>
      )}
      <TextAreaField
        id={`role-permissions-${id}`}
        name="permissions"
        label={t("realms.role.permissions")}
        description={t("realms.role.permissionsHint")}
        rows={4}
        spellCheck={false}
        className="font-mono text-xs"
        defaultValue={role?.permissions.join("\n")}
        placeholder="invoices:read"
      />
      {role?.kind !== "directory" && (
        <CheckboxField
          id={`role-manage-${id}`}
          name="manage_members"
          label={t("realms.role.manage")}
          description={t("realms.role.manageHint")}
          defaultChecked={role?.manage_members}
        />
      )}
    </>
  )
}

async function Roles({ tenant, realm, query }: Context) {
  const [t, roles, names] = await Promise.all([
    getT(),
    load<RealmRole[]>(`/tenants/${tenant}/realms/${realm.id}/roles`),
    applicationNames(tenant),
  ])
  return (
    <PagedTable
      id="realm-roles"
      page={query.page}
      params={{ tab: "roles" }}
      sort={{ value: query.sort }}
      columns={[
        { id: "name", header: t("common.name"), sortable: true },
        { id: "kind", header: t("realms.role.kind"), sortable: true },
        { id: "permissions", header: t("realms.role.permissions") },
        { id: "actions", header: "", align: "right", className: "w-0" },
      ]}
      empty={t("realms.role.empty")}
      emptyIcon={ShieldIcon}
      emptyAction={
        <NewButton href={`/t/${tenant}/realms/${realm.id}/roles/new`}>
          {t("realms.role.new")}
        </NewButton>
      }
      rows={roles.map((role) => ({
        id: role.id,
        sortValues: {
          name: role.name,
          kind: t(`realms.role.kind.${role.kind}`),
        },
        cells: {
          name: (
            <NameCell
              icon={ShieldIcon}
              description={role.description || undefined}
              extra={
                (role.manage_members || role.managed_by) && (
                  <>
                    {role.manage_members && (
                      <Badge variant="secondary">
                        {t("realms.role.manageShort")}
                      </Badge>
                    )}
                    {role.managed_by && (
                      <ManagedBadge by={role.managed_by} names={names} t={t} />
                    )}
                  </>
                )
              }
            >
              {role.name}
            </NameCell>
          ),
          kind: t(`realms.role.kind.${role.kind}`),
          permissions: role.permissions.length ? (
            <code className="font-mono text-xs text-muted-foreground">
              {role.permissions.join(" ")}
            </code>
          ) : (
            "–"
          ),
          actions: role.managed_by ? (
            <ManagedActions t={t} />
          ) : (
            <RowActions
              label={role.name}
              actions={[
                {
                  kind: "form",
                  label: t("realms.client.edit"),
                  title: role.name,
                  action: saveRole.bind(null, tenant, realm.id, role.id),
                  submit: t("common.save"),
                  fields: <RoleForm role={role} />,
                },
                {
                  label: t("common.delete"),
                  action: deleteRole.bind(null, tenant, realm.id, role.id),
                  confirm: t("realms.role.deleteConfirm"),
                  destructive: true,
                },
              ]}
            />
          ),
        },
      }))}
    />
  )
}

async function Look({
  tenant,
  realm,
  writable,
  query,
  clients,
}: Context & { clients: RealmClient[] }) {
  const t = await getT()
  if (!writable) return <p className="text-sm">{t("realms.readOnly")}</p>
  const people = clients.filter((c) => c.kind !== "service")
  const client = people.find((c) => c.id === query.client)
  const base = `/tenants/${tenant}/realms/${realm.id}`
  const appearance = client
    ? await load<RealmClient>(`${base}/clients/${client.id}`)
    : realm
  return (
    <div className="flex max-w-6xl flex-col gap-6">
      <SectionCard
        title={t("brand.appearance")}
        description={t("brand.appearanceHint")}
      >
        {people.length > 0 && (
          <form className="flex flex-wrap items-end gap-3 [&>[data-slot=field]]:max-w-sm">
            <input type="hidden" name="tab" value="look" />
            <SelectField
              id="brand-scope"
              name="client"
              label={t("brand.for")}
              defaultValue={client?.id ?? ""}
            >
              <option value="">{t("brand.forAll")}</option>
              {people.map(({ id, name }) => (
                <option key={id} value={id}>
                  {name}
                </option>
              ))}
            </SelectField>
            <Button type="submit" variant="outline">
              {t("brand.openScope")}
            </Button>
          </form>
        )}
      </SectionCard>
      <BrandingForm
        key={appearance.id}
        branding={appearance.branding}
        assets={appearance.assets ?? []}
        inherit={client !== undefined}
        action={saveBranding.bind(null, tenant, realm.id, client?.id ?? null)}
      />
    </div>
  )
}

async function Settings({
  tenant,
  realm,
  writable,
  admin,
}: Context & { admin: boolean }) {
  const t = await getT()
  return (
    <div className="flex max-w-3xl flex-col gap-6">
      <DetailList
        title={t("realms.endpoints")}
        description={t("realms.endpointsHint")}
        columns={1}
        items={(
          [
            ["Issuer", realm.issuer],
            ["Discovery", `${realm.issuer}/.well-known/openid-configuration`],
            ["Audience", realm.audience],
          ] as const
        ).map(([label, value]) => ({
          label,
          value: <CopyValue value={value} />,
        }))}
      />
      {writable && (
        <ActionForm
          title={t("realms.settings")}
          action={updateRealm.bind(null, tenant, realm.id)}
          submit={t("common.save")}
        >
          <TextField
            name="name"
            label={t("common.name")}
            required
            maxLength={100}
            defaultValue={realm.name}
          />
          <TextField
            name="audience"
            label={t("realms.audience")}
            description={t("realms.audienceHint")}
            required
            maxLength={256}
            defaultValue={realm.audience}
            className="font-mono"
          />
          <CheckboxField
            name="passwords"
            label={t("realms.passwords")}
            defaultChecked={realm.passwords}
          />
          <CheckboxField
            name="require_mfa"
            label={t("realms.requireMfa")}
            description={t("realms.requireMfaHint")}
            defaultChecked={realm.require_mfa}
          />
          <CheckboxField
            name="sign_up"
            label={t("realms.signUp")}
            description={t(
              realm.mail ? "realms.signUpHint" : "realms.signUpNoMail"
            )}
            defaultChecked={realm.sign_up}
          />
        </ActionForm>
      )}
      {writable && (
        <ActionForm
          title={t("realms.key")}
          description={t("realms.keyHint")}
          action={rotateRealmKey.bind(null, tenant, realm.id)}
          submit={t("realms.keyRotate")}
          confirm={t("realms.keyConfirm")}
          variant="outline"
        />
      )}
      {admin && (
        <DangerZone
          title={t("realms.delete")}
          rows={[
            {
              title: t("realms.delete"),
              description: t("realms.deleteHint"),
              action: (
                <ActionForm
                  action={deleteRealm.bind(null, tenant, realm.id)}
                  submit={t("realms.delete")}
                  confirm={t("realms.deleteHint")}
                  variant="destructive"
                  success={false}
                />
              ),
            },
          ]}
        />
      )}
    </div>
  )
}
