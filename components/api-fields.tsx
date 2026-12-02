import { FormTagInput } from "@/components/form-controls"
import {
  CheckboxField,
  SelectField,
  TextAreaField,
  TextField,
} from "@/components/field"
import { FieldDescription } from "@/components/ui/field"
import { getT } from "@/lib/i18n/server"

/** Access rule of a route (default-deny): API key, OAuth, both or public, with scopes. */
export async function AccessFields({
  directories,
}: {
  directories: { id: string; name: string }[]
}) {
  const t = await getT()
  return (
    <>
      <FieldDescription>{t("access.denyHint")}</FieldDescription>
      <SelectField
        id="access"
        label={t("access.title")}
        name="access"
        defaultValue="api_key"
        required
      >
        <option value="api_key">{t("access.apiKey")}</option>
        {directories.length > 0 && (
          <option value="oauth">{t("access.oauth")}</option>
        )}
        {directories.length > 0 && (
          <option value="both">{t("access.apiKeyOrOAuth")}</option>
        )}
        <option value="public">{t("access.public")}</option>
      </SelectField>
      {directories.length > 0 ? (
        <SelectField
          id="directory_id"
          label={t("access.directory")}
          name="directory_id"
        >
          {directories.map((d) => (
            <option key={d.id} value={d.id}>
              {d.name}
            </option>
          ))}
        </SelectField>
      ) : (
        <FieldDescription>{t("access.needDirectory")}</FieldDescription>
      )}
      <FormTagInput
        name="scopes"
        label={t("access.scopes")}
        description={t("access.scopesHint")}
        placeholder="users:read"
      />
      {directories.length > 0 && (
        <>
          <FormTagInput
            name="permissions"
            label={t("access.permissions")}
            description={t("access.permissionsHint")}
            placeholder="invoices:read"
          />
          <CheckboxField
            name="organization"
            label={t("access.organization")}
            hint={t("access.organizationHint")}
          />
        </>
      )}
    </>
  )
}

/** OpenAPI document (file or pasted, JSON or YAML) and its validation mode. */
export async function SchemaFields({
  id,
  mode = "monitor",
}: {
  id: string
  mode?: string
}) {
  const t = await getT()
  return (
    <>
      <SelectField
        id={`schema-mode-${id}`}
        label={t("waf.mode")}
        name="mode"
        defaultValue={mode}
      >
        <option value="monitor">{t("waf.monitor")}</option>
        <option value="block">{t("apis.blockInvalid")}</option>
        <option value="off">{t("waf.off")}</option>
      </SelectField>
      <TextField
        name="file"
        type="file"
        accept=".json,.yaml,.yml,application/json,application/yaml"
        label={t("apis.schemaFile")}
      />
      <TextAreaField
        name="document"
        label={t("apis.schemaPaste")}
        rows={8}
        className="font-mono text-xs"
        placeholder={"openapi: 3.1.0\npaths:\n  /users/{id}:\n    get: …"}
      />
    </>
  )
}
