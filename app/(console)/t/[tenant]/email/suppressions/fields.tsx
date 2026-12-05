import { SelectField, TextField } from "@/components/page/fields"
import type { Translate } from "@/lib/i18n"

// Form fields of the suppression forms (ADR-0117 §6), read by the actions' `expiryOf` and
// `scopeOf`. Plain fields without client code; `prefix` separates the bulk import's defaults
// and `id` the forms that share a page.

/**
 * An expiry: a preset, never, or a custom time (read as UTC). `keep` adds "Keep" as the default
 * (edits); otherwise "Never" is the default.
 */
export function ExpiryFields({
  t,
  name = "expires",
  id = name,
  keep,
}: {
  t: Translate
  name?: string
  id?: string
  keep?: boolean
}) {
  return (
    <div className="grid gap-4 sm:grid-cols-2">
      <SelectField
        name={name}
        id={id}
        label={t("email.suppression.expires")}
        defaultValue={keep ? "keep" : "never"}
        options={[
          ...(keep
            ? [{ value: "keep", label: t("email.suppression.expiryKeep") }]
            : []),
          { value: "never", label: t("email.suppression.never") },
          { value: "1d", label: t("email.suppression.expiry1d") },
          { value: "7d", label: t("email.suppression.expiry7d") },
          { value: "30d", label: t("email.suppression.expiry30d") },
          { value: "90d", label: t("email.suppression.expiry90d") },
          { value: "365d", label: t("email.suppression.expiry365d") },
          { value: "custom", label: t("email.suppression.expiryCustom") },
        ]}
      />
      <TextField
        name={`${name}_custom`}
        id={`${id}_custom`}
        label={t("email.suppression.customExpiry")}
        description={t("email.suppression.customExpiryHint")}
        type="datetime-local"
      />
    </div>
  )
}

/**
 * A scope: the whole tenant (`account`) or one sending domain, offered from the tenant's domains
 * and free to type.
 */
export function ScopeFields({
  t,
  domains,
  prefix = "",
}: {
  t: Translate
  domains: string[]
  prefix?: string
}) {
  const list = `${prefix}scope-domains`
  return (
    <div className="grid gap-4 sm:grid-cols-2">
      <SelectField
        name={`${prefix}scope_type`}
        label={t("email.suppression.scope")}
        defaultValue="account"
        options={[
          { value: "account", label: t("email.suppression.scope.account") },
          {
            value: "sending_domain",
            label: t("email.suppression.scope.sending_domain"),
          },
        ]}
      />
      <TextField
        name={`${prefix}scope_value`}
        label={t("email.suppression.scopeDomain")}
        description={t("email.suppression.scopeDomainHint")}
        list={list}
        maxLength={253}
        autoComplete="off"
        placeholder="mail.example.com"
      />
      <datalist id={list}>
        {domains.map((d) => (
          <option key={d} value={d} />
        ))}
      </datalist>
    </div>
  )
}
