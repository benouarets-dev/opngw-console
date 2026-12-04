import {
  ArrowRightIcon,
  DatabaseIcon,
  HardDriveIcon,
  KeyRoundIcon,
  ListOrderedIcon,
  type LucideIcon,
  PlusIcon,
  ShieldCheckIcon,
  WaypointsIcon,
} from "lucide-react"
import Link from "next/link"

import type { Translate } from "@/lib/i18n"
import type { ApplicationResource } from "@/lib/types"

/**
 * Where a binding's resource is managed in the console (`base` = `/t/<tenant>`); null when the
 * console has no page for it (KV namespaces and queues).
 */
export function resourceHref(
  base: string,
  resource: ApplicationResource
): string | null {
  switch (resource.kind) {
    case "bucket":
      return `${base}/storage`
    case "oidc":
      return `${base}/directories`
    case "service":
      return `${base}/applications`
    case "kv":
    case "queue":
      return null
    default:
      return `${base}/databases`
  }
}

/** The icon of a binding's resource, as on its list page. */
export function resourceIcon(resource: ApplicationResource): LucideIcon {
  switch (resource.kind) {
    case "bucket":
      return HardDriveIcon
    case "oidc":
      return ShieldCheckIcon
    case "service":
      return WaypointsIcon
    case "kv":
      return KeyRoundIcon
    case "queue":
      return ListOrderedIcon
    default:
      return DatabaseIcon
  }
}

export interface BindingGroup {
  /** Component name; left out when the application has a single component. */
  component?: string
  resources: ApplicationResource[]
}

/**
 * The bindings of an application's components: per binding the resource type, the binding name
 * (the prefix of its variables) and the resource it points to. The first row leads to where
 * bindings are declared (the manifest).
 */
export function BindingList({
  t,
  base,
  groups,
  addHref,
}: {
  t: Translate
  base: string
  groups: BindingGroup[]
  addHref: string
}) {
  return (
    <div className="divide-y">
      <Link
        href={addHref}
        className="flex items-center justify-between px-3 py-2.5 text-muted-foreground transition-colors hover:bg-muted/50 hover:text-foreground"
      >
        {t("appOverview.addBinding")}
        <PlusIcon className="size-4" />
      </Link>
      {groups.map((group) => (
        <div key={group.component ?? ""} className="divide-y">
          {group.component && (
            <div className="bg-muted/40 px-3 py-1.5 text-xs font-medium text-muted-foreground">
              {group.component}
            </div>
          )}
          {group.resources.map((resource) => {
            const Icon = resourceIcon(resource)
            const external = resource.provider === "external"
            const href = resourceHref(base, resource)
            return (
              <div
                key={resource.name}
                className="flex flex-col gap-1 px-3 py-2.5"
              >
                <span className="text-xs text-muted-foreground">
                  {t(`apps.resource.${resource.kind}`)}
                  {resource.version && ` ${resource.version}`}
                </span>
                <span className="flex min-w-0 items-center gap-2">
                  <code className="shrink-0 font-mono text-xs">
                    {resource.name}
                  </code>
                  <ArrowRightIcon
                    aria-hidden
                    className="size-3.5 shrink-0 text-muted-foreground"
                  />
                  {external ? (
                    <span className="truncate text-muted-foreground">
                      {t("apps.providerExternal")}
                    </span>
                  ) : href ? (
                    <Link
                      href={href}
                      className="flex min-w-0 items-center gap-1.5 hover:underline"
                    >
                      <Icon className="size-3.5 shrink-0 text-muted-foreground" />
                      <span className="truncate">{resource.name}</span>
                    </Link>
                  ) : (
                    <span className="flex min-w-0 items-center gap-1.5">
                      <Icon className="size-3.5 shrink-0 text-muted-foreground" />
                      <span className="truncate">{resource.name}</span>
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
