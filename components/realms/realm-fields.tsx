import { CheckboxField, SelectField } from "@/components/page/fields"
import { FieldLegend, FieldSet } from "@/components/ui/field"
import { getLocale, getT } from "@/lib/i18n/server"
import type { Realm, RealmRole } from "@/lib/types"

/** Language of a mail, or the link instead of one. */
export async function MailFields({ realm, id }: { realm: Realm; id: string }) {
  const [t, locale] = await Promise.all([getT(), getLocale()])
  if (!realm.mail) return null
  return (
    <>
      <SelectField
        id={`language-${id}`}
        name="language"
        label={t("realms.mailLanguage")}
        defaultValue={locale}
      >
        <option value="de">Deutsch</option>
        <option value="en">English</option>
      </SelectField>
      <CheckboxField
        id={`show-${id}`}
        name="show"
        label={t("realms.mailShow")}
      />
    </>
  )
}

/** Roles to choose from; `chosen` are set. */
export async function RoleFields({
  roles,
  chosen = [],
  id,
}: {
  roles: RealmRole[]
  chosen?: string[]
  id: string
}) {
  const t = await getT()
  if (roles.length === 0)
    return (
      <p className="text-sm text-muted-foreground">{t("realms.role.none")}</p>
    )
  return (
    <FieldSet>
      <FieldLegend variant="label">{t("realms.tab.roles")}</FieldLegend>
      {roles.map((role) => (
        <CheckboxField
          key={role.id}
          id={`role-${id}-${role.id}`}
          name="roles"
          value={role.id}
          label={role.name}
          description={
            role.description || role.permissions.join(" ") || undefined
          }
          defaultChecked={chosen.includes(role.id)}
        />
      ))}
    </FieldSet>
  )
}
