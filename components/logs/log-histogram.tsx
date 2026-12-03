"use client"

import { Bar, BarChart, XAxis } from "recharts"

import {
  type ChartConfig,
  ChartContainer,
  ChartTooltip,
  ChartTooltipContent,
} from "@/components/ui/chart"
import { useI18n } from "@/lib/i18n/client"
import type { Bucket } from "@/lib/logs"

/**
 * Rows over time as thin stacked bars: the good ones in the chart colour, errors (5xx, blocked)
 * in destructive. Buckets are computed on the server from the loaded rows.
 */
export function LogHistogram({
  buckets,
  okLabel,
  errorLabel,
}: {
  buckets: Bucket[]
  okLabel: string
  /** Without it, every row counts as good (audit log). */
  errorLabel?: string
}) {
  const { locale, t } = useI18n()
  const config = {
    ok: { label: okLabel, color: "var(--chart-2)" },
    errors: { label: errorLabel ?? okLabel, color: "var(--destructive)" },
  } satisfies ChartConfig
  const span = buckets.length > 1 ? buckets.at(-1)!.at - buckets[0].at : 0
  const tick = new Intl.DateTimeFormat(
    locale,
    span > 36 * 60 * 60 * 1000
      ? { month: "short", day: "numeric" }
      : { hour: "2-digit", minute: "2-digit" }
  )
  const full = new Intl.DateTimeFormat(locale, {
    dateStyle: "short",
    timeStyle: "medium",
  })
  if (buckets.length === 0) return null
  return (
    <ChartContainer
      config={config}
      className="aspect-auto size-full"
      aria-label={t("logs.histogram")}
      role="img"
    >
      <BarChart
        data={buckets}
        margin={{ top: 2, right: 0, bottom: 0, left: 0 }}
        barCategoryGap={1}
      >
        <XAxis
          dataKey="at"
          tickLine={false}
          axisLine={false}
          minTickGap={64}
          height={16}
          tickFormatter={(at: number) => tick.format(new Date(at))}
        />
        <ChartTooltip
          cursor={false}
          content={
            <ChartTooltipContent
              labelFormatter={(_, payload) => {
                const at = payload?.[0]?.payload?.at
                return typeof at === "number" ? full.format(new Date(at)) : ""
              }}
            />
          }
        />
        <Bar
          dataKey="ok"
          stackId="r"
          fill="var(--color-ok)"
          isAnimationActive={false}
        />
        {errorLabel && (
          <Bar
            dataKey="errors"
            stackId="r"
            fill="var(--color-errors)"
            isAnimationActive={false}
          />
        )}
      </BarChart>
    </ChartContainer>
  )
}
