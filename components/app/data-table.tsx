import { ScrollLink } from "@/components/app/link"
import { DataTable as BaseDataTable } from "@/components/opngw/data-table"
import { getT } from "@/lib/i18n/server"

export type {
  DataTableColumn,
  DataTableRow,
  SortValue,
} from "@/components/opngw/data-table"

/** @opngw/data-table with the Columns menu in the current language and sorting links. */
export async function DataTable(
  props: React.ComponentProps<typeof BaseDataTable>
) {
  const t = await getT()
  return (
    <BaseDataTable
      columnsLabel={t("table.columns")}
      showColumnsLabel={t("table.showColumns")}
      linkAs={ScrollLink}
      {...props}
    />
  )
}
