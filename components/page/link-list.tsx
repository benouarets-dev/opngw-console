import { ArrowRightIcon, ChevronRightIcon, type LucideIcon } from "lucide-react"
import Link from "next/link"

import { Badge } from "@/components/ui/badge"
import { Card, CardContent, CardHeader, CardTitle } from "@/components/ui/card"

/**
 * The first entries of one kind with their count (Cloudflare home: "Workers 6 ›"): the header links
 * to the list, each row to the entry; `empty` when there is none.
 */
export function LinkListCard({
  title,
  href,
  total,
  icon: Icon,
  items,
  empty,
}: {
  title: React.ReactNode
  href: string
  total: number
  icon: LucideIcon
  items: { href: string; label: string; aside?: React.ReactNode }[]
  empty: React.ReactNode
}) {
  return (
    <Card className="gap-0 py-0">
      <CardHeader className="border-b py-3 [.border-b]:pb-3">
        <CardTitle>
          <Link
            href={href}
            className="group/link flex items-center gap-2 text-sm hover:underline-offset-4"
          >
            {title}
            <Badge variant="secondary" className="tabular-nums">
              {total}
            </Badge>
            <ChevronRightIcon className="ml-auto size-4 text-muted-foreground transition-transform group-hover/link:translate-x-0.5" />
          </Link>
        </CardTitle>
      </CardHeader>
      {items.length === 0 ? (
        <p className="px-4 py-6 text-center text-muted-foreground">{empty}</p>
      ) : (
        <ul className="divide-y">
          {items.map((item) => (
            <li key={item.href + item.label}>
              <Link
                href={item.href}
                className="flex items-center gap-3 px-4 py-2.5 transition-colors hover:bg-muted/50"
              >
                <Icon className="size-4 shrink-0 text-muted-foreground" />
                <span className="min-w-0 flex-1 truncate">{item.label}</span>
                {item.aside}
                <ChevronRightIcon className="size-4 shrink-0 text-muted-foreground" />
              </Link>
            </li>
          ))}
        </ul>
      )}
    </Card>
  )
}

/** Where to go next: a card of links with icon, title and one line each. Empty → nothing. */
export function NextSteps({
  title,
  steps,
}: {
  title: React.ReactNode
  steps: {
    href: string
    icon: LucideIcon
    title: React.ReactNode
    description: React.ReactNode
  }[]
}) {
  if (steps.length === 0) return null
  return (
    <Card className="gap-0 pb-0">
      <CardHeader className="border-b">
        <CardTitle>{title}</CardTitle>
      </CardHeader>
      <CardContent className="px-0">
        <ul className="divide-y">
          {steps.map((step) => (
            <li key={step.href}>
              <Link
                href={step.href}
                className="group/step flex items-start gap-3 px-4 py-3 transition-colors hover:bg-muted/50"
              >
                <span className="flex size-8 shrink-0 items-center justify-center rounded-md border bg-background">
                  <step.icon className="size-4 text-muted-foreground" />
                </span>
                <span className="flex min-w-0 flex-1 flex-col gap-0.5">
                  <span className="font-medium">{step.title}</span>
                  <span className="text-muted-foreground">
                    {step.description}
                  </span>
                </span>
                <ArrowRightIcon className="mt-2 size-4 shrink-0 text-muted-foreground transition-transform group-hover/step:translate-x-0.5" />
              </Link>
            </li>
          ))}
        </ul>
      </CardContent>
    </Card>
  )
}
