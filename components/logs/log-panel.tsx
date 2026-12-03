import { XIcon } from "lucide-react"
import Link from "next/link"

import {
  type FacetOption,
  FacetList,
  PanelSection,
} from "@/components/logs/facet-section"
import { Input } from "@/components/ui/input"
import { getT } from "@/lib/i18n/server"
import { RANGES, type Range } from "@/lib/logs"

/**
 * A free-text filter of the panel (request id, credential): a GET form on one parameter that keeps
 * the others, with a link that clears it. Folded unless set.
 */
export async function TextFilter({
  title,
  name,
  value,
  placeholder,
  keep,
  clearHref,
}: {
  title: string
  name: string
  value?: string
  placeholder: string
  keep: URLSearchParams
  /** This view without the filter. */
  clearHref: string
}) {
  const t = await getT()
  return (
    <PanelSection title={title} active={!!value} defaultOpen={false}>
      <form action="" key={value ?? ""} className="flex items-center gap-1">
        {[...keep.entries()]
          .filter(([k]) => k !== name)
          .map(([k, v]) => (
            <input key={k} type="hidden" name={k} value={v} />
          ))}
        <Input
          name={name}
          defaultValue={value ?? ""}
          placeholder={placeholder}
          aria-label={title}
          className="h-7 font-mono text-xs"
        />
        {value && (
          <Link
            href={clearHref}
            aria-label={t("logs.clear")}
            title={t("logs.clear")}
            className="inline-flex size-7 shrink-0 items-center justify-center rounded-md text-muted-foreground hover:bg-muted hover:text-foreground"
          >
            <XIcon className="size-3.5" />
          </Link>
        )}
      </form>
    </PanelSection>
  )
}

/** The foot of the panel: where the counts come from and a link that clears all filters. */
export async function PanelFooter({
  rows,
  clearHref,
}: {
  /** Formatted number of rows the counts are based on. */
  rows: string
  /** Set when a filter is active. */
  clearHref?: string
}) {
  const t = await getT()
  return (
    <div className="mt-auto flex flex-col gap-2 px-3 py-3 text-xs text-muted-foreground">
      {clearHref && (
        <Link
          href={clearHref}
          className="inline-flex items-center gap-1 self-start font-medium text-foreground underline-offset-4 hover:underline"
        >
          <XIcon className="size-3.5" />
          {t("logs.clearAll")}
        </Link>
      )}
      <p>{t("logs.countsNote", { count: rows })}</p>
    </div>
  )
}

/**
 * The time range of the panel: the loaded rows, or the last hour, day or week of them (the
 * control API pages by time but has no lower bound, so ranges narrow the loaded rows).
 */
export async function TimeRangeSection({
  range,
  href,
}: {
  range: Range | undefined
  /** This view with another range (`undefined`: all loaded rows). */
  href: (range: Range | undefined) => string
}) {
  const t = await getT()
  const options: FacetOption[] = [
    {
      value: "all",
      label: t("logs.range.all"),
      href: href(undefined),
      checked: !range,
    },
    ...(Object.keys(RANGES) as Range[]).map((r) => ({
      value: r,
      label: t(`logs.range.${r}`),
      href: href(r === range ? undefined : r),
      checked: r === range,
    })),
  ]
  return (
    <PanelSection title={t("logs.timeRange")} active={!!range}>
      <FacetList options={options} />
    </PanelSection>
  )
}
