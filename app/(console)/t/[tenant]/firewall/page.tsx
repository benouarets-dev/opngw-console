import { ListIcon, ShieldAlertIcon, Trash2Icon } from "lucide-react"

import { ActionForm } from "@/components/page/action-form"
import { CollapsibleSection } from "@/components/page/collapsible-section"
import { CreateDialog } from "@/components/page/create-dialog"
import { NewButton } from "@/components/page/new-button"
import { DataTable } from "@/components/page/data-table"
import { TextField } from "@/components/page/fields"
import {
  FormSlider,
  FormSwitch,
  FormTagInput,
} from "@/components/page/form-controls"
import { LinkTabs } from "@/components/page/link-tabs"
import { ListToolbar } from "@/components/page/list-toolbar"
import { NameCell } from "@/components/page/name-cell"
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
import { listUrl, oneOf } from "@/lib/list"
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
    q?: string
    action?: string
    sort?: string
  }>
}) {
  const [{ tenant }, query] = await Promise.all([params, searchParams])
  const { page, q } = query
  const tab =
    oneOf(["rules", "lists", "managed"] as const, query.tab) ?? "rules"
  const action = tab === "rules" ? oneOf(ACTIONS, query.action) : undefined
  const sort =
    tab === "rules"
      ? oneOf(["name"] as const, query.sort)
      : oneOf(["count"] as const, query.sort)
  const state = { tab, q, action, sort }
  const url = listUrl(state)
  const { entry } = await getTenant(tenant)
  const t = await getT()
  const [rules, lists, waf] = await Promise.all([
    load<FirewallRule[]>(`/tenants/${tenant}/firewall/rules`),
    load<RuleList[]>(`/tenants/${tenant}/firewall/lists`),
    load<WafSettings>(`/tenants/${tenant}/firewall/waf`),
  ])
  const writable = canWrite(entry)
  const newRule = writable && (
    <NewButton href={`/t/${tenant}/firewall/new`}>
      {t("firewall.newRule")}
    </NewButton>
  )
  const newList = writable && (
    <NewButton href={`/t/${tenant}/firewall/lists/new`}>
      {t("firewall.newList")}
    </NewButton>
  )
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
        {tab === "rules" && newRule}
        {tab === "lists" && newList}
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
            params={state}
            toolbar={
              <ListToolbar
                state={state}
                filters={[
                  {
                    param: "action",
                    label: t("firewall.action"),
                    options: ACTIONS.map((a) => ({
                      value: a,
                      label: t(ACTION_LABEL[a]),
                    })),
                  },
                ]}
                sorts={[
                  { label: t("firewall.order") },
                  { value: "name", label: t("common.name") },
                ]}
              />
            }
            columns={[
              {
                id: "position",
                header: "#",
                className: "w-10",
                sortHref: url({ sort: undefined }),
                sorted: !sort ? "asc" : undefined,
              },
              {
                id: "description",
                header: t("firewall.description"),
                sortHref: url({ sort: "name" }),
                sorted: sort === "name" ? "asc" : undefined,
              },
              { id: "expression", header: t("firewall.expression") },
              { id: "action", header: t("firewall.action") },
              { id: "actions", header: "", align: "right", className: "w-0" },
            ]}
            empty={q || action ? t("search.empty") : t("firewall.emptyRules")}
            emptyIcon={ShieldAlertIcon}
            emptyAction={!q && !action && newRule}
            rows={rules
              .map((r, index) => ({ r, index }))
              .filter(
                ({ r }) =>
                  (!action || r.action.type === action) &&
                  matches(q, r.description, r.expression)
              )
              .sort((a, b) =>
                sort === "name"
                  ? a.r.description.localeCompare(b.r.description)
                  : a.index - b.index
              )
              .map(({ r, index }) => ({
                id: r.id,
                cells: {
                  position: (
                    <span className="text-muted-foreground tabular-nums">
                      {index + 1}
                    </span>
                  ),
                  description: (
                    <NameCell
                      icon={ShieldAlertIcon}
                      extra={
                        !r.enabled && (
                          <StatusBadge tone="neutral">
                            {t("firewall.disabled")}
                          </StatusBadge>
                        )
                      }
                    >
                      {r.description || "–"}
                    </NameCell>
                  ),
                  expression: (
                    <code className="block max-w-xl font-mono text-xs break-all whitespace-normal text-muted-foreground">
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
                          confirm: t("firewall.deleteRuleConfirm"),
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
            page={page}
            params={state}
            toolbar={
              <ListToolbar
                state={state}
                sorts={[
                  { label: t("common.name") },
                  { value: "count", label: t("firewall.itemCount") },
                ]}
              />
            }
            columns={[
              {
                id: "name",
                header: t("firewall.listName"),
                sortHref: url({ sort: undefined }),
                sorted: !sort ? "asc" : undefined,
              },
              {
                id: "count",
                header: t("firewall.itemCount"),
                align: "right",
                sortHref: url({ sort: "count" }),
                sorted: sort === "count" ? "desc" : undefined,
              },
              { id: "items", header: t("firewall.items") },
              { id: "actions", header: "", align: "right", className: "w-0" },
            ]}
            empty={q ? t("search.empty") : t("firewall.emptyLists")}
            emptyIcon={ListIcon}
            emptyAction={!q && newList}
            rows={lists
              .filter((l) => matches(q, l.name, ...l.items))
              .sort((a, b) =>
                sort === "count"
                  ? b.items.length - a.items.length
                  : a.name.localeCompare(b.name)
              )
              .map((l) => ({
                id: l.id,
                cells: {
                  name: <NameCell icon={ListIcon}>{`$${l.name}`}</NameCell>,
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
                      confirm={t("firewall.deleteListConfirm")}
                      icon={<Trash2Icon />}
                      variant="destructive"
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
