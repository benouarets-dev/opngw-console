import { Badge } from "@/components/ui/badge"
import type { MessageKey, Translate } from "@/lib/i18n"
import type { ObjectLanguage, ObjectRuntime } from "@/lib/types"

const LANGUAGE: Record<ObjectLanguage, MessageKey> = {
  javascript: "appObjects.languageJavascript",
  typescript: "appObjects.languageTypescript",
  go: "appObjects.languageGo",
  python: "appObjects.languagePython",
  rust: "appObjects.languageRust",
}

const RUNTIME: Record<ObjectRuntime, MessageKey> = {
  isolate: "appObjects.runtimeIsolate",
  container: "appObjects.runtimeContainer",
}

/** The language of a Durable Object class as a small badge; muted text until it is reported. */
export function LanguageBadge({
  language,
  t,
}: {
  language: ObjectLanguage | null | undefined
  t: Translate
}) {
  if (!language || !(language in LANGUAGE))
    return (
      <span className="text-sm text-muted-foreground">
        {t("appObjects.languageUnknown")}
      </span>
    )
  return (
    <Badge variant="secondary" className="font-mono text-[0.7rem] font-normal">
      {t(LANGUAGE[language])}
    </Badge>
  )
}

/** Where a namespace's objects live: workerd or a class host (ADR-0121 §1). */
export function runtimeLabel(runtime: ObjectRuntime, t: Translate) {
  return t(RUNTIME[runtime])
}
