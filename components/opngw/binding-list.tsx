import { ArrowRightIcon, type LucideIcon, PlusIcon } from "lucide-react"

/** One binding: its resource type, its name (the prefix of its variables) and its target. */
export interface Binding {
  name: string
  /** E.g. "PostgreSQL 18", "Bucket". */
  kind: React.ReactNode
  /**
   * The resource it points to, linked where it is managed (without `href` it is shown unlinked,
   * e.g. a resource that has no page); without a target the resource is external.
   */
  target?: { label: React.ReactNode; href?: string; icon?: LucideIcon }
  /**
   * The id of the resource node it points to in the application diagram (`AppDiagram`'s
   * `resources`); without it the diagram derives the node from `target` and `kind`.
   */
  resource?: string
}

export interface BindingGroup {
  /** Component name; leave it out when the application has a single component. */
  component?: string
  bindings: Binding[]
}

/**
 * The bindings of an application's components: per binding the resource type, the binding name
 * and the resource it points to (linked where it is managed). The first row leads to where
 * bindings are declared. `linkAs` takes a framework link (e.g. Next.js `Link`).
 */
export function BindingList({
  groups,
  addHref,
  addLabel = "Add a binding",
  externalLabel = "External",
  empty = "No bindings yet.",
  linkAs: LinkAs = "a",
}: {
  /** The bindings per component. */
  groups: BindingGroup[]
  /** Where bindings are declared (e.g. the manifest); without it there is no add row. */
  addHref?: string
  addLabel?: string
  /** Shown instead of a target for an external resource. */
  externalLabel?: string
  /** Shown when no component has a binding. */
  empty?: React.ReactNode
  /** A framework link (e.g. Next.js `Link`); defaults to `<a>`. */
  linkAs?: React.ElementType
}) {
  const none = groups.every((group) => group.bindings.length === 0)
  return (
    <div data-slot="binding-list" className="divide-y">
      {addHref && (
        <LinkAs
          href={addHref}
          className="flex items-center justify-between px-3 py-2.5 text-muted-foreground transition-colors outline-none hover:bg-muted/50 hover:text-foreground focus-visible:bg-muted/50 focus-visible:ring-3 focus-visible:ring-ring/50 focus-visible:ring-inset"
        >
          {addLabel}
          <PlusIcon aria-hidden className="size-4" />
        </LinkAs>
      )}
      {none && (
        <p className="px-3 py-6 text-center text-sm text-muted-foreground">
          {empty}
        </p>
      )}
      {groups.map((group) => (
        <div key={group.component ?? ""} className="divide-y">
          {group.component && (
            <div className="bg-muted/40 px-3 py-1.5 text-xs font-medium text-muted-foreground">
              {group.component}
            </div>
          )}
          {group.bindings.map((binding) => {
            const Icon = binding.target?.icon
            return (
              <div
                key={binding.name}
                className="flex flex-col gap-1 px-3 py-2.5"
              >
                <span className="text-xs text-muted-foreground">
                  {binding.kind}
                </span>
                <span className="flex min-w-0 items-center gap-2">
                  <code
                    className="max-w-[60%] shrink-0 truncate font-mono text-xs"
                    title={binding.name}
                  >
                    {binding.name}
                  </code>
                  <ArrowRightIcon
                    aria-hidden
                    className="size-3.5 shrink-0 text-muted-foreground"
                  />
                  {binding.target?.href ? (
                    <LinkAs
                      href={binding.target.href}
                      className="flex min-w-0 items-center gap-1.5 rounded-sm outline-none hover:underline focus-visible:ring-3 focus-visible:ring-ring/50"
                    >
                      {Icon && (
                        <Icon className="size-3.5 shrink-0 text-muted-foreground" />
                      )}
                      <span className="truncate">{binding.target.label}</span>
                    </LinkAs>
                  ) : binding.target ? (
                    <span className="flex min-w-0 items-center gap-1.5">
                      {Icon && (
                        <Icon className="size-3.5 shrink-0 text-muted-foreground" />
                      )}
                      <span className="truncate">{binding.target.label}</span>
                    </span>
                  ) : (
                    <span className="truncate text-muted-foreground">
                      {externalLabel}
                    </span>
                  )}
                </span>
              </div>
            )
          })}
        </div>
      ))}
    </div>
  )
}
