import { ArrowUpRightIcon, CircleAlertIcon } from "lucide-react"

import { Code } from "@/components/app/code"
import { StatusBadge, type Tone } from "@/components/opngw/status-badge"
import { Alert, AlertDescription, AlertTitle } from "@/components/ui/alert"
import type { Translate } from "@/lib/i18n"
import type { WranglerDiagnostic, WranglerTranslation } from "@/lib/types"

const TONE: Record<WranglerDiagnostic["level"], Tone> = {
  error: "danger",
  warning: "warning",
  info: "info",
}

const ORDER: Record<WranglerDiagnostic["level"], number> = {
  error: 0,
  warning: 1,
  info: 2,
}

/**
 * The dry run of a Workers project's Wrangler configuration (opngw ADR-0122), read-only: the file
 * and framework found, whether it runs on opngw, the generated `opngw.yaml` and the diagnostics
 * with their docs. Errors come first; `blocked` names what they refuse (create, deploy).
 */
export function WranglerPanel({
  t,
  translation,
  blocked,
  showManifest = true,
}: {
  t: Translate
  translation: WranglerTranslation
  /** The message shown when there are errors (what they block). */
  blocked?: string
  showManifest?: boolean
}) {
  const diagnostics = [...translation.diagnostics].sort(
    (a, b) => ORDER[a.level] - ORDER[b.level]
  )
  const framework = translation.framework
  return (
    <div className="flex flex-col gap-4">
      <dl className="grid grid-cols-[auto_1fr] gap-x-6 gap-y-2 text-sm">
        <dt className="text-muted-foreground">{t("wrangler.source")}</dt>
        <dd className="font-mono text-xs leading-5">{translation.source}</dd>
        <dt className="text-muted-foreground">{t("wrangler.framework")}</dt>
        <dd>
          {framework ? (
            <>
              <span className="font-medium">{framework.name}</span>
              {framework.adapter && (
                <span className="text-muted-foreground">
                  {" · "}
                  <span className="font-mono text-xs">{framework.adapter}</span>
                </span>
              )}
            </>
          ) : (
            t("wrangler.plainWorker")
          )}
        </dd>
        <dt className="text-muted-foreground">{t("wrangler.status")}</dt>
        <dd>
          <StatusBadge tone={translation.ok ? "success" : "danger"}>
            {translation.ok ? t("wrangler.ok") : t("wrangler.notOk")}
          </StatusBadge>
        </dd>
      </dl>
      {!translation.ok && (
        <Alert variant="destructive">
          <CircleAlertIcon />
          <AlertTitle>{t("wrangler.errorsTitle")}</AlertTitle>
          <AlertDescription>
            {blocked ?? t("wrangler.errorsHint")}
          </AlertDescription>
        </Alert>
      )}
      {diagnostics.length > 0 && (
        <section className="flex flex-col gap-2">
          <h3 className="text-sm font-medium">{t("wrangler.diagnostics")}</h3>
          <ul className="flex flex-col divide-y rounded-lg border text-sm">
            {diagnostics.map((d, index) => (
              <li
                key={`${d.code}-${d.path}-${index}`}
                className="flex flex-col gap-1 px-3 py-2"
              >
                <div className="flex flex-wrap items-center gap-2">
                  <StatusBadge tone={TONE[d.level]}>
                    {t(`wrangler.level.${d.level}`)}
                  </StatusBadge>
                  <code className="font-mono text-xs">{d.code}</code>
                  {d.path && (
                    <code className="font-mono text-xs text-muted-foreground">
                      {d.path}
                    </code>
                  )}
                  {d.docs && (
                    <a
                      href={d.docs}
                      target="_blank"
                      rel="noreferrer"
                      className="ml-auto inline-flex items-center gap-1 text-xs text-muted-foreground hover:text-foreground hover:underline"
                    >
                      {t("wrangler.docs")}
                      <ArrowUpRightIcon className="size-3" />
                    </a>
                  )}
                </div>
                <p className="text-muted-foreground">{d.message}</p>
              </li>
            ))}
          </ul>
        </section>
      )}
      {showManifest && translation.ok && translation.manifest && (
        <Code
          value={translation.manifest}
          language="yaml"
          title="opngw.yaml"
          size="sm"
          contentClassName="max-h-96"
        />
      )}
    </div>
  )
}
