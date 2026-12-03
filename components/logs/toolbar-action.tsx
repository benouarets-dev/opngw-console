"use client"

import { type Action, ActionForm } from "@/components/page/action-form"

/**
 * A Server Action as an icon button of the log toolbar (export, erase): its label is the tooltip,
 * the outcome (error, one-time download) opens below the button instead of inside the toolbar.
 */
export function ToolbarAction({
  action,
  label,
  icon,
  confirm,
  success,
}: {
  action: Action
  label: string
  icon: React.ReactNode
  /** Asks before running (irreversible actions). */
  confirm?: string
  /** Toast after success; `false` for none. */
  success?: string | false
}) {
  return (
    <ActionForm
      action={action}
      submit={label}
      icon={icon}
      confirm={confirm}
      success={success}
      className="contents"
      layout={({ outcome, button }) => (
        <div className="relative">
          {button}
          <div className="absolute top-full right-0 z-30 mt-2 w-80 empty:hidden">
            {outcome}
          </div>
        </div>
      )}
    />
  )
}
