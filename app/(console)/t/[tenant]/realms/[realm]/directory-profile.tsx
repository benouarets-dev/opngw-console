import { FingerprintIcon, TagsIcon, Trash2Icon } from "lucide-react"

import { ActionForm } from "@/components/app/action-form"
import { CreateDialog } from "@/components/app/create-dialog"
import { DataTable } from "@/components/app/data-table"
import { NameCell } from "@/components/app/name-cell"
import { NewButton } from "@/components/app/new-button"
import { SelectField, TextField } from "@/components/page/fields"
import { RowActions } from "@/components/app/row-actions"
import {
  ManagedActions,
  ManagedBadge,
  applicationNames,
} from "@/components/realms/managed"
import { load } from "@/lib/control"
import { getT } from "@/lib/i18n/server"
import type {
  RealmAttribute,
  RealmAttributeValues,
  RealmProvider,
  RealmProviderLink,
} from "@/lib/types"

import {
  linkRealmProvider,
  removeProfileAttribute,
  removeRealmProvider,
  saveProfileAttribute,
  setProfileAttributes,
  unlinkRealmProvider,
} from "../actions"

type Directory = { tenant: string; realm: string }

export async function ProfileSchema({ tenant, realm }: Directory) {
  const [t, fields, names] = await Promise.all([
    getT(),
    load<RealmAttribute[]>(`/tenants/${tenant}/realms/${realm}/attributes`),
    applicationNames(tenant),
  ])
  return (
    <DataTable
      id="realm-attributes"
      columns={[
        { id: "name", header: t("common.name"), sortable: true },
        { id: "key", header: t("realms.attribute.key"), sortable: true },
        { id: "kind", header: t("realms.attribute.kind") },
        { id: "actions", header: "", align: "right", className: "w-0" },
      ]}
      empty={t("realms.attribute.empty")}
      emptyIcon={TagsIcon}
      emptyAction={
        <NewButton href={`/t/${tenant}/realms/${realm}/attributes/new`}>
          {t("realms.attribute.new")}
        </NewButton>
      }
      rows={fields.map((field) => ({
        id: field.key,
        sortValues: { name: field.label, key: field.key },
        cells: {
          name: (
            <NameCell
              icon={TagsIcon}
              extra={
                field.managed_by && (
                  <ManagedBadge by={field.managed_by} names={names} t={t} />
                )
              }
            >
              {field.label}
            </NameCell>
          ),
          key: (
            <code className="font-mono text-xs text-muted-foreground">
              {field.key}
            </code>
          ),
          kind: t(`realms.attribute.${field.kind}`),
          actions: field.managed_by ? (
            <ManagedActions t={t} />
          ) : (
            <RowActions
              label={field.label}
              actions={[
                {
                  kind: "form",
                  label: t("realms.client.edit"),
                  title: field.label,
                  action: saveProfileAttribute.bind(null, tenant, realm, field),
                  submit: t("common.save"),
                  fields: (
                    <TextField
                      name="label"
                      label={t("common.name")}
                      defaultValue={field.label}
                      maxLength={80}
                      required
                    />
                  ),
                },
                {
                  label: t("common.delete"),
                  action: removeProfileAttribute.bind(
                    null,
                    tenant,
                    realm,
                    field.key
                  ),
                  confirm: t("realms.attribute.remove"),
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

export async function ExternalProviders({ tenant, realm }: Directory) {
  const [t, providers] = await Promise.all([
    getT(),
    load<RealmProvider[]>(`/tenants/${tenant}/realms/${realm}/providers`),
  ])
  return (
    <DataTable
      id="realm-providers"
      columns={[
        { id: "name", header: t("common.name"), sortable: true },
        { id: "issuer", header: t("realms.provider.issuer"), sortable: true },
        { id: "actions", header: "", align: "right", className: "w-0" },
      ]}
      empty={t("realms.provider.empty")}
      emptyIcon={FingerprintIcon}
      emptyAction={
        <NewButton href={`/t/${tenant}/realms/${realm}/providers/new`}>
          {t("realms.provider.new")}
        </NewButton>
      }
      rows={providers.map((provider) => ({
        id: provider.id,
        sortValues: { name: provider.name, issuer: provider.issuer },
        cells: {
          name: <NameCell icon={FingerprintIcon}>{provider.name}</NameCell>,
          issuer: (
            <code className="font-mono text-xs text-muted-foreground">
              {provider.issuer}
            </code>
          ),
          actions: (
            <ActionForm
              action={removeRealmProvider.bind(
                null,
                tenant,
                realm,
                provider.id
              )}
              submit={t("common.delete")}
              variant="destructive"
              icon={<Trash2Icon />}
              confirm={t("realms.provider.remove")}
            />
          ),
        },
      }))}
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
