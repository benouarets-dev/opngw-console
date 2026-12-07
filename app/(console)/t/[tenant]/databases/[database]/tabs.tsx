import { LinkTabs } from "@/components/app/link-tabs"
import { getT } from "@/lib/i18n/server"

/**
 * Overview, schema, branches, replicas and advisors of a SQLite database. Branches belong to an
 * application's environments, so a standalone database (`application: null`) has no branches tab.
 */
export async function DatabaseTabs({
  tenant,
  database,
  value,
  standalone = false,
}: {
  tenant: string
  database: string
  standalone?: boolean
  value: "overview" | "schema" | "branches" | "replicas" | "advisors"
}) {
  const t = await getT()
  const base = `/t/${tenant}/databases/${database}`
  return (
    <LinkTabs
      value={value}
      label={t("databases.sections")}
      tabs={[
        { value: "overview", label: t("databases.overview"), href: base },
        { value: "schema", label: t("schema.title"), href: `${base}/schema` },
        ...(standalone
          ? []
          : [
              {
                value: "branches",
                label: t("dbBranches.title"),
                href: `${base}/branches`,
              },
            ]),
        {
          value: "replicas",
          label: t("databases.replicas"),
          href: `${base}/replicas`,
        },
        {
          value: "advisors",
          label: t("databases.advisors"),
          href: `${base}/advisors`,
        },
      ]}
    />
  )
}
