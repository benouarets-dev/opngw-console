import { ArchiveRestoreIcon, DatabaseBackupIcon } from "lucide-react"

import { ActionForm } from "@/components/app/action-form"
import { DataTable } from "@/components/app/data-table"
import { CursorPager } from "@/components/app/pager"
import { SectionCard } from "@/components/app/section-card"
import { DetailList } from "@/components/opngw/detail-list"
import { StatusBadge, type Tone } from "@/components/opngw/status-badge"
import { SelectField, TextField } from "@/components/page/fields"
import { Alert, AlertDescription } from "@/components/ui/alert"
import { formatBytes } from "@/lib/bytes"
import { control, errorMessage } from "@/lib/control"
import { getLocale, getT } from "@/lib/i18n/server"
import type { MessageKey } from "@/lib/i18n"
import type {
  ObjectBackupList,
  ObjectBackupStatus,
  ObjectRestoreState,
} from "@/lib/types"

import { requestObjectBackup, restoreObjects } from "./actions"

const LIMIT = 20

/** How a restore stands (ADR-0092 addendum): pending until the runner reports it. */
const RESTORE_STATE: Record<ObjectRestoreState, MessageKey> = {
  pending: "appObjects.restoreStatePending",
  applied: "appObjects.restoreStateApplied",
  failed: "appObjects.restoreStateFailed",
}
const RESTORE_TONE: Record<ObjectRestoreState, Tone> = {
  pending: "info",
  applied: "success",
  failed: "danger",
}

/**
 * Backups of an environment's Durable Objects (ADR-0092): how they stand, the backups a page at a
 * time (cursor in the URL), a backup on request and a restore. A restore is in place while the
 * runner that holds the objects is an approved runner; a move to another runner only once it is
 * not (the API answers `409 object_storage_available` otherwise).
 */
export async function ObjectBackups({
  tenant,
  id,
  environment,
  deployable,
  cursor,
  trail,
  href,
}: {
  tenant: string
  id: string
  environment: string
  deployable: boolean
  cursor?: string
  trail: string[]
  /** The page for a cursor and the trail of cursors before it. */
  href: (cursor: string | undefined, trail: string[]) => string
}) {
  const [t, locale] = await Promise.all([getT(), getLocale()])
  const api = `/tenants/${tenant}/applications/${id}/environments/${encodeURIComponent(environment)}/objects`
  let status: ObjectBackupStatus
  let list: ObjectBackupList
  try {
    ;[status, list] = await Promise.all([
      control<ObjectBackupStatus>(api),
      control<ObjectBackupList>(
        `${api}/backups?${new URLSearchParams({
          limit: String(LIMIT),
          ...(cursor ? { cursor } : {}),
        })}`
      ),
    ])
  } catch (error) {
    return (
      <SectionCard title={t("appObjects.backups")}>
        <Alert>
          <AlertDescription>
            {t("appObjects.backupsUnavailable", { error: errorMessage(error) })}
          </AlertDescription>
        </Alert>
      </SectionCard>
    )
  }

  const dateTime = new Intl.DateTimeFormat(locale, {
    dateStyle: "medium",
    timeStyle: "medium",
  })
  const time = (value: string) => dateTime.format(new Date(value))
  const count = new Intl.NumberFormat(locale)
  const page = trail.length + (cursor ? 2 : 1)
  const from = (page - 1) * LIMIT + 1
  const available = status.runner.available
  const restore = status.restore

  // Only the runner that holds the objects takes a backup request.
  const backupNow =
    deployable && available ? (
      <ActionForm
        action={requestObjectBackup.bind(null, tenant, id, environment)}
        submit={
          <>
            <DatabaseBackupIcon data-icon="inline-start" />
            {t("appObjects.backupNow")}
          </>
        }
        success={t("appObjects.backupRequested")}
        variant="outline"
        size="sm"
      />
    ) : null

  return (
    <div className="flex flex-col gap-4">
      <SectionCard
        title={t("appObjects.backups")}
        description={t("appObjects.backupsHint")}
        action={backupNow}
        flush
      >
        <DataTable
          bare
          id="durable-object-backups"
          columns={[
            { id: "taken", header: t("appObjects.backupTaken") },
            { id: "trigger", header: t("appObjects.backupTrigger") },
            { id: "files", header: t("appObjects.backupFiles") },
            { id: "size", header: t("appObjects.backupSize") },
            { id: "uploaded", header: t("appObjects.backupUploaded") },
            { id: "runner", header: t("appObjects.runner") },
            ...(deployable ? [{ id: "actions", header: "" }] : []),
          ]}
          empty={t("appObjects.noBackups")}
          emptyIcon={DatabaseBackupIcon}
          emptyDescription={t("appObjects.noBackupsHint")}
          rows={list.backups.map((b) => ({
            id: b.id,
            cells: {
              taken: (
                <span className="flex flex-col">
                  <span className="tabular-nums">{time(b.taken_at)}</span>
                  <code className="font-mono text-xs text-muted-foreground">
                    {b.id}
                  </code>
                </span>
              ),
              trigger: b.request ? (
                <StatusBadge tone="info">
                  {t("appObjects.backupOnRequest")}
                </StatusBadge>
              ) : (
                <StatusBadge tone="neutral">
                  {t("appObjects.backupScheduled")}
                </StatusBadge>
              ),
              files: (
                <span className="tabular-nums">{count.format(b.files)}</span>
              ),
              size: (
                <span className="tabular-nums">
                  {formatBytes(locale, b.bytes)}
                </span>
              ),
              uploaded: (
                <span className="tabular-nums">
                  {formatBytes(locale, b.uploaded_bytes)}
                </span>
              ),
              runner:
                b.runner === status.runner.id ? (
                  (status.runner.name ?? (
                    <code className="font-mono text-xs">{b.runner}</code>
                  ))
                ) : (
                  <code className="font-mono text-xs" title={b.runner}>
                    {b.runner.slice(0, 8)}
                  </code>
                ),
              ...(deployable
                ? {
                    actions: (
                      <ActionForm
                        action={restoreObjects.bind(
                          null,
                          tenant,
                          id,
                          environment
                        )}
                        submit={t("appObjects.restoreThis")}
                        icon={<ArchiveRestoreIcon />}
                        confirm={t(
                          available
                            ? "appObjects.restoreConfirm"
                            : "appObjects.restoreMoveConfirm",
                          { time: time(b.taken_at) }
                        )}
                        confirmLabel={t("appObjects.restore")}
                        success={t("appObjects.restoreRequested")}
                      >
                        <input type="hidden" name="backup" value={b.id} />
                      </ActionForm>
                    ),
                  }
                : {}),
            },
          }))}
          footer={
            <CursorPager
              href={href}
              cursor={cursor}
              trail={trail}
              next={list.cursor}
              range={t("appObjects.backupsRange", {
                page: String(page),
                from: String(list.backups.length > 0 ? from : 0),
                to: String(from + list.backups.length - 1),
              })}
            />
          }
        />
      </SectionCard>
      <div className="grid gap-4 lg:grid-cols-2 lg:items-start">
        <DetailList
          title={t("appObjects.backupState")}
          rows
          items={[
            {
              label: t("appObjects.backupSchedule"),
              value:
                status.backup_minutes > 0
                  ? t("appObjects.backupEvery", {
                      minutes: String(status.backup_minutes),
                    })
                  : t("appObjects.backupRequestOnly"),
            },
            {
              label: t("appObjects.backupLastCheck"),
              value: status.last_check_at ? (
                <span className="tabular-nums">
                  {time(status.last_check_at)}
                </span>
              ) : (
                <span className="text-muted-foreground">
                  {t("appObjects.backupNotYet")}
                </span>
              ),
            },
            {
              label: t("appObjects.backupResult"),
              value: status.last_error ? (
                <StatusBadge tone="danger">
                  {t("appObjects.backupFailed")}
                </StatusBadge>
              ) : status.last_check_at ? (
                <StatusBadge tone="success">
                  {t("appObjects.backupOk")}
                </StatusBadge>
              ) : (
                "–"
              ),
            },
            ...(status.backup_requested_at
              ? [
                  {
                    label: t("appObjects.backupPending"),
                    value: (
                      <span className="tabular-nums">
                        {time(status.backup_requested_at)}
                      </span>
                    ),
                  },
                ]
              : []),
            ...(restore
              ? [
                  {
                    label: t("appObjects.restoreLast"),
                    value: (
                      <span className="flex flex-col items-end">
                        <code className="font-mono text-xs">
                          {restore.backup}
                        </code>
                        <span className="text-xs text-muted-foreground tabular-nums">
                          {t("appObjects.restoreRequestedAt", {
                            time: time(restore.requested_at),
                          })}
                        </span>
                      </span>
                    ),
                  },
                  {
                    label: t("appObjects.restoreState"),
                    value: (
                      <span className="flex flex-col items-end gap-1">
                        <StatusBadge tone={RESTORE_TONE[restore.state]}>
                          {t(RESTORE_STATE[restore.state])}
                        </StatusBadge>
                        {restore.finished_at && (
                          <span className="text-xs text-muted-foreground tabular-nums">
                            {time(restore.finished_at)}
                          </span>
                        )}
                      </span>
                    ),
                  },
                ]
              : []),
          ]}
        />
        {deployable && (
          <ActionForm
            action={restoreObjects.bind(null, tenant, id, environment)}
            title={t("appObjects.restore")}
            description={t(
              available
                ? "appObjects.restoreInPlaceHint"
                : "appObjects.restoreMoveHint"
            )}
            hint={available ? t("appObjects.restoreAvailableHint") : undefined}
            submit={
              <>
                <ArchiveRestoreIcon data-icon="inline-start" />
                {t("appObjects.restore")}
              </>
            }
            confirm={t(
              available
                ? "appObjects.restoreFormConfirm"
                : "appObjects.restoreMoveFormConfirm"
            )}
            confirmLabel={t("appObjects.restore")}
            success={t("appObjects.restoreRequested")}
            variant="outline"
          >
            <SelectField
              name="backup"
              label={t("appObjects.restoreBackup")}
              defaultValue="latest"
              options={[
                { value: "latest", label: t("appObjects.restoreLatest") },
                ...list.backups.map((b) => ({
                  value: b.id,
                  label: time(b.taken_at),
                })),
                ...(available
                  ? []
                  : [{ value: "none", label: t("appObjects.restoreNone") }]),
              ]}
            />
            <TextField
              name="runner"
              label={t("appObjects.restoreRunner")}
              description={t("appObjects.restoreRunnerHint")}
              placeholder="00000000-0000-0000-0000-000000000000"
              autoComplete="off"
              spellCheck={false}
            />
          </ActionForm>
        )}
      </div>
      {restore?.state === "failed" && (
        <Alert variant="destructive">
          <AlertDescription>
            {t("appObjects.restoreFailedError", {
              error: restore.error ?? "",
            })}
          </AlertDescription>
        </Alert>
      )}
      {status.last_error && (
        <Alert variant="destructive">
          <AlertDescription>
            {t("appObjects.backupError", { error: status.last_error })}
          </AlertDescription>
        </Alert>
      )}
    </div>
  )
}
