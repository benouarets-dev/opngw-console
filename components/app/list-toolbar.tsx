import { ScrollLink } from "@/components/app/link"
import { ListToolbar as BaseListToolbar } from "@/components/opngw/list-toolbar"
import { getT } from "@/lib/i18n/server"

export type { ListFilter } from "@/components/opngw/list-toolbar"

/** @opngw/list-toolbar in the current language; its links keep the scroll position. */
export async function ListToolbar(
  props: React.ComponentProps<typeof BaseListToolbar>
) {
  const t = await getT()
  return (
    <BaseListToolbar
      linkAs={ScrollLink}
      {...props}
      labels={{
        search: t("search.table"),
        filter: t("filter.title"),
        filterBy: t("filter.by"),
        all: t("filter.all"),
        sortBy: t("filter.sortBy"),
        grid: t("view.grid"),
        list: t("view.list"),
        ...props.labels,
      }}
    />
  )
}
