"use client"

import { BotIcon, CircleHelpIcon } from "lucide-react"

import { Button } from "@/components/ui/button"
import {
  Tooltip,
  TooltipContent,
  TooltipTrigger,
} from "@/components/ui/tooltip"
import { useI18n } from "@/lib/i18n/client"

/** The guides of opngw. */
export const DOCS_URL =
  "https://github.com/benouarets-dev/opngw/tree/main/docs/guides"

/** The two icon buttons at the right of the top bar: the docs and the coming AI agent. */
export function HelpButtons() {
  const { t } = useI18n()
  return (
    <>
      <Tooltip>
        <TooltipTrigger
          render={
            <Button
              variant="ghost"
              size="icon-sm"
              nativeButton={false}
              aria-label={t("nav.docs")}
              render={<a href={DOCS_URL} target="_blank" rel="noreferrer" />}
            />
          }
        >
          <CircleHelpIcon />
        </TooltipTrigger>
        <TooltipContent>{t("nav.docs")}</TooltipContent>
      </Tooltip>
      <Tooltip>
        <TooltipTrigger render={<span className="inline-flex" tabIndex={0} />}>
          <Button
            variant="ghost"
            size="icon-sm"
            disabled
            aria-label={t("nav.agent")}
          >
            <BotIcon />
          </Button>
        </TooltipTrigger>
        <TooltipContent>{t("nav.agentSoon")}</TooltipContent>
      </Tooltip>
    </>
  )
}
