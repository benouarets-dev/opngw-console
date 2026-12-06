import { AlertCircleIcon, InfoIcon } from "lucide-react"

import { DataTable } from "@/components/app/data-table"
import { DetailList } from "@/components/opngw/detail-list"
import { PageHeader } from "@/components/opngw/page-header"
import { StatusBadge, type Tone } from "@/components/opngw/status-badge"
import { Alert, AlertDescription } from "@/components/ui/alert"
import { ApiError, load } from "@/lib/control"
import { getLocale, getT } from "@/lib/i18n/server"
import { getTenant } from "@/lib/session"
import type { MessageKey } from "@/lib/i18n"
import type { BucketReplicationView } from "@/lib/types"

import { BucketTabs } from "../tabs"

const STATUS: Record<
  BucketReplicationView["status"],
  { tone: Tone; label: MessageKey; hint: MessageKey }
> = {
  replicated: {
    tone: "success",
    label: "storage.replicationReplicated",
    hint: "storage.replicationReplicatedHint",
  },
  degraded: {
    tone: "warning",
    label: "storage.replicationDegraded",
    hint: "storage.replicationDegradedHint",
  },
  unavailable: {
    tone: "danger",
    label: "storage.replicationUnavailable",
    hint: "storage.replicationUnavailableHint",
  },
  unplaced: {
    tone: "neutral",
    label: "storage.replicationUnplaced",
    hint: "storage.replicationUnplacedHint",
  },
}

/**
 * Where a bucket is kept and how its replicas are doing (opngw ADR-0139): the status, the
 * replication factor, the epoch and the replica set, primary first. A 404 means the bucket is not
 * replicated.
 */
export default async function BucketReplicationPage({
  params,
}: {
  params: Promise<{ tenant: string; bucket: string }>
}) {
  const { tenant, bucket: raw } = await params
  const bucket = decodeURIComponent(raw)
  await getTenant(tenant)
  const [t, locale] = await Promise.all([getT(), getLocale()])
  let view: BucketReplicationView | null
  try {
    view = await load<BucketReplicationView>(
      `/tenants/${tenant}/storage/buckets/${encodeURIComponent(bucket)}/replication`
    )
  } catch (error) {
    if (error instanceof ApiError && error.status === 404) {
      view = null
    } else if (error instanceof ApiError) {
      return (
        <>
          <PageHeader title={bucket} />
          <BucketTabs tenant={tenant} bucket={bucket} value="replication" />
          <Alert variant="destructive">
            <AlertCircleIcon />
            <AlertDescription>{error.message}</AlertDescription>
          </Alert>
        </>
      )
    } else {
      throw error
    }
  }
  if (!view) {
    return (
      <>
        <PageHeader title={bucket} description={t("storage.replicationHint")} />
        <BucketTabs tenant={tenant} bucket={bucket} value="replication" />
        <Alert>
          <InfoIcon />
          <AlertDescription>{t("storage.replicationNone")}</AlertDescription>
        </Alert>
      </>
    )
  }
  const status = STATUS[view.status] ?? STATUS.unplaced
  const date = new Intl.DateTimeFormat(locale, {
    dateStyle: "medium",
    timeStyle: "medium",
  })
  return (
    <>
      <PageHeader title={bucket} description={t("storage.replicationHint")} />
      <BucketTabs tenant={tenant} bucket={bucket} value="replication" />
      <DetailList
        title={t("storage.replication")}
        columns={3}
        items={[
          {
            key: "status",
            label: t("storage.replicationStatus"),
            value: (
              <div className="flex flex-col items-start gap-1.5">
                <StatusBadge tone={status.tone}>{t(status.label)}</StatusBadge>
                <span className="text-sm text-muted-foreground">
                  {t(status.hint)}
                </span>
              </div>
            ),
          },
          {
            key: "factor",
            label: t("storage.replicationFactor"),
            value: String(view.replication_factor),
          },
          {
            key: "epoch",
            label: t("storage.replicationEpoch"),
            value: (
              <div className="flex flex-col gap-1.5">
                <span className="tabular-nums">{view.epoch ?? "—"}</span>
                <span className="text-sm text-muted-foreground">
                  {t("storage.replicationEpochHint")}
                </span>
              </div>
            ),
          },
        ]}
      />
      <DataTable
        id="bucket-replicas"
        columns={[
          { id: "node", header: t("storage.replicaNode") },
          { id: "role", header: t("storage.replicaRole") },
          { id: "ready", header: t("storage.replicaReady") },
          { id: "sync", header: t("storage.replicaInSync") },
          { id: "reported", header: t("storage.replicaReported") },
        ]}
        rows={view.replicas.map((replica) => ({
          id: replica.node_id,
          cells: {
            node: <code className="font-mono text-xs">{replica.node_id}</code>,
            role:
              replica.role === "primary"
                ? t("storage.replicaPrimary")
                : t("storage.replicaFollower"),
            ready: replica.ready ? (
              <StatusBadge tone="success">
                {t("storage.replicaReadyYes")}
              </StatusBadge>
            ) : (
              <StatusBadge tone="info" pulse>
                {t("storage.replicaFilling")}
              </StatusBadge>
            ),
            sync: replica.in_sync ? (
              <StatusBadge tone="success">
                {t("storage.replicaSyncYes")}
              </StatusBadge>
            ) : (
              <StatusBadge tone="warning">
                {t("storage.replicaSyncNo")}
              </StatusBadge>
            ),
            reported: replica.reported_at
              ? date.format(new Date(replica.reported_at))
              : "—",
          },
          sortValues: {
            ready: replica.ready ? 1 : 0,
            sync: replica.in_sync ? 1 : 0,
            reported: replica.reported_at ?? "",
          },
        }))}
        empty={t("storage.replicasEmpty")}
      />
    </>
  )
}
