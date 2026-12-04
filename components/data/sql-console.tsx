"use client"

import { AlertCircleIcon, PlayIcon, TerminalIcon } from "lucide-react"
import * as React from "react"

import { SqlResultTable } from "@/components/data/sql-result"
import { EmptyState } from "@/components/opngw/empty-state"
import { Alert, AlertDescription, AlertTitle } from "@/components/ui/alert"
import { Badge } from "@/components/ui/badge"
import { Button } from "@/components/ui/button"
import { Kbd, KbdGroup } from "@/components/ui/kbd"
import { NativeSelect } from "@/components/ui/native-select"
import { Spinner } from "@/components/ui/spinner"
import { Switch } from "@/components/ui/switch"
import { Textarea } from "@/components/ui/textarea"
import { useI18n } from "@/lib/i18n/client"
import type { EditorError, EditorQueryState } from "@/lib/types"

type QueryAction = (
  state: EditorQueryState,
  formData: FormData
) => Promise<EditorQueryState>

/** Line, column and the line's text of a 1-based character position (PostgreSQL's). */
function locate(sql: string, position: number) {
  const before = Array.from(sql)
    .slice(0, position - 1)
    .join("")
  const lines = before.split("\n")
  const line = lines.length
  const column = Array.from(lines[lines.length - 1]).length + 1
  return { line, column, text: sql.split("\n")[line - 1] ?? "" }
}

function QueryError({
  error,
  sql,
  deploy,
}: {
  error: EditorError
  sql: string
  deploy: boolean
}) {
  const { t } = useI18n()
  const at = error.position ? locate(sql, error.position) : null
  return (
    <Alert variant="destructive">
      <AlertCircleIcon />
      <AlertTitle className="flex flex-wrap items-center gap-2">
        {error.code === "sql_error"
          ? t("editor.sqlError")
          : error.code === "read_only"
            ? t("editor.readOnly")
            : t("editor.failed")}
        {error.sqlstate && (
          <Badge variant="outline" className="font-mono">
            SQLSTATE {error.sqlstate}
          </Badge>
        )}
      </AlertTitle>
      <AlertDescription className="flex flex-col gap-2">
        <span>{error.message}</span>
        {error.code === "read_only" && (
          <span>
            {deploy ? t("editor.readOnlyHint") : t("editor.readOnlyNoRight")}
          </span>
        )}
        {at && (
          <span className="flex flex-col gap-1">
            <span>
              {t("editor.position", { line: at.line, column: at.column })}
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
 * The SQL view of the database editor: one statement, run read-only unless the write switch is
 * on (it turns itself off after each run, so every change is confirmed on its own), and for
 * PostgreSQL as the application or the owner role. Results show in a table under the editor.
 */
export function SqlConsole({
  action,
  initialSql,
  roles,
  deploy,
}: {
  action: QueryAction
  initialSql: string
  /** PostgreSQL: offer the owner role. */
  roles: boolean
  /** May write and use the owner role (`config:deploy`). */
  deploy: boolean
}) {
  const { t, locale } = useI18n()
  const [sql, setSql] = React.useState(initialSql)
  const [write, setWrite] = React.useState(false)
  const [role, setRole] = React.useState("app")
  const [state, run, pending] = React.useActionState(
    async (previous: EditorQueryState, formData: FormData) => {
      const next = await action(previous, formData)
      if (formData.get("write") === "on") setWrite(false)
      return next
    },
    {}
  )
  const number = new Intl.NumberFormat(locale, { maximumFractionDigits: 1 })
  const result = state.result

  return (
    <div className="flex min-h-0 flex-1 flex-col">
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
          aria-label={t("editor.statement")}
          placeholder="SELECT 1"
          spellCheck={false}
          autoCapitalize="off"
          autoCorrect="off"
          className="field-sizing-fixed max-h-[40svh] min-h-32 resize-y font-mono text-xs md:text-xs"
        />
        <input type="hidden" name="write" value={write ? "on" : ""} />
        <div className="flex flex-wrap items-center gap-x-4 gap-y-2">
          {roles && deploy && (
            <label className="flex items-center gap-2 text-sm text-muted-foreground">
              {t("editor.role")}
              <NativeSelect
                size="sm"
                name="role"
                value={role}
                onChange={(event) => setRole(event.target.value)}
              >
                <option value="app">{t("editor.roleApp")}</option>
                <option value="owner">{t("editor.roleOwner")}</option>
              </NativeSelect>
            </label>
          )}
          {deploy && (
            <label className="flex items-center gap-2 text-sm">
              <Switch checked={write} onCheckedChange={setWrite} />
              <span className={write ? "text-destructive" : undefined}>
                {t("editor.write")}
              </span>
            </label>
          )}
          <span className="text-xs text-muted-foreground">
            {write ? t("editor.writeHint") : t("editor.readOnlyMode")}
          </span>
          <div className="ml-auto flex items-center gap-3">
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
              {write ? t("editor.runWrite") : t("editor.run")}
            </Button>
          </div>
        </div>
      </form>
      <div className="min-h-0 flex-1 overflow-auto">
        {state.error ? (
          <div className="p-3">
            <QueryError
              error={state.error}
              sql={state.sql ?? ""}
              deploy={deploy}
            />
          </div>
        ) : result ? (
          result.columns.length > 0 ? (
            <SqlResultTable result={result} empty={t("editor.noRows")} />
          ) : (
            <p className="p-6 text-center text-sm text-muted-foreground">
              {t("editor.done", {
                command: result.command,
                changes: result.changes,
              })}
            </p>
          )
        ) : (
          <EmptyState
            className="m-3"
            icon={TerminalIcon}
            title={t("editor.emptyTitle")}
            description={t("editor.emptyHint")}
          />
        )}
      </div>
      {result && !state.error && (
        <div className="flex min-h-9 shrink-0 flex-wrap items-center gap-x-4 gap-y-1 border-t px-3 py-1.5 font-mono text-xs text-muted-foreground">
          <span>{result.command}</span>
          <span>{t("editor.rows", { count: result.row_count })}</span>
          {result.changes > 0 && (
            <span>{t("editor.changes", { count: result.changes })}</span>
          )}
          <span>{number.format(result.duration_ms)} ms</span>
          {result.truncated && (
            <span className="text-warning">{t("editor.truncated")}</span>
          )}
        </div>
      )}
    </div>
  )
}
