import { CardDescription, CardHeader, CardTitle } from "@/components/ui/card"

/** The head of a sign-in card: an icon tile, the page's h1 and one line of context. */
export function AuthHeading({
  icon,
  title,
  description,
}: {
  icon?: React.ReactNode
  title: React.ReactNode
  description?: React.ReactNode
}) {
  return (
    <CardHeader className="gap-2">
      {icon && (
        <span className="mb-3 flex size-10 items-center justify-center rounded-lg border bg-muted/50 text-muted-foreground [&_svg]:size-5">
          {icon}
        </span>
      )}
      <CardTitle>
        <h1 className="text-xl font-semibold tracking-tight">{title}</h1>
      </CardTitle>
      {description && <CardDescription>{description}</CardDescription>}
    </CardHeader>
  )
}
