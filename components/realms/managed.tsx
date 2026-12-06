import { FileLockIcon } from "lucide-react"

import { Badge } from "@/components/ui/badge"
import {
  Tooltip,
  TooltipContent,
  TooltipTrigger,
} from "@/components/ui/tooltip"
import { load } from "@/lib/control"
import type { Translate } from "@/lib/i18n"
import type { ManagedBy } from "@/lib/types"

// Roles, groups and profile fields an application's manifest defines (opngw ADR-0076 addendum
// "directory schema"): each deployment changes them, so the console shows who owns them instead
// of edit and delete actions.

/** Names of the tenant's applications by id; empty when the list cannot be read. */
export async function applicationNames(
  tenant: string
): Promise<Map<string, string>> {
  const { applications } = await load<{
    applications: { id: string; name: string }[]
  }>(`/tenants/${tenant}/applications?limit=200`).catch(() => ({
    applications: [],
  }))
  return new Map(applications.map(({ id, name }) => [id, name]))
}

/** "Managed by <application>" with the manifest resource in a tooltip. */
export function ManagedBadge({
  by,
  names,
  t,
}: {
  by: ManagedBy
  names: Map<string, string>
  t: Translate
}) {
  const application = names.get(by.application) ?? by.application
  return (
    <Tooltip>
      <TooltipTrigger
        render={
          <Badge variant="outline" className="max-w-48">
            <FileLockIcon />
            <span className="truncate">
              {t("realms.managed.by", { application })}
            </span>
          </Badge>
        }
      />
      <TooltipContent className="max-w-xs">
        {t("realms.managed.hint", { application, resource: by.resource })}
      </TooltipContent>
    </Tooltip>
  )
}

/** Stands in for the row actions of a managed entry. */
export function ManagedActions({ t }: { t: Translate }) {
  return (
    <span className="text-xs whitespace-nowrap text-muted-foreground">
      {t("realms.managed.readOnly")}
    </span>
  )
}
