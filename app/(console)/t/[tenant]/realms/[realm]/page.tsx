import {
  BadgeCheckIcon,
  BanIcon,
  CheckIcon,
  DownloadIcon,
  ExternalLinkIcon,
  KeyRoundIcon,
  LifeBuoyIcon,
  LogOutIcon,
  PencilIcon,
  ShieldOffIcon,
  TagsIcon,
  Trash2Icon,
  UsersIcon,
} from "lucide-react"
import Link from "next/link"
import { notFound } from "next/navigation"

import { ActionForm } from "@/components/action-form"
import { BrandingForm } from "@/components/branding-form"
import { CopyId } from "@/components/copy-id"
import { CreateDialog } from "@/components/create-dialog"
import { DataTable } from "@/components/data-table"
import {
  CheckboxField,
  SelectField,
  TextAreaField,
  TextField,
} from "@/components/field"
import { PageHeader } from "@/components/page-header"
import { PagedTable } from "@/components/paged-table"
import { Pager } from "@/components/pager"
import { MailFields, RoleFields } from "@/components/realm-fields"
import { SearchBar } from "@/components/search-bar"
import { SecretValue } from "@/components/secret-value"
import { SettingsPanel, SettingsSection } from "@/components/settings-list"
import { Badge } from "@/components/ui/badge"
import { Button } from "@/components/ui/button"
import { TabsContent, TabsList, TabsTrigger } from "@/components/ui/tabs"
import { UrlTabs } from "@/components/url-tabs"
import { ApiError, control, load } from "@/lib/control"
import { getLocale, getT } from "@/lib/i18n/server"
import { PAGE_SIZE, pageOf, paginate } from "@/lib/paging"
import { canWrite, getTenant } from "@/lib/session"
import type {
  Realm,
  RealmAttribute,
  RealmClient,
  RealmInvitation,
  RealmOrganization,
  RealmProvider,
  RealmRole,
  RealmUser,
} from "@/lib/types"

import {
  createClient,
  createGroup,
  createOrganization,
  deleteClient,
  deleteGroup,
  deleteRealm,
  deleteRealmUser,
  deleteRole,
  exportRealmUser,
  inviteToRealm,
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
  CreateIdentityProvider,
  PersonProfile,
  PersonProviders,
  ProfileSchema,
  CreateProfileAttribute,
} from "./directory-profile"

const KINDS = ["web", "spa", "native", "service"] as const

interface Context {
  tenant: string
  realm: Realm
  writable: boolean
  query: { q?: string; page?: string; client?: string }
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
    <UrlTabs defaultValue={tab} serverNavigation className="min-w-0 gap-0">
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
          <CreateDialog
            trigger={t("realms.client.new")}
            title={t("realms.client.new")}
            action={createClient.bind(null, tenant, realm.id)}
            submit={t("common.create")}
          >
            <ClientFields />
          </CreateDialog>
        )}
        {tab === "organizations" && (
          <CreateDialog
            trigger={t("realms.org.new")}
            title={t("realms.org.new")}
            action={createOrganization.bind(null, tenant, realm.id)}
            submit={t("common.create")}
          >
            <TextField
              name="name"
              label={t("common.name")}
              required
              maxLength={100}
              placeholder="Muster GmbH"
            />
          </CreateDialog>
        )}
        {tab === "roles" && (
          <CreateDialog
            trigger={t("realms.role.new")}
            title={t("realms.role.new")}
            action={saveRole.bind(null, tenant, realm.id, null)}
            submit={t("common.create")}
          >
            <RoleForm />
          </CreateDialog>
        )}
        {tab === "groups" && (
          <CreateDialog
            trigger={t("realms.group.new")}
            title={t("realms.group.new")}
            action={createGroup.bind(null, tenant, realm.id)}
            submit={t("common.create")}
          >
            <TextField
              name="name"
              label={t("common.name")}
              hint={t("realms.group.nameHint")}
              required
              maxLength={63}
            />
          </CreateDialog>
        )}
        {tab === "attributes" && (
          <CreateProfileAttribute tenant={tenant} realm={realm.id} />
        )}
        {tab === "providers" && (
          <CreateIdentityProvider
            tenant={tenant}
            realm={realm.id}
            issuer={realm.issuer}
          />
        )}
        {(tab === "people" || tab === "invitations") && (
          <CreateDialog
            trigger={t("realms.invite")}
            title={t("realms.invite")}
            description={t(
              realm.mail ? "realms.inviteMailHint" : "realms.inviteHint"
            )}
            action={inviteToRealm.bind(null, tenant, realm.id, null)}
            submit={t("realms.invite")}
          >
            <InviteFields tenant={tenant} realm={realm} />
          </CreateDialog>
        )}
      </PageHeader>
      <div className="min-w-0 overflow-x-auto px-1 py-4">
        <TabsList aria-label={realm.name}>
          {tabs.map(({ id, label }) => (
            <TabsTrigger key={id} value={id}>
              {label}
            </TabsTrigger>
          ))}
        </TabsList>
      </div>
      <TabsContent value={tab} className="flex min-w-0 flex-col gap-6 pt-2">
        {!realm.domain_verified_at && <VerifyDomain {...context} />}
        {tab === "applications" && (
          <Applications {...context} clients={clients} />
        )}
        {tab === "people" && <People {...context} />}
        {tab === "invitations" && (
          <Invitations {...context} clients={clients} />
        )}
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
      </TabsContent>
    </UrlTabs>
  )
}

/** What to enter at the DNS provider, until the domain is proven. */
async function VerifyDomain({ tenant, realm, writable }: Context) {
  const t = await getT()
  return (
    <SettingsSection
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
      <div className="flex max-w-2xl flex-col gap-2 rounded-lg border p-4">
        <span className="flex items-center gap-2 text-sm">
          <BadgeCheckIcon className="size-4 text-muted-foreground" />
          {t("domains.record")}
        </span>
        <code className="text-xs break-all">{realm.record_name}</code>
        <SecretValue value={realm.record_value} />
        <p className="text-sm text-muted-foreground">{t("realms.dnsHint")}</p>
      </div>
    </SettingsSection>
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
          hint={t("realms.client.kindHint")}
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
            hint={t("realms.client.redirectHint")}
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
            hint={t("realms.client.homeHint")}
            defaultValue={client?.home_url ?? ""}
            placeholder="https://app.example.com/"
          />
          <SelectField
            id={`organizations-${id}`}
            name="organizations"
            label={t("realms.client.organizations")}
            hint={t("realms.client.organizationsHint")}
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
        hint={t("realms.client.scopesHint")}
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
      columns={[
        t("common.name"),
        t("realms.client.kind"),
        "Client ID",
        t("realms.client.scopes"),
        "",
      ]}
      empty={t("realms.client.empty")}
      rows={clients.map((client) => [
        <span key="n" className="font-medium">
          {client.name}
        </span>,
        t(`realms.kind.${client.kind}`),
        <code key="i" className="text-xs select-all">
          {client.id}
        </code>,
        <code key="s" className="text-xs">
          {client.scopes.join(" ") || "–"}
        </code>,
        writable ? (
          <div key="x" className="flex justify-end gap-1">
            <CreateDialog
              icon={<PencilIcon />}
              trigger={t("realms.client.edit")}
              title={client.name}
              action={updateClient.bind(null, tenant, realm.id, client.id)}
              submit={t("common.save")}
            >
              <ClientFields client={client} />
            </CreateDialog>
            {client.has_secret && (
              <CreateDialog
                icon={<KeyRoundIcon />}
                trigger={t("realms.client.secret")}
                title={t("realms.client.secret")}
                description={t("realms.client.secretHint")}
                action={newClientSecret.bind(null, tenant, realm.id, client.id)}
                submit={t("realms.client.secret")}
              />
            )}
            <ActionForm
              action={deleteClient.bind(null, tenant, realm.id, client.id)}
              submit={t("common.delete")}
              confirm={t("realms.client.deleteConfirm")}
              icon={<Trash2Icon />}
            />
          </div>
        ) : null,
      ])}
    />
  )
}

async function InviteFields({
  tenant,
  realm,
}: {
  tenant: string
  realm: Realm
}) {
  const [t, clients] = await Promise.all([
    getT(),
    load<RealmClient[]>(`/tenants/${tenant}/realms/${realm.id}/clients`),
  ])
  return (
    <>
      <TextField
        id="invite-email"
        name="email"
        type="email"
        label={t("common.email")}
        required
      />
      <SelectField name="client_id" label={t("realms.inviteTo")}>
        <option value="">–</option>
        {clients
          .filter((c) => c.kind !== "service")
          .map((c) => (
            <option key={c.id} value={c.id}>
              {c.name}
            </option>
          ))}
      </SelectField>
      <MailFields realm={realm} id="invite" />
    </>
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
  const time = new Intl.DateTimeFormat(locale, {
    dateStyle: "medium",
    timeStyle: "short",
  })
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
      <SearchBar
        placeholder={t("realms.people.search")}
        value={query.q}
        reload={t("search.reload")}
        params={{ tab: "people" }}
      />
      <DataTable
        columns={[
          t("common.name"),
          t("common.email"),
          t("realms.people.methods"),
          t("realms.people.lastSignIn"),
          "",
        ]}
        empty={t("realms.people.empty")}
        rows={people.users.map((user) => [
          <span key="n" className="flex flex-col gap-0.5">
            <span className="flex items-center gap-2 font-medium">
              {user.display_name}
              {user.disabled_at && (
                <Badge variant="destructive">
                  {t("realms.people.disabled")}
                </Badge>
              )}
            </span>
            <CopyId value={user.id} label={t("realms.people.copyId")} />
          </span>,
          user.email,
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
          user.last_sign_in_at
            ? time.format(new Date(user.last_sign_in_at))
            : "–",
          <div key="x" className="flex justify-end gap-1">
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
            {groups.length > 0 && (
              <CreateDialog
                icon={<UsersIcon />}
                trigger={t("realms.tab.groups")}
                title={t("realms.tab.groups")}
                action={setUserGroups.bind(null, tenant, realm.id, user.id)}
                submit={t("common.save")}
              >
                {groups.map((group) => (
                  <CheckboxField
                    key={group}
                    id={`group-${user.id}-${group}`}
                    name="groups"
                    value={group}
                    label={group}
                    defaultChecked={memberships.get(user.id)?.includes(group)}
                  />
                ))}
              </CreateDialog>
            )}
            {directoryRoles.length > 0 && (
              <CreateDialog
                icon={<TagsIcon />}
                trigger={t("realms.tab.roles")}
                title={t("realms.tab.roles")}
                description={t("realms.role.everywhere")}
                action={setUserRoles.bind(null, tenant, realm.id, user.id)}
                submit={t("common.save")}
              >
                <RoleFields
                  roles={directoryRoles}
                  chosen={own.get(user.id)}
                  id={user.id}
                />
              </CreateDialog>
            )}
            {!user.disabled_at && (
              <CreateDialog
                icon={<LifeBuoyIcon />}
                trigger={t("realms.people.recover")}
                title={t("realms.people.recover")}
                description={t("realms.people.recoverHint", {
                  email: user.email,
                })}
                action={recoverRealmUser.bind(null, tenant, realm.id, user.id)}
                submit={t("realms.people.recoverSubmit")}
              >
                <MailFields realm={realm} id={user.id} />
              </CreateDialog>
            )}
            {user.totp && (
              <ActionForm
                action={removeRealmUserTotp.bind(
                  null,
                  tenant,
                  realm.id,
                  user.id
                )}
                submit={t("realms.people.removeTotp")}
                confirm={t("realms.people.removeTotpConfirm")}
                icon={<ShieldOffIcon />}
              />
            )}
            <ActionForm
              action={exportRealmUser.bind(null, tenant, realm.id, user.id)}
              submit={t("realms.people.export")}
              success={false}
              icon={<DownloadIcon />}
            />
            <ActionForm
              action={signOutRealmUser.bind(null, tenant, realm.id, user.id)}
              submit={t("realms.people.signOut")}
              confirm={t("realms.people.signOutConfirm")}
              icon={<LogOutIcon />}
            />
            <ActionForm
              action={setRealmUserDisabled.bind(
                null,
                tenant,
                realm.id,
                user.id,
                user.display_name,
                !user.disabled_at
              )}
              submit={t(
                user.disabled_at
                  ? "realms.people.enable"
                  : "realms.people.disable"
              )}
              confirm={
                user.disabled_at ? undefined : t("realms.people.disableConfirm")
              }
              icon={user.disabled_at ? <CheckIcon /> : <BanIcon />}
            />
            <ActionForm
              action={deleteRealmUser.bind(null, tenant, realm.id, user.id)}
              submit={t("common.delete")}
              confirm={t("realms.people.deleteConfirm")}
              icon={<Trash2Icon />}
            />
          </div>,
        ])}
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
  const { rows, page, total } = paginate(invitations, query.page)
  return (
    <>
      <DataTable
        columns={[
          t("common.email"),
          t("realms.inviteTo"),
          t("realms.inviteExpires"),
          "",
        ]}
        empty={t("realms.inviteEmpty")}
        rows={rows.map((invitation) => [
          invitation.email,
          clients.find((c) => c.id === invitation.client_id)?.name ?? "–",
          date.format(new Date(invitation.expires_at)),
          <div key="x" className="flex justify-end">
            <ActionForm
              action={withdrawInvitation.bind(
                null,
                tenant,
                realm.id,
                invitation.email,
                invitation.organization_id
              )}
              submit={t("realms.inviteWithdraw")}
              icon={<Trash2Icon />}
            />
          </div>,
        ])}
      />
      <Pager page={page} total={total} params={{ tab: "invitations" }} />
    </>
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
      <SearchBar
        placeholder={t("realms.org.search")}
        value={query.q}
        reload={t("search.reload")}
        params={{ tab: "organizations" }}
      />
      <DataTable
        columns={[t("common.name"), t("realms.org.members"), "ID"]}
        empty={t("realms.org.empty")}
        rows={list.organizations.map((o) => [
          <span key="n" className="flex items-center gap-2">
            <Link
              href={`/t/${tenant}/realms/${realm.id}/organizations/${o.id}`}
              className="link-cell"
            >
              {o.name}
            </Link>
            {o.disabled_at && (
              <Badge variant="destructive">{t("realms.people.disabled")}</Badge>
            )}
          </span>,
          o.members,
          <code key="i" className="text-xs select-all">
            {o.id}
          </code>,
        ])}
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
  const [t, groups] = await Promise.all([
    getT(),
    load<string[]>(`/tenants/${tenant}/realms/${realm.id}/groups`),
  ])
  return (
    <DataTable
      columns={[t("common.name"), ""]}
      empty={t("realms.group.empty")}
      rows={groups.map((group) => [
        group,
        <div key="delete" className="flex justify-end">
          <ActionForm
            action={deleteGroup.bind(null, tenant, realm.id, group)}
            submit={t("common.delete")}
            icon={<Trash2Icon />}
            variant="ghost"
            confirm={t("realms.group.deleteHint", { group })}
          />
        </div>,
      ])}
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
        hint={t("realms.role.nameHint")}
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
          hint={t("realms.role.kindHint")}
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
        hint={t("realms.role.permissionsHint")}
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
          hint={t("realms.role.manageHint")}
          defaultChecked={role?.manage_members}
        />
      )}
    </>
  )
}

async function Roles({ tenant, realm, query }: Context) {
  const [t, roles] = await Promise.all([
    getT(),
    load<RealmRole[]>(`/tenants/${tenant}/realms/${realm.id}/roles`),
  ])
  return (
    <PagedTable
      paged={{ page: query.page, params: { tab: "roles" } }}
      columns={[
        t("common.name"),
        t("realms.role.kind"),
        t("realms.role.permissions"),
        "",
      ]}
      empty={t("realms.role.empty")}
      rows={roles.map((role) => [
        <span key="n" className="flex flex-col">
          <span className="flex items-center gap-2 font-medium">
            {role.name}
            {role.manage_members && (
              <Badge variant="secondary">{t("realms.role.manageShort")}</Badge>
            )}
          </span>
          <span className="text-xs text-muted-foreground">
            {role.description}
          </span>
        </span>,
        t(`realms.role.kind.${role.kind}`),
        <code key="p" className="text-xs">
          {role.permissions.join(" ") || "–"}
        </code>,
        <div key="x" className="flex justify-end gap-1">
          <CreateDialog
            icon={<PencilIcon />}
            trigger={t("realms.client.edit")}
            title={role.name}
            action={saveRole.bind(null, tenant, realm.id, role.id)}
            submit={t("common.save")}
          >
            <RoleForm role={role} />
          </CreateDialog>
          <ActionForm
            action={deleteRole.bind(null, tenant, realm.id, role.id)}
            submit={t("common.delete")}
            confirm={t("realms.role.deleteConfirm")}
            icon={<Trash2Icon />}
          />
        </div>,
      ])}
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
      <SettingsSection
        title={t("brand.appearance")}
        description={t("brand.appearanceHint")}
      >
        {people.length > 0 && (
          <form className="flex flex-wrap items-end gap-3 rounded-lg border bg-card p-4">
            <input type="hidden" name="tab" value="look" />
            <SelectField
              id="brand-scope"
              name="client"
              label={t("brand.for")}
              className="max-w-sm"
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
      </SettingsSection>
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
    <div className="flex max-w-2xl flex-col gap-8">
      <SettingsSection
        title={t("realms.endpoints")}
        description={t("realms.endpointsHint")}
      >
        <dl className="grid gap-2 text-sm">
          {(
            [
              ["Issuer", realm.issuer],
              ["Discovery", `${realm.issuer}/.well-known/openid-configuration`],
              ["Audience", realm.audience],
            ] as const
          ).map(([label, value]) => (
            <div key={label}>
              <dt className="text-muted-foreground">{label}</dt>
              <dd>
                <code className="text-xs break-all select-all">{value}</code>
              </dd>
            </div>
          ))}
        </dl>
      </SettingsSection>
      {writable && (
        <SettingsSection title={t("realms.settings")}>
          <SettingsPanel>
            <ActionForm
              action={updateRealm.bind(null, tenant, realm.id)}
              submit={t("common.save")}
              className="grid gap-4"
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
                hint={t("realms.audienceHint")}
                required
                maxLength={256}
                defaultValue={realm.audience}
              />
              <CheckboxField
                name="passwords"
                label={t("realms.passwords")}
                defaultChecked={realm.passwords}
              />
              <CheckboxField
                name="require_mfa"
                label={t("realms.requireMfa")}
                hint={t("realms.requireMfaHint")}
                defaultChecked={realm.require_mfa}
              />
              <CheckboxField
                name="sign_up"
                label={t("realms.signUp")}
                hint={t(
                  realm.mail ? "realms.signUpHint" : "realms.signUpNoMail"
                )}
                defaultChecked={realm.sign_up}
              />
            </ActionForm>
          </SettingsPanel>
        </SettingsSection>
      )}
      {writable && (
        <SettingsSection
          title={t("realms.key")}
          description={t("realms.keyHint")}
        >
          <SettingsPanel>
            <ActionForm
              action={rotateRealmKey.bind(null, tenant, realm.id)}
              submit={t("realms.keyRotate")}
              confirm={t("realms.keyConfirm")}
              variant="outline"
            />
          </SettingsPanel>
        </SettingsSection>
      )}
      {admin && (
        <SettingsSection
          title={t("realms.delete")}
          description={t("realms.deleteHint")}
        >
          <SettingsPanel>
            <ActionForm
              action={deleteRealm.bind(null, tenant, realm.id)}
              submit={t("realms.delete")}
              confirm={t("realms.deleteHint")}
              variant="destructive"
            />
          </SettingsPanel>
        </SettingsSection>
      )}
    </div>
  )
}
