"use client"

import {
  SqlEditor as BaseSqlEditor,
  type SqlQueryAction,
} from "@/components/opngw/sql-editor"
import { useI18n } from "@/lib/i18n/client"

/**
 * @opngw/sql-editor with the console's texts: one statement through `action`, read-only unless
 * Write is on; PostgreSQL offers the application and the owner role.
 */
export function SqlEditor({
  action,
  initialSql,
  roles,
  deploy,
}: {
  action: SqlQueryAction
  initialSql: string
  /** PostgreSQL: offer the application and the owner role. */
  roles: boolean
  /** May write and use the owner role (`config:deploy`). */
  deploy: boolean
}) {
  const { t, locale } = useI18n()
  return (
    <BaseSqlEditor
      action={action}
      initialSql={initialSql}
      canWrite={deploy}
      locale={locale}
      roles={
        roles
          ? [
              { value: "app", label: t("editor.roleApp") },
              { value: "owner", label: t("editor.roleOwner") },
            ]
          : undefined
      }
      labels={{
        statement: t("editor.statement"),
        run: t("editor.run"),
        runWrite: t("editor.runWrite"),
        role: t("editor.role"),
        write: t("editor.write"),
        readOnlyMode: t("editor.readOnlyMode"),
        writeHint: t("editor.writeHint"),
        emptyTitle: t("editor.emptyTitle"),
        emptyHint: t("editor.emptyHint"),
        done: t("editor.done"),
        rows: t("editor.rows"),
        changes: t("editor.changes"),
        truncated: t("editor.truncated"),
        noRows: t("editor.noRows"),
        sqlError: t("editor.sqlError"),
        readOnly: t("editor.readOnly"),
        readOnlyHint: t("editor.readOnlyHint"),
        readOnlyNoRight: t("editor.readOnlyNoRight"),
        position: t("editor.position"),
        failed: t("editor.failed"),
        sort: t("editor.sort"),
      }}
    />
  )
}
