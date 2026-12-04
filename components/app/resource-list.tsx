import { ScrollLink } from "@/components/app/link"
import { ResourceList as BaseResourceList } from "@/components/opngw/resource-list"
import { getT } from "@/lib/i18n/server"

/** @opngw/resource-list in the current language, with sorting links. */
export async function ResourceList(
  props: React.ComponentProps<typeof BaseResourceList>
) {
  const t = await getT()
  return (
    <BaseResourceList
      noMatch={t("search.empty")}
      columnsLabel={t("table.columns")}
      showColumnsLabel={t("table.showColumns")}
      linkAs={ScrollLink}
      {...props}
    />
  )
}
