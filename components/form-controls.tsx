"use client"

import { Meter } from "@cloudflare/kumo/components/meter"
import { Slider } from "@cloudflare/kumo/components/slider"
import { Switch } from "@cloudflare/kumo/components/switch"
import { TagInput } from "@cloudflare/kumo/components/tag-input"
import * as React from "react"

/**
 * Kumo controls in forms of Server Components (Server Actions read `FormData`). Kumo's switch is a
 * controlled button, so the wrapper keeps the state and submits it as a hidden input like a
 * checkbox; slider and tag input submit their values themselves (`name`).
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
  return (
    <Slider
      name={name}
      label={visibleLabel ? label : undefined}
      aria-label={label}
      min={min}
      max={max}
      step={step}
      defaultValue={defaultValue}
      disabled={disabled}
      className={visibleLabel ? "w-full" : "w-full sm:w-64"}
    />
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
  return (
    <TagInput
      name={name}
      label={visibleLabel ? label : undefined}
      aria-label={label}
      defaultValue={defaultValue}
      placeholder={placeholder}
      description={description}
      required={required}
    />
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
  return (
    <Meter
      label={label}
      value={value}
      max={max || 1}
      customValue={valueLabel}
    />
  )
}
