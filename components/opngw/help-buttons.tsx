"use client"

import { BotIcon, CircleHelpIcon } from "lucide-react"

import { Button } from "@/components/ui/button"
import {
  Tooltip,
  TooltipContent,
  TooltipTrigger,
} from "@/components/ui/tooltip"

/**
 * The icon buttons at the right of the top bar: the docs (a new tab) and, when `agent` is set,
 * the assistant; without an `onAgent` handler it shows as coming soon.
 */
export function HelpButtons({
  docsUrl,
  docsLabel = "Docs",
  agent = true,
  agentLabel = "AI agent",
  agentHint = "AI agent – coming soon",
  onAgent,
}: {
  /** The guides; without it there is no docs button. */
  docsUrl?: string
  docsLabel?: string
  agent?: boolean
  agentLabel?: string
  /** Tooltip of the disabled agent button. */
  agentHint?: string
  onAgent?: () => void
}) {
  return (
    <>
      {docsUrl && (
        <Tooltip>
          <TooltipTrigger
            render={
              <Button
                variant="ghost"
                size="icon-sm"
                nativeButton={false}
                aria-label={docsLabel}
                render={<a href={docsUrl} target="_blank" rel="noreferrer" />}
              />
            }
          >
            <CircleHelpIcon />
          </TooltipTrigger>
          <TooltipContent>{docsLabel}</TooltipContent>
        </Tooltip>
      )}
      {agent &&
        (onAgent ? (
          <Tooltip>
            <TooltipTrigger
              render={
                <Button
                  variant="ghost"
                  size="icon-sm"
                  aria-label={agentLabel}
                  onClick={onAgent}
                />
              }
            >
              <BotIcon />
            </TooltipTrigger>
            <TooltipContent>{agentLabel}</TooltipContent>
          </Tooltip>
        ) : (
          <Tooltip>
            <TooltipTrigger
              render={<span className="inline-flex" tabIndex={0} />}
            >
              <Button
                variant="ghost"
                size="icon-sm"
                disabled
                aria-label={agentLabel}
              >
                <BotIcon />
              </Button>
            </TooltipTrigger>
            <TooltipContent>{agentHint}</TooltipContent>
          </Tooltip>
        ))}
    </>
  )
}
