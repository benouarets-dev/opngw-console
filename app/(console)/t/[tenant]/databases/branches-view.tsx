import { AlertCircleIcon, GitBranchIcon, InfoIcon } from "lucide-react"
import Link from "next/link"

import { CreateDialog } from "@/components/app/create-dialog"
import { DataTable } from "@/components/app/data-table"
import { NameCell } from "@/components/app/name-cell"
import { Pager } from "@/components/app/pager"
import { RowActions } from "@/components/app/row-actions"
import { SelectField, TextField } from "@/components/page/fields"
import { StatusBadge, type Tone } from "@/components/opngw/status-badge"
import { Alert, AlertDescription } from "@/components/ui/alert"
import { formatBytes } from "@/lib/bytes"
import { ApiError, load } from "@/lib/control"
import { getLocale, getT } from "@/lib/i18n/server"
import { paginate } from "@/lib/paging"
import type { ManualBranch } from "@/lib/types"

import { type BranchBase, createBranch, deleteBranch } from "./branch-actions"

const TONES: Record<ManualBranch["status"], Tone> = {
  pending: "info",
  copying: "info",
  ready: "success",
  failed: "danger",
}

/**
 * The manual branches of an application database (opngw ADR-0120 addendum 2026-12-06): each a
 * database of its own in the environment `branch-<name>`, made from the base's schema, a full
 * copy or empty. They share the application's ten branches with the previews. Paged by `?page=`;
 * while one is being made the page follows it.
 */
export async function BranchesView({
  base,
  writable,
  page: pageParam,
}: {
  base: BranchBase
  /** May create and delete branches (config:write). */
  writable: boolean
  page?: string
}) {
  const [t, locale] = await Promise.all([getT(), getLocale()])
  const api =
    base.engine === "sqlite"
      ? `/tenants/${base.tenant}/databases/${encodeURIComponent(base.id)}/branches`
      : `/tenants/${base.tenant}/postgres/${encodeURIComponent(base.id)}/branches`
  let branches: ManualBranch[]
  try {
    branches = (await load<{ branches: ManualBranch[] }>(api)).branches
  } catch (error) {
    if (!(error instanceof ApiError)) throw error
    return (
      <Alert variant="destructive">
        <AlertCircleIcon />
        <AlertDescription>{error.message}</AlertDescription>
      </Alert>
    )
  }
  const page = paginate(branches, pageParam)
  const busy = branches.some(
    (b) => b.status === "pending" || b.status === "copying"
  )
  const date = new Intl.DateTimeFormat(locale, {
    dateStyle: "medium",
    timeStyle: "short",
  })
  const href = (b: ManualBranch) =>
    b.database_id
      ? `/t/${base.tenant}/databases/${b.database_id}`
      : b.postgres_instance
        ? `/t/${base.tenant}/databases/postgres/${encodeURIComponent(b.postgres_instance)}`
        : undefined
  return (
    <>
      {/* While a branch is being made the page follows it without JavaScript. */}
      {busy && <meta httpEquiv="refresh" content="5" />}
      <Alert>
        <InfoIcon />
        <AlertDescription>
          {base.engine === "sqlite"
            ? t("dbBranches.limitSqlite")
            : t("dbBranches.limitPostgres")}
        </AlertDescription>
      </Alert>
      <DataTable
        id="database-branches"
        toolbar={
          writable ? (
            <CreateDialog
              trigger={t("dbBranches.create")}
              title={t("dbBranches.create")}
              description={t("dbBranches.createHint")}
              action={createBranch.bind(null, base)}
              submit={t("common.create")}
            >
              <TextField
                name="name"
                label={t("common.name")}
                description={t("dbBranches.nameHint")}
                required
                maxLength={30}
                pattern="[a-z][a-z0-9-]{0,29}"
                placeholder="try-billing"
              />
              <SelectField
                name="mode"
                label={t("dbBranches.mode")}
                description={t("dbBranches.modeHint")}
                defaultValue="schema"
                options={[
                  { value: "schema", label: t("dbBranches.modeSchema") },
                  { value: "copy", label: t("dbBranches.modeCopy") },
                  { value: "empty", label: t("dbBranches.modeEmpty") },
                ]}
              />
            </CreateDialog>
          ) : undefined
        }
        columns={[
          { id: "name", header: t("common.name") },
          { id: "mode", header: t("dbBranches.mode") },
          { id: "status", header: t("common.status") },
          { id: "environment", header: t("dbBranches.environment") },
          { id: "branched", header: t("dbBranches.branchedAt") },
          { id: "actions", header: "" },
        ]}
        empty={t("dbBranches.empty")}
        emptyIcon={GitBranchIcon}
        emptyDescription={t("dbBranches.emptyHint")}
        rows={page.rows.map((b) => {
          const link = href(b)
          return {
            id: b.name,
            cells: {
              name: (
                <NameCell icon={GitBranchIcon}>
                  {link && b.status === "ready" ? (
                    <Link href={link} className="hover:underline">
                      {b.name}
                    </Link>
                  ) : (
                    b.name
                  )}
                </NameCell>
              ),
              mode: t(`dbBranches.mode.${b.mode}`),
              status: (
                <div className="flex flex-col gap-1">
                  <StatusBadge
                    tone={TONES[b.status] ?? "neutral"}
                    pulse={b.status === "pending" || b.status === "copying"}
                  >
                    {t(`dbBranches.status.${b.status}`)}
                  </StatusBadge>
                  {b.message && (
                    <span
                      className={
                        b.status === "failed"
                          ? "text-xs text-destructive"
                          : "text-xs text-muted-foreground"
                      }
                    >
                      {b.message}
                    </span>
                  )}
                </div>
              ),
              environment: (
                <span className="font-mono text-xs">branch-{b.name}</span>
              ),
              branched: [
                b.branched_at ? date.format(new Date(b.branched_at)) : "—",
                b.bytes !== null ? formatBytes(locale, b.bytes) : null,
              ]
                .filter(Boolean)
                .join(" · "),
              actions: (
                <RowActions
                  label={b.name}
                  actions={[
                    ...(link
                      ? [
                          {
                            kind: "link" as const,
                            label: t("dbBranches.open"),
                            href: link,
                          },
                        ]
                      : []),
                    {
                      label: t("dbBranches.delete"),
                      action: deleteBranch.bind(null, base, b.name),
                      confirm: t("dbBranches.deleteConfirm", { name: b.name }),
                      destructive: true,
                      success: t("dbBranches.deleted"),
                      disabled: !writable,
                    },
                  ]}
                />
              ),
            },
          }
        })}
        footer={<Pager page={page.page} total={page.total} />}
      />
    </>
  )
}
