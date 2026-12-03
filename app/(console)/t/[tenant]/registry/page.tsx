import {
  AlertCircleIcon,
  ArrowLeftIcon,
  ContainerIcon,
  Trash2Icon,
} from "lucide-react"
import Link from "next/link"

import { ActionForm } from "@/components/page/action-form"
import { Code } from "@/components/page/code"
import { CopyButton } from "@/components/page/copy-button"
import { DataTable, SearchField } from "@/components/page/data-table"
import { DetailList } from "@/components/page/detail-list"
import { EmptyState } from "@/components/page/empty-state"
import { DetailLayout } from "@/components/page/layouts"
import { PageHeader } from "@/components/page/page-header"
import { Pager } from "@/components/page/pager"
import { SectionCard } from "@/components/page/section-card"
import { StatusBadge } from "@/components/page/status-badge"
import { Alert, AlertDescription } from "@/components/ui/alert"
import { Button } from "@/components/ui/button"
import { ApiError, load } from "@/lib/control"
import { getLocale, getT } from "@/lib/i18n/server"
import { PAGE_SIZE, pageOf } from "@/lib/paging"
import { getTenant } from "@/lib/session"
import type { RegistryRepository, RegistryTag } from "@/lib/types"

import { deleteManifest } from "./actions"

const SIZE = new Intl.NumberFormat("en", {
  notation: "compact",
  style: "unit",
  unit: "byte",
  unitDisplay: "narrow",
})

/**
 * The organization's image registry (ADR-0077): repositories, or the tags of one
 * (`?repository=`), with how to sign in and push in the rail.
 */
export default async function RegistryPage({
  params,
  searchParams,
}: {
  params: Promise<{ tenant: string }>
  searchParams: Promise<{ q?: string; page?: string; repository?: string }>
}) {
  const [{ tenant }, query] = await Promise.all([params, searchParams])
  const [{ organization }, t, locale, info] = await Promise.all([
    getTenant(tenant),
    getT(),
    getLocale(),
    load<{ host: string | null }>("/registry"),
  ])
  const header = (
    <PageHeader
      title={query.repository ?? t("registry.title")}
      description={query.repository ? undefined : t("registry.hint")}
    />
  )
  if (!info.host) {
    return (
      <>
        {header}
        <EmptyState
          icon={ContainerIcon}
          title={t("registry.notConfigured")}
          description={t("registry.notConfiguredHint")}
        />
      </>
    )
  }
  const host = info.host
  // The command line tool speaks plain HTTP only to a local development registry.
  const loginTarget = /^(localhost|127\.0\.0\.1)(:|$)/.test(host)
    ? `http://${host}`
    : host
  const page = pageOf(query.page)
  const paging = {
    q: query.q ?? "",
    offset: String((page - 1) * PAGE_SIZE),
    limit: String(PAGE_SIZE),
  }
  const org = `/organizations/${organization.id}/registry`
  // The repositories also say what the user may do; an unreachable registry is no error page.
  const list = await load<{
    repositories: RegistryRepository[]
    total: number
    can_push: boolean
    can_delete: boolean
  }>(
    `${org}/repositories?${new URLSearchParams(query.repository ? { limit: "1" } : paging)}`
  ).catch((error: unknown) => {
    if (error instanceof ApiError && error.status >= 500) return null
    throw error
  })
  const tags =
    list && query.repository
      ? await load<{ tags: RegistryTag[]; total: number }>(
          `${org}/tags?${new URLSearchParams({ ...paging, repository: query.repository })}`
        ).catch((error: unknown) => {
          if (error instanceof ApiError && error.status >= 500) return null
          throw error
        })
      : null
  const date = new Intl.DateTimeFormat(locale, {
    dateStyle: "medium",
    timeStyle: "short",
  })
  const example = `${host}/${organization.slug}/${query.repository ?? "shop/api"}`

  const rail = (
    <>
      <DetailList
        title={t("registry.connection")}
        rows
        items={[
          {
            label: t("registry.host"),
            value: <code className="font-mono text-xs">{host}</code>,
          },
          {
            label: t("registry.namespace"),
            value: (
              <code className="font-mono text-xs">{organization.slug}/</code>
            ),
          },
          ...(list
            ? [
                {
                  label: t("registry.access"),
                  value: (
                    <StatusBadge tone={list.can_push ? "success" : "neutral"}>
                      {list.can_push
                        ? t("registry.accessPush")
                        : t("registry.accessPull")}
                    </StatusBadge>
                  ),
                },
              ]
            : []),
        ]}
      />
      <SectionCard title={t("registry.signIn")}>
        <div className="flex flex-col gap-3">
          <p className="text-muted-foreground">{t("registry.signInBrowser")}</p>
          <Code
            size="sm"
            language="bash"
            value={`opngw registry login ${loginTarget}`}
          />
          <p className="text-muted-foreground">{t("registry.signInToken")}</p>
          <Code
            size="sm"
            language="bash"
            value={`echo "$OPNGW_TOKEN" | docker login ${host} -u token --password-stdin`}
          />
        </div>
      </SectionCard>
      {list?.can_push && (
        <SectionCard title={t("registry.push")}>
          <Code
            size="sm"
            language="bash"
            value={`docker tag shop-api ${example}:1.0\ndocker push ${example}:1.0`}
          />
        </SectionCard>
      )}
    </>
  )

  return (
    <>
      {header}
      <DetailLayout rail={rail}>
        {!list || (query.repository && !tags) ? (
          <Alert variant="destructive">
            <AlertCircleIcon />
            <AlertDescription>{t("registry.unavailable")}</AlertDescription>
          </Alert>
        ) : query.repository && tags ? (
          <>
            <Button
              variant="ghost"
              size="sm"
              className="w-fit"
              nativeButton={false}
              render={<Link href="?" />}
            >
              <ArrowLeftIcon data-icon="inline-start" />
              {t("registry.back")}
            </Button>
            <SectionCard title={t("registry.tags")} flush>
              <DataTable
                bare
                columns={[
                  t("registry.tag"),
                  t("registry.digest"),
                  { label: t("registry.size"), align: "right" },
                  t("registry.platforms"),
                  t("registry.created"),
                  { label: "", align: "right", className: "w-0" },
                ]}
                empty={t("registry.noTags")}
                rows={tags.tags.map((tag) => ({
                  key: tag.digest + tag.tag,
                  cells: [
                    <code key="t" className="font-mono font-medium">
                      {tag.tag}
                    </code>,
                    <span key="d" className="flex items-center gap-1">
                      <code className="font-mono text-xs text-muted-foreground">
                        {tag.digest.slice(0, 19)}
                      </code>
                      <CopyButton
                        value={`${host}/${organization.slug}/${query.repository}@${tag.digest}`}
                      />
                    </span>,
                    SIZE.format(tag.size),
                    tag.platforms.join(", ") || "–",
                    tag.created ? date.format(new Date(tag.created)) : "–",
                    list.can_delete ? (
                      <ActionForm
                        key="x"
                        action={deleteManifest.bind(
                          null,
                          tenant,
                          organization.id,
                          query.repository as string,
                          tag.digest
                        )}
                        submit={t("registry.deleteManifest")}
                        confirm={t("registry.deleteConfirm")}
                        icon={<Trash2Icon />}
                        variant="destructive"
                      />
                    ) : null,
                  ],
                }))}
              />
            </SectionCard>
            <Pager
              page={page}
              total={tags.total}
              params={{ repository: query.repository }}
            />
          </>
        ) : list.repositories.length === 0 && !query.q ? (
          <EmptyState
            icon={ContainerIcon}
            title={t("registry.empty")}
            description={t("registry.emptyHint")}
          />
        ) : (
          <DataTable
            toolbar={
              <SearchField placeholder={t("registry.search")} value={query.q} />
            }
            columns={[t("registry.repository"), t("registry.image")]}
            empty={t("registry.empty")}
            emptyIcon={ContainerIcon}
            rows={list.repositories.map((r) => ({
              key: r.path,
              cells: [
                <Link
                  key="n"
                  href={`?${new URLSearchParams({ repository: r.path })}`}
                  className="flex items-center gap-2 font-medium underline-offset-4 hover:underline"
                >
                  <ContainerIcon className="size-4 text-muted-foreground" />
                  {r.path}
                </Link>,
                <code
                  key="i"
                  className="font-mono text-xs text-muted-foreground"
                >
                  {r.image}
                </code>,
              ],
            }))}
            footer={
              <Pager page={page} total={list.total} params={{ q: query.q }} />
            }
          />
        )}
      </DetailLayout>
    </>
  )
}
