import { DatabaseChoice } from "@/components/apps/database-choice"
import { CreateFlow } from "@/components/page/create-flow"
import { SelectField, TextField } from "@/components/page/fields"
import { getT } from "@/lib/i18n/server"
import { getTenant } from "@/lib/session"

import { createApplication } from "@/app/(console)/t/[tenant]/applications/actions"

/** Presets by the kind of component they build (ADR-0052). */
const PRESETS = {
  application: ["nextjs", "astro", "vinext", "angular", "static"],
  api: ["go", "fastapi", "hono", "express"],
  workflow: ["python", "typescript"],
} as const

const KINDS = ["api", "application", "workflow"] as const

/** A new application of the tenant from a starter; opens the application when created. */
export default async function NewApplicationPage({
  params,
}: {
  params: Promise<{ tenant: string }>
}) {
  const { tenant } = await params
  const [{ organization, entry }, t] = await Promise.all([
    getTenant(tenant),
    getT(),
  ])
  return (
    <CreateFlow
      title={t("apps.new")}
      description={t("apps.newHint")}
      context={`${organization.name} · ${entry.tenant.name}`}
      action={createApplication.bind(null, tenant)}
      submit={t("common.create")}
      cancelHref={`/t/${tenant}/applications`}
      steps={[
        {
          value: "name",
          label: t("common.name"),
          content: (
            <TextField
              name="name"
              label={t("common.name")}
              required
              maxLength={63}
              pattern="[a-z][a-z0-9\-]*"
              placeholder="shop"
            />
          ),
        },
        {
          value: "kind",
          label: t("apps.kind"),
          content: (
            <>
              <SelectField
                name="kind"
                label={t("apps.kind")}
                required
                options={KINDS.map((kind) => ({
                  value: kind,
                  label: t(`apps.kind.${kind}`),
                }))}
              />
              <SelectField
                name="preset"
                label={t("apps.preset")}
                description={t("apps.presetHint")}
                options={[
                  { value: "", label: t("apps.preset.none") },
                  ...KINDS.map((kind) => ({
                    group: t(`apps.kind.${kind}`),
                    options: PRESETS[kind].map((p) => ({ value: p, label: p })),
                  })),
                ]}
              />
            </>
          ),
        },
        {
          value: "database",
          label: t("apps.database"),
          description: t("apps.databaseHint"),
          content: <DatabaseChoice t={t} />,
        },
      ]}
    />
  )
}
