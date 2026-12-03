import { ShieldAlertIcon, Trash2Icon } from "lucide-react"

import { ActionForm } from "@/components/page/action-form"
import { CollapsibleSection } from "@/components/page/collapsible-section"
import { CreateDialog } from "@/components/page/create-dialog"
import { NewButton } from "@/components/page/new-button"
import { DataTable, SearchField } from "@/components/page/data-table"
import { TextField } from "@/components/page/fields"
import { FilterMenu } from "@/components/page/filter-menu"
import {
  FormSlider,
  FormSwitch,
  FormTagInput,
} from "@/components/page/form-controls"
import { LinkTabs } from "@/components/page/link-tabs"
import { PageHeader } from "@/components/page/page-header"
import { PagedTable } from "@/components/page/paged-table"
import { RowActions } from "@/components/page/row-actions"
import { SettingsRows } from "@/components/page/settings-rows"
import { StatusBadge } from "@/components/page/status-badge"
import { Badge } from "@/components/ui/badge"
import { Button } from "@/components/ui/button"
import { NativeSelect, NativeSelectOption } from "@/components/ui/native-select"
import {
  Tooltip,
  TooltipContent,
  TooltipTrigger,
} from "@/components/ui/tooltip"
import { load } from "@/lib/control"
import { getT } from "@/lib/i18n/server"
import { matches } from "@/lib/search"
import { canWrite, getTenant } from "@/lib/session"
import type {
  FirewallRule,
  RuleAction,
  RuleList,
  WafSettings,
} from "@/lib/types"

import {
  addWafException,
  deleteRule,
  deleteRuleList,
  removeWafException,
  saveManaged,
  setRuleEnabled,
} from "../actions"

const CATEGORIES = ["sqli", "xss", "cmdi", "lfi", "ssrf", "protocol"] as const

const ACTIONS = [
  "block",
  "challenge",
  "log",
  "skip",
  "set_header",
  "rate_limit",
] as const

const ACTION_LABEL = {
  block: "firewall.block",
  challenge: "firewall.challenge",
  log: "firewall.log",
  skip: "firewall.skip",
  set_header: "firewall.setHeader",
  rate_limit: "firewall.rateLimit",
} as const

/**
 * The tenant's firewall: custom rules in order, IP lists the rules refer to, and the managed rules
 * (WAF and spam protection). Every change goes live when saved (ADR-0082); there are no drafts.
 */
export default async function FirewallPage({
  params,
  searchParams,
}: {
  params: Promise<{ tenant: string }>
  searchParams: Promise<{
    tab?: string
    page?: string
    lists?: string
    q?: string
    action?: string
    sort?: string
    listsSort?: string
  }>
}) {
  const [{ tenant }, query] = await Promise.all([params, searchParams])
  const { tab: requested, page, lists: listsPage, q, action } = query
  const tab =
    (["rules", "lists", "managed"] as const).find((t) => t === requested) ??
    "rules"
  const { entry } = await getTenant(tenant)
  const t = await getT()
  const [rules, lists, waf] = await Promise.all([
    load<FirewallRule[]>(`/tenants/${tenant}/firewall/rules`),
    load<RuleList[]>(`/tenants/${tenant}/firewall/lists`),
    load<WafSettings>(`/tenants/${tenant}/firewall/waf`),
  ])
  const writable = canWrite(entry)
  const describe = (a: RuleAction) => {
    switch (a.type) {
      case "block":
        return `${t("firewall.block")} (${a.status})`
      case "set_header":
        return `${t("firewall.setHeader")}: ${a.name}`
      case "skip":
        return t("firewall.skip")
      case "challenge":
        return t("firewall.challenge")
      case "rate_limit":
        return `${t("firewall.rateLimit")}: ${a.requests}/${a.window_seconds}s ${(a.keys ?? ["ip.src"]).join(", ")}`
      default:
        return t("firewall.log")
    }
  }
  return (
    <>
      <PageHeader title={t("firewall.title")} description={t("firewall.hint")}>
        {writable && tab === "rules" && (
          <NewButton href={`/t/${tenant}/firewall/new`}>
            {t("firewall.newRule")}
          </NewButton>
        )}
        {writable && tab === "lists" && (
          <NewButton href={`/t/${tenant}/firewall/lists/new`}>
            {t("firewall.newList")}
          </NewButton>
        )}
      </PageHeader>
      <LinkTabs
        value={tab}
        tabs={[
          { value: "rules", label: t("firewall.tabRules"), href: "?tab=rules" },
          { value: "lists", label: t("firewall.tabLists"), href: "?tab=lists" },
          { value: "managed", label: t("waf.tab"), href: "?tab=managed" },
        ]}
      />
      {tab === "rules" && (
        <>
          <p className="max-w-3xl text-sm text-muted-foreground">
            {t("firewall.rulesHint")}
          </p>
          <PagedTable
            id="firewall-rules"
            page={page}
            params={{ tab: "rules", q, action }}
            sort={{ value: query.sort }}
            toolbar={
              <>
                <SearchField
                  placeholder={t("search.table")}
                  value={q}
                  keep={{ tab: "rules", action, sort: query.sort }}
                />
                <FilterMenu
                  label={t("filter.title")}
                  active={!!action}
                  groups={[
                    {
                      label: t("firewall.action"),
                      items: [
                        {
                          label: t("filter.all"),
                          href: `?${new URLSearchParams({ tab: "rules", ...(q ? { q } : {}) })}`,
                          checked: !action,
                        },
                        ...ACTIONS.map((a) => ({
                          label: t(ACTION_LABEL[a]),
                          href: `?${new URLSearchParams({ tab: "rules", ...(q ? { q } : {}), action: a })}`,
                          checked: action === a,
                        })),
                      ],
                    },
                  ]}
                />
              </>
            }
            columns={[
              {
                id: "position",
                header: "#",
                className: "w-10",
                sortable: true,
              },
              {
                id: "description",
                header: t("firewall.description"),
                sortable: true,
              },
              { id: "expression", header: t("firewall.expression") },
              { id: "action", header: t("firewall.action"), sortable: true },
              { id: "actions", header: "", align: "right", className: "w-0" },
            ]}
            empty={t("firewall.emptyRules")}
            emptyIcon={ShieldAlertIcon}
            rows={rules
              .map((r, index) => ({ r, index }))
              .filter(
                ({ r }) =>
                  (!action || r.action.type === action) &&
                  matches(q, r.description, r.expression)
              )
              .map(({ r, index }) => ({
                id: r.id,
                sortValues: {
                  position: index + 1,
                  description: r.description,
                  action: describe(r.action),
                },
                cells: {
                  position: (
                    <span className="text-muted-foreground tabular-nums">
                      {index + 1}
                    </span>
                  ),
                  description: (
                    <span className="flex items-center gap-2 font-medium">
                      {r.description || "–"}
                      {!r.enabled && (
                        <StatusBadge tone="neutral">
                          {t("firewall.disabled")}
                        </StatusBadge>
                      )}
                    </span>
                  ),
                  expression: (
                    <code className="block max-w-xl font-mono text-xs break-all whitespace-normal">
                      {r.expression}
                    </code>
                  ),
                  action: (
                    <Badge
                      variant={
                        r.action.type === "block" ? "destructive" : "secondary"
                      }
                    >
                      {describe(r.action)}
                    </Badge>
                  ),
                  actions: writable ? (
                    <RowActions
                      label={r.description || r.id}
                      actions={[
                        {
                          label: r.enabled
                            ? t("firewall.disable")
                            : t("firewall.enable"),
                          action: setRuleEnabled.bind(
                            null,
                            tenant,
                            r,
                            !r.enabled
                          ),
                        },
                        {
                          label: t("common.delete"),
                          action: deleteRule.bind(null, tenant, r.id),
                          destructive: true,
                        },
                      ]}
                    />
                  ) : null,
                },
              }))}
          />
        </>
      )}
      {tab === "lists" && (
        <>
          <p className="max-w-3xl text-sm text-muted-foreground">
            {t("firewall.listsHint")}
          </p>
          <PagedTable
            id="firewall-lists"
            page={listsPage}
            name="lists"
            params={{ tab: "lists" }}
            sort={{ value: query.listsSort, name: "listsSort" }}
            columns={[
              { id: "name", header: t("firewall.listName"), sortable: true },
              {
                id: "count",
                header: t("firewall.itemCount"),
                align: "right",
                sortable: true,
              },
              { id: "items", header: t("firewall.items") },
              { id: "actions", header: "", align: "right", className: "w-0" },
            ]}
            empty={t("firewall.emptyLists")}
            rows={lists.map((l) => ({
              id: l.id,
              sortValues: { name: l.name, count: l.items.length },
              cells: {
                name: <code className="font-mono font-medium">${l.name}</code>,
                count: l.items.length,
                items: (
                  <code className="block font-mono text-xs break-all whitespace-normal text-muted-foreground">
                    {l.items.slice(0, 5).join(" ")}
                    {l.items.length > 5 ? " …" : ""}
                  </code>
                ),
                actions: writable ? (
                  <ActionForm
                    action={deleteRuleList.bind(null, tenant, l.id)}
                    submit={t("common.delete")}
                    icon={<Trash2Icon />}
                  />
                ) : null,
              },
            }))}
          />
        </>
      )}
      {tab === "managed" && (
        <>
          <p className="max-w-3xl text-sm text-muted-foreground">
            {t("waf.hint")}
          </p>
          {/* One form and one save button for the whole tab. */}
          <ActionForm
            // New settings remount the form: React resets forms after an action to their
            // previous default values otherwise.
            key={waf.updated_at}
            action={saveManaged.bind(null, tenant)}
            submit={t("common.save")}
            hideSubmit={!writable}
            className="gap-8"
          >
            <CollapsibleSection
              title={t("waf.rulesTitle")}
              description={t("waf.rulesHint")}
            >
              <SettingsRows
                rows={[
                  {
                    key: "mode",
                    label: t("waf.mode"),
                    description: t("waf.modeHint"),
                    control: (
                      <NativeSelect
                        id="waf-mode"
                        aria-label={t("waf.mode")}
                        name="mode"
                        defaultValue={waf.mode}
                        disabled={!writable}
                        className="sm:w-56"
                      >
                        <NativeSelectOption value="monitor">
                          {t("waf.monitor")}
                        </NativeSelectOption>
                        <NativeSelectOption value="block">
                          {t("waf.block")}
                        </NativeSelectOption>
                        <NativeSelectOption value="off">
                          {t("waf.off")}
                        </NativeSelectOption>
                      </NativeSelect>
                    ),
                  },
                  ...CATEGORIES.map((c) => ({
                    key: c,
                    label: t(`waf.category.${c}`),
                    description: t(`waf.categoryHint.${c}`),
                    control: (
                      <FormSwitch
                        id={`waf-${c}`}
                        name="category"
                        value={c}
                        label={t(`waf.category.${c}`)}
                        defaultChecked={!waf.disabled.includes(c)}
                        disabled={!writable}
                      />
                    ),
                  })),
                ]}
              />
            </CollapsibleSection>
            <CollapsibleSection
              title={t("spam.title")}
              description={t("spam.hint")}
            >
              <SettingsRows
                rows={[
                  {
                    key: "enabled",
                    label: t("spam.enabled"),
                    description: t("spam.enabledHint"),
                    control: (
                      <FormSwitch
                        id="spam-enabled"
                        name="spam_enabled"
                        label={t("spam.enabled")}
                        defaultChecked={waf.spam?.enabled ?? false}
                        disabled={!writable}
                      />
                    ),
                  },
                  {
                    key: "honeypots",
                    label: t("spam.honeypots"),
                    description: t("spam.honeypotsHint"),
                    control: (
                      <div className="sm:w-72">
                        <FormTagInput
                          name="honeypots"
                          label={t("spam.honeypots")}
                          visibleLabel={false}
                          placeholder="website"
                          defaultValue={waf.spam?.honeypots ?? []}
                        />
                      </div>
                    ),
                  },
                  {
                    key: "duplicates",
                    label: t("spam.duplicates"),
                    description: t("spam.duplicatesHint"),
                    control: (
                      <FormSlider
                        name="duplicates"
                        label={t("spam.duplicates")}
                        min={0}
                        max={100}
                        defaultValue={Math.min(waf.spam?.duplicates ?? 3, 100)}
                        disabled={!writable}
                      />
                    ),
                  },
                  {
                    key: "bursts",
                    label: t("spam.bursts"),
                    description: t("spam.burstsHint"),
                    control: (
                      <FormSlider
                        name="bursts"
                        label={t("spam.bursts")}
                        min={0}
                        max={500}
                        step={5}
                        defaultValue={Math.min(waf.spam?.bursts ?? 10, 500)}
                        disabled={!writable}
                      />
                    ),
                  },
                ]}
              />
            </CollapsibleSection>
            <CollapsibleSection
              title={t("waf.exceptions")}
              description={t("waf.exceptionsHint")}
              action={
                writable && (
                  <CreateDialog
                    variant="outline"
                    size="sm"
                    trigger={t("waf.newException")}
                    title={t("waf.newException")}
                    description={t("waf.exceptionsHint")}
                    action={addWafException.bind(null, tenant)}
                    submit={t("common.create")}
                  >
                    <TextField
                      name="rule"
                      label={t("waf.rule")}
                      description={t("waf.ruleHint")}
                      required
                      placeholder="sqli"
                      className="font-mono"
                    />
                    <TextField
                      name="path_prefix"
                      label={t("waf.pathPrefix")}
                      placeholder="/search"
                      className="font-mono"
                    />
                    <TextField
                      name="location"
                      label={t("waf.location")}
                      description={t("waf.locationHint")}
                      placeholder="arg:q"
                      className="font-mono"
                    />
                  </CreateDialog>
                )
              }
            >
              <DataTable
                id="waf-exceptions"
                columns={[
                  { id: "rule", header: t("waf.rule"), sortable: true },
                  { id: "path", header: t("waf.pathPrefix") },
                  { id: "location", header: t("waf.location") },
                  {
                    id: "actions",
                    header: "",
                    align: "right",
                    className: "w-0",
                  },
                ]}
                empty={t("waf.noExceptions")}
                rows={waf.exceptions.map((e, index) => ({
                  id: `${index}-${e.rule}`,
                  sortValues: { rule: e.rule },
                  cells: {
                    rule: <code className="font-mono text-xs">{e.rule}</code>,
                    path: e.path_prefix ? (
                      <code className="font-mono text-xs">{e.path_prefix}</code>
                    ) : (
                      "–"
                    ),
                    location: e.location ? (
                      <code className="font-mono text-xs">{e.location}</code>
                    ) : (
                      "–"
                    ),
                    actions: writable ? (
                      <Tooltip>
                        <TooltipTrigger
                          render={
                            <Button
                              type="submit"
                              formAction={removeWafException.bind(
                                null,
                                tenant,
                                index
                              )}
                              variant="ghost"
                              size="icon-sm"
                              aria-label={t("common.delete")}
                            />
                          }
                        >
                          <Trash2Icon />
                        </TooltipTrigger>
                        <TooltipContent>{t("common.delete")}</TooltipContent>
                      </Tooltip>
                    ) : null,
                  },
                }))}
              />
            </CollapsibleSection>
          </ActionForm>
        </>
      )}
    </>
  )
}
