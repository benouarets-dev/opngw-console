import {
  CheckboxField,
  SelectField,
  TextAreaField,
  TextField,
} from "@/components/page/fields"
import { getT } from "@/lib/i18n/server"
import type { TurnstileWidget } from "@/lib/types"

// Pieces shared by the Turnstile pages (opngw ADR-0160).

export const MODES = ["managed", "non-interactive", "invisible"] as const

/** The fields of a widget, empty or filled with `widget`. */
export async function WidgetFields({ widget }: { widget?: TurnstileWidget }) {
  const t = await getT()
  const id = (name: string) => `turnstile-${widget ? "edit" : "new"}-${name}`
  return (
    <div className="grid gap-4 md:grid-cols-2">
      <TextField
        name="name"
        id={id("name")}
        required
        maxLength={254}
        defaultValue={widget?.name ?? ""}
        label={t("common.name")}
      />
      <SelectField
        name="mode"
        id={id("mode")}
        defaultValue={widget?.mode ?? "managed"}
        label={t("turnstile.mode")}
        description={t("turnstile.modeHint")}
        options={MODES.map((m) => ({
          value: m,
          label: t(`turnstile.modes.${m}`),
        }))}
      />
      <TextAreaField
        name="domains"
        id={id("domains")}
        rows={3}
        defaultValue={widget?.domains.join("\n") ?? ""}
        placeholder={"example.com\nshop.example.org"}
        label={t("turnstile.domains")}
        description={t("turnstile.domainsHint")}
      />
      <div className="flex flex-col gap-4">
        <TextField
          name="difficulty"
          id={id("difficulty")}
          type="number"
          min={12}
          max={22}
          defaultValue={String(widget?.difficulty ?? 16)}
          label={t("turnstile.difficulty")}
          description={t("turnstile.difficultyHint")}
        />
        <CheckboxField
          name="ephemeral_id"
          id={id("ephemeral-id")}
          defaultChecked={widget?.ephemeral_id ?? false}
          label={t("turnstile.ephemeralId")}
          description={t("turnstile.ephemeralIdHint")}
        />
      </div>
    </div>
  )
}
