"use client"

import { XIcon } from "lucide-react"
import * as React from "react"

import { Input } from "@/components/ui/input"
import { Label } from "@/components/ui/label"
import { Progress } from "@/components/ui/progress"
import { Slider } from "@/components/ui/slider"
import { Switch } from "@/components/ui/switch"

/**
 * shadcn/ui controls in forms of Server Components (Server Actions read `FormData`). The switch is
 * a controlled button, so the wrapper keeps the state and submits it as a hidden input like a
 * checkbox; the slider and the tag input submit hidden inputs under `name` too.
 */
export function FormSwitch({
  name,
  value = "on",
  defaultChecked = false,
  label,
  disabled,
  id,
}: {
  name: string
  value?: string
  defaultChecked?: boolean
  /** Accessible name (the visible label sits in the row). */
  label: string
  disabled?: boolean
  id?: string
}) {
  const [checked, setChecked] = React.useState(defaultChecked)
  return (
    <>
      <Switch
        id={id}
        aria-label={label}
        checked={checked}
        disabled={disabled}
        onCheckedChange={setChecked}
      />
      {checked && <input type="hidden" name={name} value={value} />}
    </>
  )
}

/** A number on a range: the value shows next to the track and is submitted as `name`. */
export function FormSlider({
  name,
  label,
  min,
  max,
  step = 1,
  defaultValue,
  disabled,
  visibleLabel,
}: {
  name: string
  label: string
  min: number
  max: number
  step?: number
  defaultValue: number
  disabled?: boolean
  /** Shows the label above the track (forms); rows show it beside the control. */
  visibleLabel?: boolean
}) {
  const [value, setValue] = React.useState(defaultValue)
  return (
    <div
      className={visibleLabel ? "flex w-full flex-col gap-2" : "w-full sm:w-64"}
    >
      {visibleLabel && (
        <div className="flex items-center justify-between text-sm">
          <Label>{label}</Label>
          <span className="text-muted-foreground tabular-nums">{value}</span>
        </div>
      )}
      <div className="flex items-center gap-3">
        <Slider
          aria-label={label}
          min={min}
          max={max}
          step={step}
          value={[value]}
          disabled={disabled}
          onValueChange={(next) =>
            setValue(Array.isArray(next) ? next[0] : (next as number))
          }
        />
        {!visibleLabel && (
          <span className="w-10 text-right text-sm text-muted-foreground tabular-nums">
            {value}
          </span>
        )}
      </div>
      <input type="hidden" name={name} value={value} />
    </div>
  )
}

/** Several values (addresses, field names, scopes): one hidden input per value under `name`. */
export function FormTagInput({
  name,
  label,
  defaultValue,
  placeholder,
  description,
  required,
  visibleLabel = true,
}: {
  name: string
  label?: string
  defaultValue?: string[]
  placeholder?: string
  description?: string
  required?: boolean
  /** Rows show the label beside the control. */
  visibleLabel?: boolean
}) {
  const id = React.useId()
  const [tags, setTags] = React.useState<string[]>(defaultValue ?? [])
  const [draft, setDraft] = React.useState("")
  const add = (text: string) => {
    const values = text
      .split(/[\s,]+/)
      .map((v) => v.trim())
      .filter((v) => v && !tags.includes(v))
    if (values.length > 0) setTags([...tags, ...values])
    setDraft("")
  }
  return (
    <div className="flex w-full flex-col gap-2">
      {visibleLabel && label && <Label htmlFor={id}>{label}</Label>}
      <div className="flex min-h-9 w-full flex-wrap items-center gap-1.5 rounded-md border border-input bg-transparent px-2 py-1 shadow-xs focus-within:border-ring focus-within:ring-[3px] focus-within:ring-ring/50 dark:bg-input/30">
        {tags.map((tag) => (
          <span
            key={tag}
            className="inline-flex h-6 items-center gap-1 rounded-md bg-secondary pr-1 pl-2 font-mono text-xs"
          >
            {tag}
            <button
              type="button"
              aria-label={`${tag} ×`}
              className="rounded-sm text-muted-foreground hover:text-foreground"
              onClick={() => setTags(tags.filter((t) => t !== tag))}
            >
              <XIcon className="size-3" aria-hidden />
            </button>
            <input type="hidden" name={name} value={tag} />
          </span>
        ))}
        <Input
          id={id}
          aria-label={label}
          value={draft}
          placeholder={tags.length === 0 ? placeholder : undefined}
          required={required && tags.length === 0}
          onChange={(e) => {
            const text = e.target.value
            if (/[\s,]$/.test(text)) add(text)
            else setDraft(text)
          }}
          onKeyDown={(e) => {
            if (e.key === "Enter" && draft.trim()) {
              e.preventDefault()
              add(draft)
            } else if (e.key === "Backspace" && !draft && tags.length > 0) {
              setTags(tags.slice(0, -1))
            }
          }}
          onBlur={() => draft.trim() && add(draft)}
          className="h-7 min-w-24 flex-1 border-0 bg-transparent px-1 shadow-none focus-visible:ring-0 dark:bg-transparent"
        />
      </div>
      {description && (
        <p className="text-xs text-muted-foreground">{description}</p>
      )}
    </div>
  )
}

/** Progress of a share (nodes in sync, quota used). */
export function ProgressMeter({
  label,
  value,
  max,
  valueLabel,
}: {
  label: string
  value: number
  max: number
  valueLabel?: string
}) {
  const percent = Math.round((value / (max || 1)) * 100)
  return (
    <div className="flex flex-col gap-2">
      <div className="flex items-center justify-between text-sm">
        <span className="font-medium">{label}</span>
        <span className="text-muted-foreground tabular-nums">
          {valueLabel ?? `${percent} %`}
        </span>
      </div>
      <Progress value={percent} aria-label={label} />
    </div>
  )
}
