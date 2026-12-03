import {
  AlertCircleIcon,
  ArrowLeftIcon,
  ContainerIcon,
  TagIcon,
  Trash2Icon,
} from "lucide-react"
import Link from "next/link"

import { ActionForm } from "@/components/page/action-form"
import { Code } from "@/components/page/code"
import { CopyButton } from "@/components/page/copy-button"
import { DataTable } from "@/components/page/data-table"
import { DetailList } from "@/components/page/detail-list"
import { EmptyState } from "@/components/page/empty-state"
import { DetailLayout } from "@/components/page/layouts"
import { ListToolbar } from "@/components/page/list-toolbar"
import { NameCell } from "@/components/page/name-cell"
import { PageHeader } from "@/components/page/page-header"
import { Pager } from "@/components/page/pager"
import { ResourceCard } from "@/components/page/resource-grid"
import { ResourceList } from "@/components/page/resource-list"
import { SectionCard } from "@/components/page/section-card"
import { StatusBadge } from "@/components/page/status-badge"
import type { View } from "@/components/page/view-toggle"
import { Alert, AlertDescription } from "@/components/ui/alert"
import { Button } from "@/components/ui/button"
import { ApiError, load } from "@/lib/control"
import { getLocale, getT } from "@/lib/i18n/server"
import { listUrl } from "@/lib/list"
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
 * (`?repository=`), with how to sign in and push in the rail: the browser way through the opngw
 * credential helper first, a management token only for pipelines (ADR-0089).
 */
export default async function RegistryPage({
  params,
  searchParams,
}: {
  params: Promise<{ tenant: string }>
  searchParams: Promise<{
    q?: string
    page?: string
    view?: string
    repository?: string
  }>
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
  const view: View = query.view === "grid" ? "grid" : "list"
  const state = { q: query.q, view: view === "grid" ? view : undefined }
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
  const date = new Intl.DateTimeFormat(locale, { dateStyle: "medium" })
  const repositoryHref = (r: RegistryRepository) =>
    `?${new URLSearchParams({ repository: r.path })}`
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
          <p className="text-muted-foreground">{t("registry.install")}</p>
          <Code
            size="sm"
            language="bash"
            value={`opngw registry setup ${loginTarget}\ndocker push ${example}:1.0`}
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
      <SectionCard title={t("registry.ci")}>
        <div className="flex flex-col gap-3">
          <p className="text-muted-foreground">{t("registry.ciHint")}</p>
          <Code
            size="sm"
            language="bash"
            value={`printf %s "$OPNGW_TOKEN" | docker login ${host} -u ci --password-stdin`}
          />
        </div>
      </SectionCard>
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
                id="registry-tags"
                // The API has no sort: these headers sort only the loaded page in the browser.
                columns={[
                  { id: "tag", header: t("registry.tag"), sortable: true },
                  { id: "digest", header: t("registry.digest") },
                  {
                    id: "size",
                    header: t("registry.size"),
                    align: "right",
                    sortable: true,
                  },
                  { id: "platforms", header: t("registry.platforms") },
                  {
                    id: "created",
                    header: t("registry.created"),
                    sortable: true,
                  },
                  {
                    id: "actions",
                    header: "",
                    align: "right",
                    className: "w-0",
                  },
                ]}
                empty={t("registry.noTags")}
                rows={tags.tags.map((tag) => ({
                  id: tag.digest + tag.tag,
                  sortValues: {
                    tag: tag.tag,
                    size: tag.size,
                    created: tag.created,
                  },
                  cells: {
                    tag: <NameCell icon={TagIcon}>{tag.tag}</NameCell>,
                    digest: (
                      <span className="flex items-center gap-1">
                        <code className="font-mono text-xs text-muted-foreground">
                          {tag.digest.slice(0, 19)}
                        </code>
                        <CopyButton
                          value={`${host}/${organization.slug}/${query.repository}@${tag.digest}`}
                        />
                      </span>
                    ),
                    size: SIZE.format(tag.size),
                    platforms: tag.platforms.join(", ") || "–",
                    created: tag.created
                      ? date.format(new Date(tag.created))
                      : "–",
                    actions: list.can_delete ? (
                      <ActionForm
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
                  },
                }))}
              />
            </SectionCard>
            <Pager
              page={page}
              total={tags.total}
              params={{ repository: query.repository }}
            />
          </>
        ) : (
          <ResourceList
            view={view}
            id="registry-repositories"
            toolbar={
              <ListToolbar
                state={state}
                view={view}
                placeholder={t("registry.search")}
                sorts={[{ label: t("common.name") }]}
              />
            }
            filtered={!!query.q}
            columns={[
              {
                id: "repository",
                header: t("registry.repository"),
                sortHref: listUrl(state)({ sort: undefined }),
                sorted: "asc",
              },
              { id: "image", header: t("registry.image") },
            ]}
            empty={t("registry.empty")}
            emptyIcon={ContainerIcon}
            emptyDescription={t("registry.emptyHint")}
            rows={list.repositories.map((r) => ({
              id: r.path,
              cells: {
                repository: (
                  <NameCell icon={ContainerIcon} href={repositoryHref(r)}>
                    {r.path}
                  </NameCell>
                ),
                image: (
                  <code className="font-mono text-xs text-muted-foreground">
                    {r.image}
                  </code>
                ),
              },
            }))}
            cards={list.repositories.map((r) => (
              <ResourceCard
                key={r.path}
                href={repositoryHref(r)}
                icon={ContainerIcon}
                title={r.path}
                meta={<span className="font-mono text-xs">{r.image}</span>}
              />
            ))}
            footer={<Pager page={page} total={list.total} params={state} />}
          />
        )}
      </DetailLayout>
    </>
  )
}
