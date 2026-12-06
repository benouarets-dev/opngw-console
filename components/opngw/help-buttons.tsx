"use client"

import { BotIcon, CircleHelpIcon } from "lucide-react"

import { Button } from "@/components/ui/button"
import {
  Tooltip,
  TooltipContent,
  TooltipTrigger,
} from "@/components/ui/tooltip"
import { cn } from "@/lib/utils"

export interface HelpButtonsLabels {
  /** Tooltip and name of the docs button. */
  docs: string
  /** Read after the docs button (it opens a new tab). */
  newTab: string
  /** Tooltip and name of the agent button. */
  agent: string
  /** Tooltip of the disabled agent button. */
  agentHint: string
}

export const HELP_BUTTONS_LABELS: HelpButtonsLabels = {
  docs: "Docs",
  newTab: "(opens in a new tab)",
  agent: "AI agent",
  agentHint: "AI agent – coming soon",
}

/**
 * The icon buttons at the right of the top bar: the docs (a new tab) and, when `agent` is set,
 * the assistant; without an `onAgent` handler it shows disabled as coming soon (still focusable,
 * so keyboard users get the hint). The wrapper is `display: contents` unless `className` says
 * otherwise, so the buttons join the bar's own gap.
 */
export function HelpButtons({
  docsUrl,
  docsLabel,
  agent = true,
  agentLabel,
  agentHint,
  onAgent,
  labels: custom,
  className,
}: {
  /** The guides; without it there is no docs button. */
  docsUrl?: string
  /** @deprecated Use `labels.docs`. */
  docsLabel?: string
  /** Show the agent button. */
  agent?: boolean
  /** @deprecated Use `labels.agent`. */
  agentLabel?: string
  /** @deprecated Use `labels.agentHint`. */
  agentHint?: string
  /** Opens the assistant; without it the button is disabled. */
  onAgent?: () => void
  /** Texts; see `HELP_BUTTONS_LABELS`. */
  labels?: Partial<HelpButtonsLabels>
  className?: string
}) {
  const labels = {
    ...HELP_BUTTONS_LABELS,
    ...(docsLabel ? { docs: docsLabel } : null),
    ...(agentLabel ? { agent: agentLabel } : null),
    ...(agentHint ? { agentHint } : null),
    ...custom,
  }
  return (
    <div data-slot="help-buttons" className={cn("contents", className)}>
      {docsUrl && (
        <Tooltip>
          <TooltipTrigger
            render={
              <Button
                variant="ghost"
                size="icon-sm"
                nativeButton={false}
                aria-label={`${labels.docs} ${labels.newTab}`}
                render={<a href={docsUrl} target="_blank" rel="noreferrer" />}
              />
            }
          >
            <CircleHelpIcon />
          </TooltipTrigger>
          <TooltipContent>{labels.docs}</TooltipContent>
        </Tooltip>
      )}
      {agent && (
        <Tooltip>
          <TooltipTrigger
            render={
              <Button
                variant="ghost"
                size="icon-sm"
                aria-label={onAgent ? labels.agent : labels.agentHint}
                disabled={!onAgent}
                focusableWhenDisabled
                className="aria-disabled:cursor-not-allowed aria-disabled:opacity-50"
                onClick={onAgent}
              />
            }
          >
            <BotIcon />
          </TooltipTrigger>
          <TooltipContent>
            {onAgent ? labels.agent : labels.agentHint}
          </TooltipContent>
        </Tooltip>
      )}
    </div>
  )
}
