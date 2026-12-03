import { FingerprintIcon, PencilIcon, TagsIcon, Trash2Icon } from "lucide-react"

import { ActionForm } from "@/components/page/action-form"
import { CreateDialog } from "@/components/page/create-dialog"
import { DataTable } from "@/components/page/data-table"
import { CheckboxField, SelectField, TextField } from "@/components/page/fields"
import { load } from "@/lib/control"
import { getT } from "@/lib/i18n/server"
import type {
  RealmAttribute,
  RealmAttributeValues,
  RealmProvider,
  RealmProviderLink,
} from "@/lib/types"

import {
  createRealmProvider,
  linkRealmProvider,
  removeProfileAttribute,
  removeRealmProvider,
  saveProfileAttribute,
  setProfileAttributes,
  unlinkRealmProvider,
} from "../actions"

type Directory = { tenant: string; realm: string }

export async function CreateProfileAttribute({ tenant, realm }: Directory) {
  const t = await getT()
  return (
    <CreateDialog
      trigger={t("realms.attribute.new")}
      title={t("realms.attribute.new")}
      action={saveProfileAttribute.bind(null, tenant, realm, null)}
      submit={t("common.save")}
    >
      <TextField name="key" label={t("realms.attribute.key")} required />
      <TextField
        name="label"
        label={t("common.name")}
        maxLength={80}
        required
      />
      <SelectField name="kind" label={t("realms.attribute.kind")}>
        {(["text", "integer", "boolean"] as const).map((kind) => (
          <option key={kind} value={kind}>
            {t(`realms.attribute.${kind}`)}
          </option>
        ))}
      </SelectField>
    </CreateDialog>
  )
}

export async function ProfileSchema({ tenant, realm }: Directory) {
  const [t, fields] = await Promise.all([
    getT(),
    load<RealmAttribute[]>(`/tenants/${tenant}/realms/${realm}/attributes`),
  ])
  return (
    <DataTable
      columns={[
        t("common.name"),
        t("realms.attribute.key"),
        t("realms.attribute.kind"),
        "",
      ]}
      empty={t("realms.attribute.empty")}
      rows={fields.map((field) => [
        field.label,
        field.key,
        t(`realms.attribute.${field.kind}`),
        <div key="actions" className="flex justify-end gap-1">
          <CreateDialog
            icon={<PencilIcon />}
            iconOnly
            trigger={t("realms.client.edit")}
            title={field.label}
            action={saveProfileAttribute.bind(null, tenant, realm, field)}
            submit={t("common.save")}
          >
            <TextField
              name="label"
              label={t("common.name")}
              defaultValue={field.label}
              maxLength={80}
              required
            />
          </CreateDialog>
          <ActionForm
            action={removeProfileAttribute.bind(null, tenant, realm, field.key)}
            submit={t("common.delete")}
            icon={<Trash2Icon />}
            confirm={t("realms.attribute.remove")}
          />
        </div>,
      ])}
    />
  )
}

export async function CreateIdentityProvider({
  tenant,
  realm,
  issuer,
}: Directory & { issuer: string }) {
  const t = await getT()
  return (
    <CreateDialog
      trigger={t("realms.provider.new")}
      title={t("realms.provider.new")}
      description={t("realms.provider.callback", {
        url: `${issuer}/federation/callback`,
      })}
      action={createRealmProvider.bind(null, tenant, realm)}
      submit={t("common.save")}
    >
      <TextField name="name" label={t("common.name")} maxLength={60} required />
      <TextField
        name="issuer"
        type="url"
        label={t("realms.provider.issuer")}
        maxLength={1024}
        required
      />
      <TextField
        name="client_id"
        label={t("realms.provider.clientId")}
        maxLength={255}
        required
      />
      <TextField
        name="client_secret"
        type="password"
        autoComplete="off"
        label={t("realms.provider.clientSecret")}
        maxLength={2048}
      />
      <CheckboxField name="sign_up" label={t("realms.provider.signup")} />
    </CreateDialog>
  )
}

export async function ExternalProviders({ tenant, realm }: Directory) {
  const [t, providers] = await Promise.all([
    getT(),
    load<RealmProvider[]>(`/tenants/${tenant}/realms/${realm}/providers`),
  ])
  return (
    <DataTable
      columns={[t("common.name"), t("realms.provider.issuer"), ""]}
      empty={t("realms.provider.empty")}
      rows={providers.map((provider) => [
        provider.name,
        provider.issuer,
        <div key="action" className="flex justify-end">
          <ActionForm
            action={removeRealmProvider.bind(null, tenant, realm, provider.id)}
            submit={t("common.delete")}
            icon={<Trash2Icon />}
            confirm={t("realms.provider.remove")}
          />
        </div>,
      ])}
    />
  )
}

export async function PersonProfile({
  tenant,
  realm,
  user,
  fields,
}: Directory & {
  user: string
  fields: RealmAttribute[]
}) {
  const [t, values] = await Promise.all([
    getT(),
    load<RealmAttributeValues>(
      `/tenants/${tenant}/realms/${realm}/users/${user}/attributes`
    ),
  ])
  return (
    <CreateDialog
      icon={<TagsIcon />}
      iconOnly
      trigger={t("realms.tab.attributes")}
      title={t("realms.tab.attributes")}
      action={setProfileAttributes.bind(null, tenant, realm, user, fields)}
      submit={t("common.save")}
    >
      {fields.map((field) => {
        const id = `attribute-${user}-${field.key}`
        const value = Object.hasOwn(values, field.key)
          ? String(values[field.key])
          : ""
        return field.kind === "boolean" ? (
          <SelectField
            key={field.key}
            id={id}
            name={field.key}
            label={field.label}
            defaultValue={value}
          >
            <option value="">{t("realms.attribute.unset")}</option>
            <option value="true">{t("realms.attribute.yes")}</option>
            <option value="false">{t("realms.attribute.no")}</option>
          </SelectField>
        ) : (
          <TextField
            key={field.key}
            id={id}
            name={field.key}
            label={field.label}
            type={field.kind === "integer" ? "number" : "text"}
            defaultValue={value}
            maxLength={500}
          />
        )
      })}
    </CreateDialog>
  )
}

export async function PersonProviders({
  tenant,
  realm,
  user,
  providers,
}: Directory & {
  user: string
  providers: RealmProvider[]
}) {
  const [t, links] = await Promise.all([
    getT(),
    load<RealmProviderLink[]>(
      `/tenants/${tenant}/realms/${realm}/users/${user}/providers`
    ),
  ])
  const available = providers.filter(
    (provider) => !links.some((link) => link.provider === provider.id)
  )
  return (
    <>
      {available.length > 0 && (
        <CreateDialog
          icon={<FingerprintIcon />}
          iconOnly
          trigger={t("realms.provider.link")}
          title={t("realms.provider.link")}
          action={linkRealmProvider.bind(null, tenant, realm, user)}
          submit={t("common.save")}
        >
          <SelectField name="provider" label={t("realms.tab.providers")}>
            {available.map((provider) => (
              <option key={provider.id} value={provider.id}>
                {provider.name}
              </option>
            ))}
          </SelectField>
          <TextField
            name="subject"
            label={t("realms.provider.subject")}
            maxLength={255}
            required
          />
        </CreateDialog>
      )}
      {links.map((link) => (
        <ActionForm
          key={link.provider}
          action={unlinkRealmProvider.bind(
            null,
            tenant,
            realm,
            user,
            link.provider
          )}
          submit={t("realms.provider.unlink")}
          icon={<FingerprintIcon />}
          confirm={t("realms.provider.unlinkHint", {
            provider:
              providers.find((p) => p.id === link.provider)?.name ??
              link.provider,
            subject: link.subject,
          })}
        />
      ))}
    </>
  )
}
