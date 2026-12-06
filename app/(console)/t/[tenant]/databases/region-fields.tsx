import { CheckboxField, SelectField, TextField } from "@/components/page/fields"
import { FieldDescription, FieldLegend, FieldSet } from "@/components/ui/field"
import { ApiError, load } from "@/lib/control"
import { getT } from "@/lib/i18n/server"
import type { DatabaseRegions } from "@/lib/types"

/**
 * The region pickers of a SQLite database's read replication (opngw ADR-0125 addendum), fed by
 * the regions of the approved database nodes: the primary region (a select preselected with the
 * default region while the database is new, fixed afterwards) and the replica regions as
 * checkboxes (none: every region). Nodes without a region are noted. Submits `primary_region`
 * and `regions` (one entry per region) for `readReplication`.
 */
export async function RegionFields({
  tenant,
  primary,
  selected = [],
  disabled = false,
}: {
  tenant: string
  /** `choose` on creation; otherwise the region the primary was given (absent: any). */
  primary: "choose" | { fixed: string | undefined }
  /** Replica regions chosen so far. */
  selected?: string[]
  disabled?: boolean
}) {
  const t = await getT()
  let regions: DatabaseRegions = {
    regions: [],
    default_region: null,
    nodes_without_region: 0,
  }
  try {
    regions = await load<DatabaseRegions>(
      `/tenants/${tenant}/databases/regions`
    )
  } catch (error) {
    // Without the list the fields still work; every region is then "any".
    if (!(error instanceof ApiError)) throw error
  }
  const label = (region: string, nodes: number) =>
    t("databases.regionNodes", { region, count: nodes })
  // Regions chosen earlier whose nodes are gone stay selectable, so saving keeps them.
  const known = new Set(regions.regions.map((r) => r.region))
  const choices = [
    ...regions.regions.map((r) => ({
      value: r.region,
      label: label(r.region, r.nodes),
    })),
    ...selected
      .filter((r) => !known.has(r))
      .map((r) => ({ value: r, label: label(r, 0) })),
  ]
  return (
    <>
      {primary === "choose" ? (
        <SelectField
          name="primary_region"
          label={t("databases.primaryRegion")}
          description={t("databases.primaryRegionHint")}
          disabled={disabled}
          defaultValue={regions.default_region ?? ""}
          options={[
            { value: "", label: t("databases.anyRegion") },
            ...regions.regions.map((r) => ({
              value: r.region,
              label:
                r.region === regions.default_region
                  ? `${label(r.region, r.nodes)} · ${t("databases.defaultRegion")}`
                  : label(r.region, r.nodes),
            })),
          ]}
        />
      ) : (
        <>
          <TextField
            name="primary_region_view"
            label={t("databases.primaryRegion")}
            description={t("databases.primaryRegionFixed")}
            disabled
            defaultValue={primary.fixed ?? t("databases.anyRegion")}
          />
          {primary.fixed && (
            <input type="hidden" name="primary_region" value={primary.fixed} />
          )}
        </>
      )}
      <FieldSet className="gap-3">
        <FieldLegend variant="label">
          {t("databases.replicaRegions")}
        </FieldLegend>
        <FieldDescription>{t("databases.replicaRegionsHint")}</FieldDescription>
        {choices.length === 0 ? (
          <FieldDescription>{t("databases.noRegions")}</FieldDescription>
        ) : (
          choices.map((choice) => (
            <CheckboxField
              key={choice.value}
              id={`region-${choice.value}`}
              name="regions"
              value={choice.value}
              label={choice.label}
              disabled={disabled}
              defaultChecked={selected.includes(choice.value)}
            />
          ))
        )}
      </FieldSet>
      {regions.nodes_without_region > 0 && (
        <FieldDescription>
          {t("databases.nodesWithoutRegion", {
            count: regions.nodes_without_region,
          })}
        </FieldDescription>
      )}
    </>
  )
}
