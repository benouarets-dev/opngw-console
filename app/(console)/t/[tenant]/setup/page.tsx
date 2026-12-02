import { CheckIcon, RocketIcon } from "lucide-react"
import type { Metadata } from "next"
import Link from "next/link"

import { ActionForm } from "@/components/action-form"
import { FormTagInput } from "@/components/form-controls"
import { SelectField, TextField } from "@/components/field"
import { PageHeader } from "@/components/page-header"
import { SecretValue } from "@/components/secret-value"
import { Button } from "@/components/ui/button"
import {
  Card,
  CardContent,
  CardDescription,
  CardHeader,
  CardTitle,
} from "@/components/ui/card"
import { getT } from "@/lib/i18n/server"
import { canDeploy, canWrite, getTenant } from "@/lib/session"
import { SETUP_STEPS, type SetupStep, setupState } from "@/lib/setup"
import { cn } from "@/lib/utils"

import {
  createApi,
  createPool,
  createRoute,
  deploy,
  hideGuide,
} from "../actions"

export const metadata: Metadata = { title: "Setup guide" }

/** Guided tenant setup: target pool → API → route → deploy → test request. */
export default async function SetupGuide({
  params,
  searchParams,
}: {
  params: Promise<{ tenant: string }>
  searchParams: Promise<{ step?: string }>
}) {
  const [{ tenant }, { step: requested }] = await Promise.all([
    params,
    searchParams,
  ])
  const [{ entry }, t, state] = await Promise.all([
    getTenant(tenant),
    getT(),
    setupState(tenant),
  ])
  const step: SetupStep =
    SETUP_STEPS.find((s) => s === requested) ?? state.next ?? "test"
  const writable = canWrite(entry)
  const index = SETUP_STEPS.indexOf(step)
  const following = SETUP_STEPS[index + 1]
  const route = state.routes[0]
  const example = route
    ? `curl -i https://${route.host ?? "<your-domain>"}${route.prefix}`
    : ""

  const content: Record<SetupStep, React.ReactNode> = {
    pool: (
      <ActionForm
        action={createPool.bind(null, tenant)}
        submit={t("setup.createPool")}
        className="grid gap-4"
      >
        <TextField
          name="name"
          label={t("common.name")}
          required
          defaultValue="backend"
        />
        <FormTagInput
          name="targets"
          label={t("targets.targets")}
          description={t("targets.targetsHint")}
          placeholder="10.0.0.10:8080"
        />
        <TextField
          name="health_path"
          label={t("targets.healthPath")}
          placeholder="/healthz"
        />
      </ActionForm>
    ),
    api: (
      <ActionForm
        action={createApi.bind(null, tenant)}
        submit={t("setup.createApi")}
        className="grid gap-4"
      >
        <TextField
          name="name"
          label={t("common.name")}
          required
          placeholder="orders"
        />
      </ActionForm>
    ),
    route:
      state.apis.length > 0 && state.pools.length > 0 ? (
        <ActionForm
          action={createRoute.bind(null, tenant)}
          submit={t("setup.createRoute")}
          className="grid gap-4"
        >
          <TextField
            name="prefix"
            label={t("routes.prefix")}
            required
            defaultValue={`/${state.apis[0]?.name ?? "api"}`}
          />
          <TextField
            name="host"
            label={t("routes.host")}
            placeholder="api.example.com"
          />
          <SelectField name="api_id" label={t("routes.api")} required>
            {state.apis.map((a) => (
              <option key={a.id} value={a.id}>
                {a.name}
              </option>
            ))}
          </SelectField>
          <SelectField name="pool_id" label={t("routes.pool")} required>
            {state.pools.map((p) => (
              <option key={p.id} value={p.id}>
                {p.name}
              </option>
            ))}
          </SelectField>
          <SelectField
            name="access"
            label={t("access.title")}
            hint={t("access.denyHint")}
            defaultValue="api_key"
          >
            <option value="api_key">{t("access.apiKey")}</option>
            <option value="public">{t("access.public")}</option>
          </SelectField>
        </ActionForm>
      ) : (
        <p className="text-sm text-muted-foreground">{t("setup.routeNeeds")}</p>
      ),
    deploy: state.done.deploy ? (
      <p className="text-sm">
        {t("setup.deployDone").replace(
          "{revision}",
          String(state.rollout.revision)
        )}
      </p>
    ) : canDeploy(entry) ? (
      <ActionForm
        action={deploy.bind(null, tenant)}
        submit={t("deployments.deploy")}
        pendingLabel={t("deployments.deploying")}
      />
    ) : (
      <p className="text-sm text-muted-foreground">{t("setup.noDeploy")}</p>
    ),
    test: (
      <div className="flex flex-col gap-3 text-sm">
        <p>{state.done.test ? t("setup.testDone") : t("setup.testWaiting")}</p>
        {example && (
          <SecretValue label={t("setup.testCommand")} value={example} />
        )}
        {route?.access.public === false && (
          <p className="text-muted-foreground">{t("setup.testKey")}</p>
        )}
      </div>
    ),
  }

  return (
    <>
      <PageHeader
        icon={RocketIcon}
        title={t("setup.title")}
        description={t("setup.hint")
          .replace("{done}", String(state.completed))
          .replace("{total}", String(SETUP_STEPS.length))}
      >
        {!state.dismissed && (
          <ActionForm
            action={hideGuide.bind(null, tenant)}
            submit={t("setup.hide")}
            success={false}
            variant="ghost"
          />
        )}
      </PageHeader>
      <div className="grid gap-6 md:grid-cols-[16rem_1fr]">
        <nav aria-label={t("setup.steps")}>
          <ol className="flex flex-col gap-1">
            {SETUP_STEPS.map((s, i) => (
              <li key={s}>
                <Link
                  href={`/t/${tenant}/setup?step=${s}`}
                  aria-current={s === step ? "step" : undefined}
                  className={cn(
                    "flex items-center gap-3 rounded-md px-2 py-2 text-sm hover:bg-muted",
                    s === step && "bg-muted font-medium"
                  )}
                >
                  <span
                    className={cn(
                      "flex size-6 shrink-0 items-center justify-center rounded-full border text-xs",
                      state.done[s] &&
                        "border-primary bg-primary text-primary-foreground"
                    )}
                  >
                    {state.done[s] ? <CheckIcon className="size-3.5" /> : i + 1}
                  </span>
                  {t(`setup.step.${s}`)}
                </Link>
              </li>
            ))}
          </ol>
        </nav>
        <Card>
          <CardHeader>
            <CardTitle>
              {index + 1}. {t(`setup.step.${step}`)}
            </CardTitle>
            <CardDescription>{t(`setup.about.${step}`)}</CardDescription>
          </CardHeader>
          <CardContent className="flex flex-col gap-6">
            {!writable && step !== "test" ? (
              <p className="text-sm text-muted-foreground">
                {t("setup.readOnly")}
              </p>
            ) : state.done[step] && step !== "deploy" && step !== "test" ? (
              <p className="text-sm">{t("setup.stepDone")}</p>
            ) : (
              content[step]
            )}
            <div className="flex gap-2">
              {following && (
                <Button
                  variant={state.done[step] ? "default" : "outline"}
                  nativeButton={false}
                  render={
                    <Link href={`/t/${tenant}/setup?step=${following}`} />
                  }
                >
                  {state.done[step] ? t("setup.next") : t("setup.skip")}
                </Button>
              )}
              {!following && (
                <Button
                  variant="outline"
                  nativeButton={false}
                  render={<Link href={`/t/${tenant}`} />}
                >
                  {t("setup.finish")}
                </Button>
              )}
            </div>
          </CardContent>
        </Card>
      </div>
    </>
  )
}
