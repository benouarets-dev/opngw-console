import type { LucideIcon } from "lucide-react"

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
}: {
  icon: LucideIcon
  href?: string
  children: React.ReactNode
  /** After the name, e.g. a badge. */
  extra?: React.ReactNode
  /** A muted second line under the name (e.g. a person's e-mail address). */
  description?: React.ReactNode
  linkAs?: React.ElementType
}) {
  const name = href ? (
    <LinkAs
      href={href}
      className="truncate font-medium underline-offset-4 hover:underline"
    >
      {children}
    </LinkAs>
  ) : (
    <span className="truncate font-medium">{children}</span>
  )
  return (
    <span className="flex min-w-0 items-center gap-2">
      <Icon className="size-4 shrink-0 text-muted-foreground" />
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
