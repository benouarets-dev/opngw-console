"use client"

import { Area, AreaChart } from "recharts"

import { type ChartConfig, ChartContainer } from "@/components/ui/chart"
import { cn } from "@/lib/utils"

export interface Kpi {
  label: string
  value: React.ReactNode
  /** Short context under the value, e.g. "of 1,204 requests". */
  hint?: React.ReactNode
  /** `success`, `warning` or `danger` color the value and the sparkline. */
  tone?: "default" | "success" | "warning" | "danger"
  /** Values oldest first for a sparkline. */
  series?: number[]
}

const TONE = {
  default: "var(--chart-1)",
  success: "var(--chart-2)",
  warning: "var(--chart-3)",
  danger: "var(--chart-5)",
} as const

const VALUE = {
  default: "",
  success: "text-[color:var(--chart-2)]",
  warning: "text-[color:var(--chart-3)]",
  danger: "text-[color:var(--chart-5)]",
} as const

/**
 * Key figures as cards with a sparkline (like the Cloudflare and shadcn admin dashboards): the
 * label, a large value, context below and the trend at the bottom edge.
 */
export function KpiCards({ items }: { items: Kpi[] }) {
  return (
    <div className="grid gap-3 sm:grid-cols-2 xl:grid-cols-4">
      {items.map((item) => {
        const tone = item.tone ?? "default"
        const config = {
          v: { label: item.label, color: TONE[tone] },
        } satisfies ChartConfig
        return (
          <section
            key={item.label}
            className="flex min-h-28 flex-col overflow-hidden rounded-lg border bg-card"
          >
            <div className="flex flex-col gap-1 px-4 pt-3">
              <h3 className="text-sm text-muted-foreground">{item.label}</h3>
              <p
                className={cn(
                  "text-2xl font-semibold tracking-tight tabular-nums",
                  VALUE[tone]
                )}
              >
                {item.value}
              </p>
              {item.hint && (
                <p className="text-xs text-muted-foreground">{item.hint}</p>
              )}
            </div>
            {item.series && item.series.length > 1 && (
              <ChartContainer
                config={config}
                className="mt-auto aspect-auto h-10 w-full"
              >
                <AreaChart
                  data={item.series.map((v, i) => ({ i, v }))}
                  margin={{ top: 4, right: 0, bottom: 0, left: 0 }}
                >
                  <Area
                    dataKey="v"
                    type="monotone"
                    stroke="var(--color-v)"
                    fill="var(--color-v)"
                    fillOpacity={0.15}
                    strokeWidth={1.5}
                    isAnimationActive={false}
                  />
                </AreaChart>
              </ChartContainer>
            )}
          </section>
        )
      })}
    </div>
  )
}
