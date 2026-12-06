"use client"

import { AlertCircleIcon, PlayIcon, TerminalIcon } from "lucide-react"
import * as React from "react"

import { EmptyState } from "@/components/opngw/empty-state"
import { type SqlResult, SqlResultTable } from "@/components/opngw/sql-result"
import { Alert, AlertDescription, AlertTitle } from "@/components/ui/alert"
import { Badge } from "@/components/ui/badge"
import { Button } from "@/components/ui/button"
import { Kbd, KbdGroup } from "@/components/ui/kbd"
import { NativeSelect } from "@/components/ui/native-select"
import { Spinner } from "@/components/ui/spinner"
import { Switch } from "@/components/ui/switch"
import { Textarea } from "@/components/ui/textarea"
import { cn } from "@/lib/utils"

/**
 * An error of a statement. `code` is `sql_error` (the database refused it), `read_only` (it
 * would write without the write switch) or anything else (the request failed).
 */
export interface SqlError {
  code: string
  message: string
  /** PostgreSQL's SQLSTATE. */
  sqlstate?: string
  /** 1-based character position in the statement. */
  position?: number
}

/** What the editor shows after a run. */
export interface SqlQueryState {
  /** The statement that ran (for the error position). */
  sql?: string
  result?: SqlResult
  error?: SqlError
}

/**
 * Runs the form's statement: fields `sql`, `write` (`"on"` when the write switch is on) and,
 * with roles, `role`.
 */
export type SqlQueryAction = (
  state: SqlQueryState,
  formData: FormData
) => Promise<SqlQueryState>

/** The texts of the editor; `{name}` marks a value. */
export interface SqlEditorLabels {
  statement: string
  run: string
  runWrite: string
  role: string
  write: string
  readOnlyMode: string
  writeHint: string
  emptyTitle: string
  emptyHint: string
  /** `{command}` and `{changes}`. */
  done: string
  /** `{count}`. */
  rows: string
  /** `{count}`. */
  changes: string
  truncated: string
  noRows: string
  sqlError: string
  readOnly: string
  readOnlyHint: string
  readOnlyNoRight: string
  /** `{line}` and `{column}`. */
  position: string
  failed: string
  /** `{column}`. */
  sort: string
}

export const SQL_EDITOR_LABELS: SqlEditorLabels = {
  statement: "SQL statement",
  run: "Run",
  runWrite: "Run and commit",
  role: "Role",
  write: "Write",
  readOnlyMode: "Read-only: one statement, changes are rolled back.",
  writeHint: "Write: the statement's changes are committed.",
  emptyTitle: "Run a statement",
  emptyHint: "Write one SQL statement and run it with ⌘↵.",
  done: "{command} done, {changes} rows changed.",
  rows: "{count} rows",
  changes: "{count} changed",
  truncated: "Truncated: more than 1000 rows or 4 MiB.",
  noRows: "No rows.",
  sqlError: "SQL error",
  readOnly: "The statement writes",
  readOnlyHint: "Turn on Write to run it and commit its changes.",
  readOnlyNoRight: "You may not change data here.",
  position: "Line {line}, column {column}",
  failed: "The request failed",
  sort: "Sort by {column}",
}

function fill(template: string, values: Record<string, string | number>) {
  return Object.entries(values).reduce(
    (text, [name, value]) => text.replaceAll(`{${name}}`, String(value)),
    template
  )
}

/** Line, column and the line's text of a 1-based character position. */
function locate(sql: string, position: number) {
  const before = Array.from(sql)
    .slice(0, position - 1)
    .join("")
  const lines = before.split("\n")
  const line = lines.length
  const column = Array.from(lines[lines.length - 1]).length + 1
  return { line, column, text: sql.split("\n")[line - 1] ?? "" }
}

/** An error of a statement, with its SQLSTATE and a caret under the position when known. */
export function SqlQueryError({
  error,
  sql,
  canWrite,
  labels: custom,
}: {
  error: SqlError
  /** The statement that ran. */
  sql: string
  /** May turn on the write switch (chooses the hint of a `read_only` error). */
  canWrite: boolean
  labels?: Partial<SqlEditorLabels>
}) {
  const labels = { ...SQL_EDITOR_LABELS, ...custom }
  const at = error.position ? locate(sql, error.position) : null
  return (
    <Alert variant="destructive">
      <AlertCircleIcon />
      <AlertTitle className="flex flex-wrap items-center gap-2">
        {error.code === "sql_error"
          ? labels.sqlError
          : error.code === "read_only"
            ? labels.readOnly
            : labels.failed}
        {error.sqlstate && (
          <Badge variant="outline" className="font-mono">
            SQLSTATE {error.sqlstate}
          </Badge>
        )}
      </AlertTitle>
      <AlertDescription className="flex flex-col gap-2">
        <span>{error.message}</span>
        {error.code === "read_only" && (
          <span>{canWrite ? labels.readOnlyHint : labels.readOnlyNoRight}</span>
        )}
        {at && (
          <span className="flex flex-col gap-1">
            <span>
              {fill(labels.position, { line: at.line, column: at.column })}
            </span>
            <pre className="overflow-x-auto rounded-md bg-muted/50 p-2 font-mono text-xs text-foreground">
              {at.text}
              {"\n"}
              {" ".repeat(at.column - 1)}^
            </pre>
          </span>
        )}
      </AlertDescription>
    </Alert>
  )
}

/**
 * A SQL editor for one statement at a time, the same for every engine: run read-only unless
 * the write switch is on (it turns itself off after each run, so every change is confirmed on
 * its own), optionally as one of several roles. The result shows as a table under the editor
 * with its command, rows, changes and duration; errors with SQLSTATE and position. The
 * statement runs through `action` (a Server Action); the editor fetches nothing itself.
 */
export function SqlEditor({
  action,
  initialSql = "",
  roles,
  canWrite,
  value,
  onValueChange,
  toolbar,
  labels: custom,
  locale,
  className,
}: {
  action: SqlQueryAction
  initialSql?: string
  /** The statement, controlled (e.g. by a tab or a history entry); `initialSql` otherwise. */
  value?: string
  /** Every edit of the statement (with `value`). */
  onValueChange?: (sql: string) => void
  /** Extra controls left of the run button (history, saved queries). */
  toolbar?: React.ReactNode
  /** Roles to run as (e.g. PostgreSQL's application and owner role), offered with `canWrite`; the first is the default. */
  roles?: { value: string; label: string }[]
  /** May turn on the write switch and choose a role. */
  canWrite: boolean
  labels?: Partial<SqlEditorLabels>
  /** Locale of the duration's number format. */
  locale?: string
  className?: string
}) {
  const labels = { ...SQL_EDITOR_LABELS, ...custom }
  const [ownSql, setOwnSql] = React.useState(initialSql)
  const sql = value ?? ownSql
  const setSql = (next: string) => {
    if (value === undefined) setOwnSql(next)
    onValueChange?.(next)
  }
  const [write, setWrite] = React.useState(false)
  const [role, setRole] = React.useState(roles?.[0]?.value ?? "")
  const [state, run, pending] = React.useActionState(
    async (previous: SqlQueryState, formData: FormData) => {
      const next = await action(previous, formData)
      if (formData.get("write") === "on") setWrite(false)
      return next
    },
    {}
  )
  const number = new Intl.NumberFormat(locale ?? "en-US", {
    maximumFractionDigits: 1,
  })
  const result = state.result

  return (
    <div
      data-slot="sql-editor"
      className={cn("flex min-h-0 flex-1 flex-col", className)}
    >
      <form action={run} className="flex shrink-0 flex-col gap-2 border-b p-3">
        <Textarea
          name="sql"
          value={sql}
          onChange={(event) => setSql(event.target.value)}
          onKeyDown={(event) => {
            if ((event.metaKey || event.ctrlKey) && event.key === "Enter") {
              event.preventDefault()
              event.currentTarget.form?.requestSubmit()
            }
          }}
          aria-label={labels.statement}
          placeholder="SELECT 1"
          spellCheck={false}
          autoCapitalize="off"
          autoCorrect="off"
          className="field-sizing-fixed max-h-[40svh] min-h-32 resize-y font-mono text-xs md:text-xs"
        />
        <input type="hidden" name="write" value={write ? "on" : ""} />
        {roles && roles.length > 0 && !canWrite && (
          <input type="hidden" name="role" value={roles[0].value} />
        )}
        <div className="flex flex-wrap items-center gap-x-4 gap-y-2">
          {roles && roles.length > 1 && canWrite && (
            <label className="flex items-center gap-2 text-sm text-muted-foreground">
              {labels.role}
              <NativeSelect
                size="sm"
                name="role"
                value={role}
                onChange={(event) => setRole(event.target.value)}
              >
                {roles.map((r) => (
                  <option key={r.value} value={r.value}>
                    {r.label}
                  </option>
                ))}
              </NativeSelect>
            </label>
          )}
          {canWrite && (
            <label className="flex items-center gap-2 text-sm">
              <Switch checked={write} onCheckedChange={setWrite} />
              <span className={write ? "text-destructive" : undefined}>
                {labels.write}
              </span>
            </label>
          )}
          <span className="text-xs text-muted-foreground">
            {write ? labels.writeHint : labels.readOnlyMode}
          </span>
          <div className="ml-auto flex items-center gap-3">
            {toolbar}
            <KbdGroup className="hidden text-muted-foreground sm:inline-flex">
              <Kbd>⌘</Kbd>
              <Kbd>↵</Kbd>
            </KbdGroup>
            <Button
              type="submit"
              size="sm"
              variant={write ? "destructive" : "default"}
              disabled={pending || sql.trim() === ""}
            >
              {pending ? (
                <Spinner data-icon="inline-start" />
              ) : (
                <PlayIcon data-icon="inline-start" />
              )}
              {write ? labels.runWrite : labels.run}
            </Button>
          </div>
        </div>
      </form>
      <div className="min-h-0 flex-1 overflow-auto">
        {state.error ? (
          <div className="p-3">
            <SqlQueryError
              error={state.error}
              sql={state.sql ?? ""}
              canWrite={canWrite}
              labels={labels}
            />
          </div>
        ) : result ? (
          result.columns.length > 0 ? (
            <SqlResultTable
              result={result}
              empty={labels.noRows}
              types
              sortLabel={labels.sort}
            />
          ) : (
            <p className="p-6 text-center text-sm text-muted-foreground">
              {fill(labels.done, {
                command: result.command,
                changes: result.changes,
              })}
            </p>
          )
        ) : (
          <EmptyState
            className="m-3"
            icon={TerminalIcon}
            title={labels.emptyTitle}
            description={labels.emptyHint}
          />
        )}
      </div>
      {result && !state.error && (
        <div className="flex min-h-9 shrink-0 flex-wrap items-center gap-x-4 gap-y-1 border-t px-3 py-1.5 font-mono text-xs text-muted-foreground">
          <span>{result.command}</span>
          <span>{fill(labels.rows, { count: result.row_count })}</span>
          {result.changes > 0 && (
            <span>{fill(labels.changes, { count: result.changes })}</span>
          )}
          <span>{number.format(result.duration_ms)} ms</span>
          {result.truncated && (
            <span className="text-warning">{labels.truncated}</span>
          )}
        </div>
      )}
    </div>
  )
}
