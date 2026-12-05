"use client"

import * as React from "react"

import { Field, FieldDescription, FieldLabel } from "@/components/ui/field"
import { Input } from "@/components/ui/input"
import {
  InputGroup,
  InputGroupAddon,
  InputGroupInput,
  InputGroupText,
} from "@/components/ui/input-group"

/**
 * The zone (a combobox of the tenant's zones and domains that also takes free entry) and the
 * subdomain in front of it, which shows the zone it ends in as you type (opngw ADR-0108).
 */
export function ZoneFields({
  zones,
  labels,
  defaultZone,
  defaultSubdomain,
}: {
  zones: string[]
  /** Values to start with, e.g. when the wizard returns to its first step. */
  defaultZone?: string
  defaultSubdomain?: string
  labels: {
    zone: string
    zoneHint: string
    subdomain: string
    subdomainHint: string
  }
}) {
  const [zone, setZone] = React.useState(
    defaultZone ?? (zones.length === 1 ? zones[0] : "")
  )
  const suffix = zone.trim().replace(/\.$/, "").toLowerCase() || "zone"
  return (
    <>
      <Field>
        <FieldLabel htmlFor="zone">{labels.zone}</FieldLabel>
        <Input
          id="zone"
          name="zone"
          role="combobox"
          list="zone-options"
          required
          maxLength={253}
          placeholder="example.com"
          autoComplete="off"
          value={zone}
          onChange={(event) => setZone(event.target.value)}
        />
        <datalist id="zone-options">
          {zones.map((z) => (
            <option key={z} value={z} />
          ))}
        </datalist>
        <FieldDescription>{labels.zoneHint}</FieldDescription>
      </Field>
      <Field>
        <FieldLabel htmlFor="subdomain">{labels.subdomain}</FieldLabel>
        <InputGroup>
          <InputGroupInput
            id="subdomain"
            name="subdomain"
            maxLength={63}
            placeholder="mail"
            autoComplete="off"
            defaultValue={defaultSubdomain}
          />
          <InputGroupAddon align="inline-end">
            <InputGroupText className="font-mono">.{suffix}</InputGroupText>
          </InputGroupAddon>
        </InputGroup>
        <FieldDescription>{labels.subdomainHint}</FieldDescription>
      </Field>
    </>
  )
}
