"use server"

import { ApiError, control, errorMessage } from "@/lib/control"
import { getT } from "@/lib/i18n/server"
import type { SchemaChange } from "@/lib/types"

// The schema editor (opngw ADR-0126 addendum 2026-12-06): every change first runs as a dry run,
// the console shows the generated SQL, and only a confirmed change is applied (config:deploy, one
// transaction, audited). The same form is submitted twice; `intent=apply` applies it.

/** The database whose schema changes: a SQLite database or a PostgreSQL instance. */
export interface SchemaTarget {
  tenant: string
  engine: "sqlite" | "postgres"
  /** The database id or the PostgreSQL instance. */
  id: string
}

/** Which change a form makes; names of existing objects come from the page, not the form. */
export type SchemaChangeSpec =
  | { op: "create-index"; schema: string; table?: string }
  | { op: "rename-index"; schema: string; name: string }
  | { op: "drop-index"; schema: string; name: string }
  | { op: "add-foreign-key"; schema: string; table?: string }
  | { op: "alter-foreign-key"; schema: string; table: string; name: string }
  | { op: "drop-foreign-key"; schema: string; table: string; name: string }
  | { op: "row-security"; schema: string; table: string }
  | { op: "create-policy"; schema: string; table?: string }
  | { op: "alter-policy"; schema: string; table: string; name: string }
  | { op: "drop-policy"; schema: string; table: string; name: string }

/** What the change dialog shows: the generated SQL, the applied SQL or an error. */
export interface SchemaChangeState {
  /** The dry run's statements, waiting for the user's confirmation. */
  preview?: string
  /** The statements that ran, with their duration. */
  applied?: { sql: string; durationMs: number | null }
  error?: string
  /** Applying needs config:deploy, which the user lacks. */
  forbidden?: boolean
}

const text = (formData: FormData, name: string) =>
  String(formData.get(name) ?? "").trim()

/** A comma- or line-separated list of names. */
const list = (formData: FormData, name: string) =>
  text(formData, name)
    .split(/[\n,]/)
    .map((v) => v.trim())
    .filter(Boolean)

const optional = (value: string) => (value ? value : undefined)

const segment = (value: string) => encodeURIComponent(value)

/**
 * An expression of a policy change: the new text, `null` when the field was emptied on a policy
 * that has the expression (the API removes it), absent when it stays as it is.
 */
function expression(formData: FormData, field: "using" | "with_check") {
  const value = text(formData, field)
  if (value) return value
  return formData.get(`had_${field}`) === "1" ? null : undefined
}

/** The request of a change, without `dry_run`. */
function request(
  spec: SchemaChangeSpec,
  formData: FormData
): {
  method: "POST" | "PATCH" | "PUT" | "DELETE"
  path: string
  body?: Record<string, unknown>
} {
  switch (spec.op) {
    case "create-index":
      return {
        method: "POST",
        path: "indexes",
        body: {
          schema: spec.schema,
          table: spec.table ?? text(formData, "table"),
          columns: list(formData, "columns"),
          unique: formData.get("unique") === "on",
          where: optional(text(formData, "where")),
          method: optional(text(formData, "method")),
          name: optional(text(formData, "name")),
        },
      }
    case "rename-index":
      return {
        method: "PATCH",
        path: `indexes/${segment(spec.schema)}/${segment(spec.name)}`,
        body: { name: text(formData, "name") },
      }
    case "drop-index":
      return {
        method: "DELETE",
        path: `indexes/${segment(spec.schema)}/${segment(spec.name)}`,
      }
    case "add-foreign-key":
    case "alter-foreign-key": {
      const body = {
        columns: list(formData, "columns"),
        references: {
          schema: optional(text(formData, "references_schema")),
          table: text(formData, "references_table"),
          columns: list(formData, "references_columns"),
        },
        on_delete: optional(text(formData, "on_delete")),
        on_update: optional(text(formData, "on_update")),
      }
      const name = text(formData, "name")
      if (spec.op === "add-foreign-key") {
        return {
          method: "POST",
          path: "foreign-keys",
          body: {
            schema: spec.schema,
            table: spec.table ?? text(formData, "table"),
            name: optional(name),
            ...body,
          },
        }
      }
      return {
        method: "PATCH",
        path: `foreign-keys/${segment(spec.schema)}/${segment(spec.table)}/${segment(spec.name)}`,
        body: { ...body, name: name && name !== spec.name ? name : undefined },
      }
    }
    case "drop-foreign-key":
      return {
        method: "DELETE",
        path: `foreign-keys/${segment(spec.schema)}/${segment(spec.table)}/${segment(spec.name)}`,
      }
    case "row-security":
      return {
        method: "PUT",
        path: `tables/${segment(spec.schema)}/${segment(spec.table)}/row-security`,
        body: {
          enabled: formData.get("enabled") === "on",
          forced: formData.get("forced") === "on",
        },
      }
    case "create-policy": {
      const roles = list(formData, "roles")
      return {
        method: "POST",
        path: "policies",
        body: {
          schema: spec.schema,
          table: spec.table ?? text(formData, "table"),
          name: text(formData, "name"),
          command: optional(text(formData, "command")),
          permissive: formData.get("permissive") !== "restrictive",
          roles: roles.length ? roles : undefined,
          using: optional(text(formData, "using")),
          with_check: optional(text(formData, "with_check")),
        },
      }
    }
    case "alter-policy": {
      const name = text(formData, "name")
      const roles = list(formData, "roles")
      return {
        method: "PATCH",
        path: `policies/${segment(spec.schema)}/${segment(spec.table)}/${segment(spec.name)}`,
        body: {
          name: name && name !== spec.name ? name : undefined,
          roles: roles.length ? roles : undefined,
          using: expression(formData, "using"),
          with_check: expression(formData, "with_check"),
        },
      }
    }
    case "drop-policy":
      return {
        method: "DELETE",
        path: `policies/${segment(spec.schema)}/${segment(spec.table)}/${segment(spec.name)}`,
      }
  }
}

/**
 * Runs a schema change as a dry run, or applies it when the form was submitted with
 * `intent=apply`. A 403 on applying keeps the preview and says that only deploy rights apply it.
 */
export async function changeSchema(
  target: SchemaTarget,
  spec: SchemaChangeSpec,
  state: SchemaChangeState,
  formData: FormData
): Promise<SchemaChangeState> {
  const apply = formData.get("intent") === "apply"
  const base =
    target.engine === "sqlite"
      ? `/tenants/${target.tenant}/databases/${segment(target.id)}/editor`
      : `/tenants/${target.tenant}/postgres/${segment(target.id)}/editor`
  const { method, path, body } = request(spec, formData)
  // SQLite has the schema main only and takes none.
  if (body && target.engine === "sqlite") delete body.schema
  const url =
    method === "DELETE" && !apply
      ? `${base}/${path}?dry_run=true`
      : `${base}/${path}`
  try {
    const change = await control<SchemaChange>(url, {
      method,
      body: method === "DELETE" ? undefined : { ...body, dry_run: !apply },
    })
    if (!apply) return { preview: change.sql }
    return { applied: { sql: change.sql, durationMs: change.duration_ms } }
  } catch (error) {
    if (apply && error instanceof ApiError && error.status === 403) {
      const t = await getT()
      return {
        preview: state.preview,
        forbidden: true,
        error: t("schema.forbidden"),
      }
    }
    return {
      preview: apply ? state.preview : undefined,
      error: errorMessage(error),
    }
  }
}
