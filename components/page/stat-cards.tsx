"use client"

import { Area, AreaChart } from "recharts"

import { Badge } from "@/components/ui/badge"
import {
  Card,
  CardAction,
  CardDescription,
  CardFooter,
  CardHeader,
  CardTitle,
} from "@/components/ui/card"
import { type ChartConfig, ChartContainer } from "@/components/ui/chart"
import { cn } from "@/lib/utils"

export interface Stat {
  label: string
  value: React.ReactNode
  /** Small badge on the right, e.g. a change against the previous period. */
  delta?: { text: string; tone: "up" | "down" | "neutral" }
  hint?: React.ReactNode
  tone?: "default" | "success" | "warning" | "danger"
  /** Values oldest first for a sparkline. */
  series?: number[]
}

const COLOR = {
  default: "var(--chart-1)",
  success: "var(--success)",
  warning: "var(--warning)",
  danger: "var(--destructive)",
} as const

const TEXT = {
  default: "",
  success: "text-success",
  warning: "text-warning",
  danger: "text-destructive",
} as const

/** Key figures as cards (shadcn dashboard-01): label, large value, change, hint, sparkline. */
export function StatCards({ items }: { items: Stat[] }) {
  return (
    <div className="grid grid-cols-1 gap-4 sm:grid-cols-2 xl:grid-cols-4">
      {items.map((item) => {
        const tone = item.tone ?? "default"
        const config = {
          v: { label: item.label, color: COLOR[tone] },
        } satisfies ChartConfig
        return (
          <Card key={item.label} className="gap-3 overflow-hidden pb-0">
            <CardHeader>
              <CardDescription>{item.label}</CardDescription>
              <CardTitle
                className={cn(
                  "text-2xl font-semibold tabular-nums @[250px]/card:text-3xl",
                  TEXT[tone]
                )}
              >
                {item.value}
              </CardTitle>
              {item.delta && (
                <CardAction>
                  <Badge
                    variant="outline"
                    className={cn(
                      item.delta.tone === "up" &&
                        "border-success/30 text-success",
                      item.delta.tone === "down" &&
                        "border-destructive/30 text-destructive"
                    )}
                  >
                    {item.delta.text}
                  </Badge>
                </CardAction>
              )}
            </CardHeader>
            {item.hint && (
              <CardFooter className="text-sm text-muted-foreground">
                {item.hint}
              </CardFooter>
            )}
            {item.series && item.series.length > 1 ? (
              <ChartContainer
                config={config}
                className="mt-auto aspect-auto h-12 w-full"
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
            ) : (
              <div className="pb-6" />
            )}
          </Card>
        )
      })}
    </div>
  )
}
