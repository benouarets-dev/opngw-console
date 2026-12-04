import {
  CursorPager as BaseCursorPager,
  Pager as BasePager,
} from "@/components/opngw/pager"
import { getT } from "@/lib/i18n/server"
import { PAGE_SIZE } from "@/lib/paging"

/** @opngw/pager in the current language and with this app's page size. */
export async function Pager(props: React.ComponentProps<typeof BasePager>) {
  const t = await getT()
  return (
    <BasePager
      size={PAGE_SIZE}
      range={(from, to, total) =>
        t("pager.range", {
          from: String(from),
          to: String(to),
          total: String(total),
        })
      }
      label={t("pager.label")}
      previousLabel={t("pager.previous")}
      nextLabel={t("pager.next")}
      {...props}
    />
  )
}

/** @opngw/pager's cursor variant in the current language. */
export async function CursorPager(
  props: React.ComponentProps<typeof BaseCursorPager>
) {
  const t = await getT()
  return (
    <BaseCursorPager
      label={t("pager.label")}
      previousLabel={t("pager.previous")}
      nextLabel={t("pager.next")}
      {...props}
    />
  )
}
