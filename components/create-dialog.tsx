"use client"

import { Dialog as DialogPrimitive } from "@base-ui/react/dialog"
import { PlusIcon, XIcon } from "lucide-react"
import * as React from "react"

import { ActionForm } from "@/components/action-form"
import { IconTip } from "@/components/icon-tip"
import { Button } from "@/components/ui/button"
import type { FormState } from "@/lib/types"

/** A titled part of a create form, listed in the table of contents. */
export type FormSection = {
  value: string
  label: string
  content: React.ReactNode
}

/**
 * "New …" button that opens a create form as a full-screen page in the style of a setup flow:
 * title on the left, the form in a card in the middle, its sections as a table of contents on the
 * right (Kumo). Closes after success, unless the action returns a one-time secret.
 */
export function CreateDialog({
  trigger,
  title,
  description,
  action,
  submit,
  children,
  sections,
  compact,
  secondary,
  icon,
}: {
  /** Outline button: a page has one primary action, every other one is secondary. */
  secondary?: boolean
  /** Small outline button without icon (in table rows). */
  compact?: boolean
  /** Icon-only button with `trigger` as tooltip (row actions). */
  icon?: React.ReactNode
  trigger: string
  title: string
  description?: string
  action: (state: FormState, formData: FormData) => Promise<FormState>
  submit: string
  /** Form fields of a form without sections. */
  children?: React.ReactNode
  /** Sections of a longer form (shown one below the other). */
  sections?: FormSection[]
}) {
  const [open, setOpen] = React.useState(false)
  return (
    <DialogPrimitive.Root open={open} onOpenChange={setOpen}>
      {icon ? (
        <IconTip label={trigger}>
          <DialogPrimitive.Trigger
            render={<Button variant="ghost" size="icon-sm" />}
          >
            {icon}
          </DialogPrimitive.Trigger>
        </IconTip>
      ) : (
        <DialogPrimitive.Trigger
          render={
            compact ? (
              <Button variant="outline" size="sm" />
            ) : (
              <Button variant={secondary ? "outline" : "default"} />
            )
          }
        >
          {!compact && <PlusIcon />}
          {trigger}
        </DialogPrimitive.Trigger>
      )}
      <DialogPrimitive.Portal>
        <DialogPrimitive.Popup
          data-slot="create-dialog"
          className="fixed inset-0 z-50 bg-background text-sm text-foreground outline-none data-open:animate-in data-open:fade-in-0 data-closed:animate-out data-closed:fade-out-0"
        >
          <Layout
            title={title}
            description={description}
            sections={sections}
            fallback={children}
          >
            {(body) => (
              <ActionForm
                action={action}
                submit={submit}
                onSuccess={() => setOpen(false)}
                className="flex flex-col gap-6"
              >
                {body}
              </ActionForm>
            )}
          </Layout>
          <DialogPrimitive.Close
            render={
              <Button
                variant="ghost"
                size="icon-sm"
                className="absolute top-4 right-4"
              />
            }
          >
            <XIcon />
            <span className="sr-only">Close</span>
          </DialogPrimitive.Close>
        </DialogPrimitive.Popup>
      </DialogPrimitive.Portal>
    </DialogPrimitive.Root>
  )
}

function Layout({
  title,
  description,
  sections,
  fallback,
  children,
}: {
  title: string
  description?: string
  sections?: FormSection[]
  fallback?: React.ReactNode
  children: (body: React.ReactNode) => React.ReactNode
}) {
  const id = React.useId()
  const parts = sections ?? [
    { value: "details", label: title, content: fallback },
  ]
  const ids = parts.map((s) => `${id}-${s.value}`)
  const key = ids.join(" ")
  const [activeId, setActiveId] = React.useState<string | null>(null)
  // The scroll container tracks the section at its top (listener attached in a ref callback).
  const root = React.useCallback(
    (node: HTMLDivElement | null) => {
      if (!node) return
      const onScroll = () => {
        const top = node.getBoundingClientRect().top + 96
        const list = key.split(" ")
        let current = list[0]
        for (const sectionId of list) {
          const el = document.getElementById(sectionId)
          if (el && el.getBoundingClientRect().top <= top) current = sectionId
        }
        setActiveId(current)
      }
      node.addEventListener("scroll", onScroll, { passive: true })
      return () => node.removeEventListener("scroll", onScroll)
    },
    // The section ids change only with the sections.
    [key]
  )
  const body = parts.map((section, index) => (
    <section
      key={section.value}
      id={ids[index]}
      aria-labelledby={sections ? `${ids[index]}-title` : undefined}
      className="flex scroll-mt-24 flex-col gap-4"
    >
      {sections && (
        <h3
          id={`${ids[index]}-title`}
          className="border-b pb-2 text-sm font-medium"
        >
          {section.label}
        </h3>
      )}
      {section.content}
    </section>
  ))
  return (
    <div ref={root} className="h-full overflow-y-auto">
      <div className="relative mx-auto grid min-h-full max-w-6xl grid-cols-1 lg:grid-cols-[1fr_minmax(0,38rem)_1fr]">
        {/* Guide lines of the setup layout. */}
        <div
          aria-hidden
          className="pointer-events-none absolute inset-y-0 left-1/2 hidden w-[38rem] -translate-x-1/2 border-x border-dashed border-border lg:block"
        />
        <div
          aria-hidden
          className="pointer-events-none absolute inset-x-0 top-16 hidden border-t border-dashed border-border lg:block"
        />
        <aside className="px-6 pt-8 lg:pt-24 lg:pr-8 lg:text-right">
          <DialogPrimitive.Title className="text-sm font-medium">
            {title}
          </DialogPrimitive.Title>
        </aside>
        <main className="relative px-4 py-6 lg:px-6 lg:pt-20 lg:pb-24">
          <div className="rounded-xl border bg-card p-6 shadow-xs sm:p-7">
            <div className="mb-6 flex flex-col gap-1">
              <h2 className="text-base font-semibold">{title}</h2>
              {description && (
                <DialogPrimitive.Description className="text-muted-foreground">
                  {description}
                </DialogPrimitive.Description>
              )}
            </div>
            {children(body)}
          </div>
        </main>
        <nav className="hidden px-8 pt-24 lg:block">
          <ul className="sticky top-24 flex flex-col border-l">
            {parts.map((section, index) => {
              const active = (activeId ?? ids[0]) === ids[index]
              return (
                <li key={section.value}>
                  <a
                    href={`#${ids[index]}`}
                    aria-current={active ? "location" : undefined}
                    onClick={(event) => {
                      event.preventDefault()
                      setActiveId(ids[index])
                      document
                        .getElementById(ids[index])
                        ?.scrollIntoView({ behavior: "smooth", block: "start" })
                    }}
                    className="-ml-px block border-l-2 border-transparent py-1.5 pl-3 text-sm text-muted-foreground hover:text-foreground aria-[current=location]:border-primary aria-[current=location]:font-medium aria-[current=location]:text-foreground"
                  >
                    {section.label}
                  </a>
                </li>
              )
            })}
          </ul>
        </nav>
      </div>
    </div>
  )
}
