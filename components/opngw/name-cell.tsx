import type { LucideIcon } from "lucide-react"

import { cn } from "@/lib/utils"

/**
 * The first cell of a table row: the resource's icon and its name (sans, medium), a link to the
 * detail page where there is one, with optional badges after it. `linkAs` takes a framework link
 * (e.g. Next.js `Link`); it defaults to `<a>`.
 */
export function NameCell({
  icon: Icon,
  href,
  children,
  extra,
  description,
  linkAs: LinkAs = "a",
  className,
}: {
  /** The resource's icon (`size-4`, muted). */
  icon: LucideIcon
  /** The detail page; without it the name is plain text. */
  href?: string
  /** The name; truncated when the column is narrow. */
  children: React.ReactNode
  /** After the name, e.g. a badge. */
  extra?: React.ReactNode
  /** A muted second line under the name (e.g. a person's e-mail address). */
  description?: React.ReactNode
  /** A framework link (e.g. Next.js `Link`); defaults to `<a>`. */
  linkAs?: React.ElementType
  /** Classes of the cell content. */
  className?: string
}) {
  const name = href ? (
    <LinkAs
      href={href}
      className="truncate rounded-sm font-medium underline-offset-4 outline-none hover:underline focus-visible:ring-3 focus-visible:ring-ring/50"
    >
      {children}
    </LinkAs>
  ) : (
    <span
      className="truncate font-medium"
      title={typeof children === "string" ? children : undefined}
    >
      {children}
    </span>
  )
  return (
    <span className={cn("flex min-w-0 items-center gap-2", className)}>
      <Icon aria-hidden className="size-4 shrink-0 text-muted-foreground" />
      {description ? (
        <span className="flex min-w-0 flex-col">
          <span className="flex min-w-0 items-center gap-2">
            {name}
            {extra}
          </span>
          <span className="truncate text-muted-foreground">{description}</span>
        </span>
      ) : (
        <>
          {name}
          {extra}
        </>
      )}
    </span>
  )
}
