import { StatusBadge, type Tone } from "@/components/opngw/status-badge"
import { NativeSelect, NativeSelectOption } from "@/components/ui/native-select"
import { Button } from "@/components/ui/button"
import { getT } from "@/lib/i18n/server"
import type { Application, ChangeStream } from "@/lib/types"

const STREAM_TONE: Record<ChangeStream["status"], Tone> = {
  starting: "neutral",
  active: "success",
  reset: "warning",
  error: "danger",
}

/** The state of a change stream's last pass. */
export async function StreamBadge({ stream }: { stream: ChangeStream }) {
  const t = await getT()
  return (
    <StatusBadge tone={STREAM_TONE[stream.status] ?? "neutral"}>
      {t(`appChanges.status.${stream.status}`)}
    </StatusBadge>
  )
}

/** A retention in whole days or hours, e.g. `1d` or `12h`. */
export function retention(seconds: number): string {
  return seconds % 86_400 === 0
    ? `${seconds / 86_400}d`
    : `${Math.round(seconds / 3600)}h`
}

/** The application resources whose manifest entry can declare `changes:`. */
export const streamable = (app: Application) =>
  app.resources.some((r) => r.kind === "sqlite" || r.kind === "postgres")

/** A plain GET form that picks the environment (and on the Changes page the stream). */
export async function EnvironmentForm({
  app,
  environment,
  streams,
  resource,
}: {
  app: Application
  environment: string
  streams?: ChangeStream[]
  resource?: string
}) {
  const t = await getT()
  if (app.environments.length < 2 && (!streams || streams.length < 2))
    return null
  return (
    <form method="get" className="flex flex-wrap items-center gap-2">
      <NativeSelect
        name="env"
        size="sm"
        defaultValue={environment}
        aria-label={t("apps.environment")}
      >
        {app.environments.map((e) => (
          <NativeSelectOption key={e} value={e}>
            {e}
          </NativeSelectOption>
        ))}
      </NativeSelect>
      {streams && streams.length > 1 && (
        <NativeSelect
          name="resource"
          size="sm"
          defaultValue={resource}
          aria-label={t("appChanges.stream")}
        >
          {streams.map((s) => (
            <NativeSelectOption key={s.resource} value={s.resource}>
              {s.resource}
            </NativeSelectOption>
          ))}
        </NativeSelect>
      )}
      <Button type="submit" variant="outline" size="sm">
        {t("appChanges.show")}
      </Button>
    </form>
  )
}

/** The manifest lines that turn a stream and a webhook on (ADR-0128). */
export const MANIFEST_EXAMPLE = `resources:
  db:
    kind: postgres
    changes:
      tables: [public.orders]
      retention: 1d
      webhooks:
        - name: orders-to-queue
          tables: [public.orders]
          events: [insert, update]
          queue: order-events
  order-events: { kind: queue }
`
