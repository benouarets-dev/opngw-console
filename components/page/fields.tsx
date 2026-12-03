import { Checkbox } from "@/components/ui/checkbox"
import {
  Field,
  FieldContent,
  FieldDescription,
  FieldLabel,
} from "@/components/ui/field"
import { Input } from "@/components/ui/input"
import {
  NativeSelect,
  NativeSelectOptGroup,
  NativeSelectOption,
} from "@/components/ui/native-select"
import { Textarea } from "@/components/ui/textarea"

// Form fields for Server Action forms (plain inputs, read from FormData). `id` defaults to `name`;
// pass one when two forms on a page share a field name.

type Common = {
  name: string
  label: React.ReactNode
  description?: React.ReactNode
  required?: boolean
  disabled?: boolean
  id?: string
}

export function TextField({
  name,
  label,
  description,
  required,
  disabled,
  id = name,
  ...input
}: Common & Omit<React.ComponentProps<typeof Input>, "name" | "id">) {
  return (
    <Field data-disabled={disabled || undefined}>
      <FieldLabel htmlFor={id}>{label}</FieldLabel>
      <Input
        id={id}
        name={name}
        required={required}
        disabled={disabled}
        {...input}
      />
      {description && <FieldDescription>{description}</FieldDescription>}
    </Field>
  )
}

export function TextAreaField({
  name,
  label,
  description,
  required,
  disabled,
  id = name,
  ...input
}: Common & Omit<React.ComponentProps<typeof Textarea>, "name" | "id">) {
  return (
    <Field data-disabled={disabled || undefined}>
      <FieldLabel htmlFor={id}>{label}</FieldLabel>
      <Textarea
        id={id}
        name={name}
        required={required}
        disabled={disabled}
        {...input}
      />
      {description && <FieldDescription>{description}</FieldDescription>}
    </Field>
  )
}

export interface SelectOption {
  value: string
  label: React.ReactNode
}

/**
 * A native select; an entry with `options` is an option group. Plain `<option>` children work as
 * well (instead of `options`).
 */
export function SelectField({
  name,
  label,
  description,
  required,
  disabled,
  id = name,
  defaultValue,
  options = [],
  children,
}: Common & {
  defaultValue?: string
  options?: (SelectOption | { group: string; options: SelectOption[] })[]
  children?: React.ReactNode
}) {
  return (
    <Field data-disabled={disabled || undefined}>
      <FieldLabel htmlFor={id}>{label}</FieldLabel>
      <NativeSelect
        id={id}
        name={name}
        required={required}
        disabled={disabled}
        defaultValue={defaultValue}
        className="w-full"
      >
        {children}
        {options.map((o) =>
          "group" in o ? (
            <NativeSelectOptGroup key={o.group} label={o.group}>
              {o.options.map((option) => (
                <NativeSelectOption key={option.value} value={option.value}>
                  {option.label}
                </NativeSelectOption>
              ))}
            </NativeSelectOptGroup>
          ) : (
            <NativeSelectOption key={o.value} value={o.value}>
              {o.label}
            </NativeSelectOption>
          )
        )}
      </NativeSelect>
      {description && <FieldDescription>{description}</FieldDescription>}
    </Field>
  )
}

/** A checkbox with its label on the right; submits `value` (default "on") while checked. */
export function CheckboxField({
  name,
  label,
  description,
  required,
  disabled,
  id = name,
  defaultChecked,
  value,
}: Common & { defaultChecked?: boolean; value?: string }) {
  return (
    <Field orientation="horizontal" data-disabled={disabled || undefined}>
      <Checkbox
        id={id}
        name={name}
        value={value}
        defaultChecked={defaultChecked}
        required={required}
        disabled={disabled}
      />
      <FieldContent>
        <FieldLabel htmlFor={id} className="font-normal">
          {label}
        </FieldLabel>
        {description && <FieldDescription>{description}</FieldDescription>}
      </FieldContent>
    </Field>
  )
}

/** The organization of a new resource: a hidden field with one, a select with several. */
export function OrganizationField({
  label,
  organizations,
}: {
  label: string
  organizations: { id: string; name: string }[]
}) {
  if (organizations.length === 1) {
    return (
      <input type="hidden" name="organization" value={organizations[0].id} />
    )
  }
  return (
    <SelectField
      name="organization"
      label={label}
      required
      options={organizations.map((o) => ({ value: o.id, label: o.name }))}
    />
  )
}
