import {
  Field,
  FieldContent,
  FieldDescription,
  FieldLabel,
  FieldTitle,
} from "@/components/ui/field"
import { RadioGroup, RadioGroupItem } from "@/components/ui/radio-group"
import type { Translate } from "@/lib/i18n"

export const STARTER_DATABASES = ["sqlite", "postgres", "none"] as const

/**
 * The database of a starter (`starter.database`, opngw ADR-0083 addendum) as choice cards: SQLite
 * (preselected), PostgreSQL or none, each with when to pick it. Submits `name`.
 */
export function DatabaseChoice({
  t,
  name = "database",
}: {
  t: Translate
  name?: string
}) {
  return (
    <RadioGroup
      name={name}
      defaultValue="sqlite"
      aria-label={t("apps.database")}
    >
      {STARTER_DATABASES.map((value) => (
        <FieldLabel key={value} htmlFor={`${name}-${value}`}>
          <Field orientation="horizontal">
            <FieldContent>
              <FieldTitle>{t(`apps.database.${value}`)}</FieldTitle>
              <FieldDescription>
                {t(`apps.database.${value}Hint`)}
              </FieldDescription>
            </FieldContent>
            <RadioGroupItem value={value} id={`${name}-${value}`} />
          </Field>
        </FieldLabel>
      ))}
    </RadioGroup>
  )
}
