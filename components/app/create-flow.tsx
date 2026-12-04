"use client"

import { SparklesIcon } from "lucide-react"
import Link from "next/link"
import { useParams, useRouter } from "next/navigation"

import { Mark } from "@/components/brand"
import { useActionFormLabels } from "@/components/app/action-form"
import { OrgSwitcher } from "@/components/app/org-switcher"
import { useSignedIn } from "@/components/page/create-context"
import { CreateFlow as BaseCreateFlow } from "@/components/opngw/create-flow"
import { Button } from "@/components/ui/button"
import {
  Tooltip,
  TooltipContent,
  TooltipTrigger,
} from "@/components/ui/tooltip"
import { useI18n } from "@/lib/i18n/client"

export type { CreateStep } from "@/components/opngw/create-flow"

/**
 * @opngw/create-flow as a page of the console: the organization switcher on the left (or, without
 * a signed-in person in the create context, the mark and the context), "Ask AI" (coming soon),
 * Next.js navigation and the texts of this app.
 */
export function CreateFlow(props: React.ComponentProps<typeof BaseCreateFlow>) {
  const { t } = useI18n()
  const router = useRouter()
  const me = useSignedIn()
  const params = useParams<{ tenant?: string }>()
  const labels = useActionFormLabels()
  return (
    <BaseCreateFlow
      brand={
        me ? (
          <OrgSwitcher me={me} current={params.tenant} plain />
        ) : (
          <Link
            href={props.cancelHref}
            className="flex min-w-0 items-center gap-3 text-sm font-medium"
          >
            <Mark className="size-6 shrink-0" />
            <span className="truncate">{props.context}</span>
          </Link>
        )
      }
      actions={
        <Tooltip>
          <TooltipTrigger
            render={<span className="inline-flex" tabIndex={0} />}
          >
            <Button variant="ghost" size="sm" disabled>
              <SparklesIcon data-icon="inline-start" />
              {t("create.askAi")}
            </Button>
          </TooltipTrigger>
          <TooltipContent>{t("nav.agentSoon")}</TooltipContent>
        </Tooltip>
      }
      onDone={router.push}
      linkAs={Link}
      {...props}
      labels={{
        ...labels,
        back: t("common.back"),
        next: t("common.next"),
        done: t("common.done"),
        close: t("common.close"),
        ...props.labels,
      }}
    />
  )
}
