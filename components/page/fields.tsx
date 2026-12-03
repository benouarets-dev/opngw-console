import { Field, FieldDescription, FieldLabel } from "@/components/ui/field"
import { Input } from "@/components/ui/input"
import { NativeSelect, NativeSelectOption } from "@/components/ui/native-select"
import { Textarea } from "@/components/ui/textarea"

// Form fields for Server Action forms (plain inputs, read from FormData).

type Common = {
  name: string
  label: React.ReactNode
  description?: React.ReactNode
  required?: boolean
  disabled?: boolean
}

export function TextField({
  name,
  label,
  description,
  required,
  disabled,
  ...input
}: Common & Omit<React.ComponentProps<typeof Input>, "name">) {
  return (
    <Field data-disabled={disabled || undefined}>
      <FieldLabel htmlFor={name}>{label}</FieldLabel>
      <Input
        id={name}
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
  ...input
}: Common & Omit<React.ComponentProps<typeof Textarea>, "name">) {
  return (
    <Field data-disabled={disabled || undefined}>
      <FieldLabel htmlFor={name}>{label}</FieldLabel>
      <Textarea
        id={name}
        name={name}
        required={required}
        disabled={disabled}
        {...input}
      />
      {description && <FieldDescription>{description}</FieldDescription>}
    </Field>
  )
}

export function SelectField({
  name,
  label,
  description,
  required,
  disabled,
  defaultValue,
  options,
}: Common & {
  defaultValue?: string
  options: { value: string; label: React.ReactNode }[]
}) {
  return (
    <Field data-disabled={disabled || undefined}>
      <FieldLabel htmlFor={name}>{label}</FieldLabel>
      <NativeSelect
        id={name}
        name={name}
        required={required}
        disabled={disabled}
        defaultValue={defaultValue}
        className="w-full"
      >
        {options.map((o) => (
          <NativeSelectOption key={o.value} value={o.value}>
            {o.label}
          </NativeSelectOption>
        ))}
      </NativeSelect>
      {description && <FieldDescription>{description}</FieldDescription>}
    </Field>
  )
}
