import { PowerIcon, ShieldAlertIcon, Trash2Icon } from "lucide-react"

import { ActionForm } from "@/components/page/action-form"
import { CollapsibleSection } from "@/components/page/collapsible-section"
import { CreateDialog } from "@/components/page/create-dialog"
import { DataTable, SearchField } from "@/components/page/data-table"
import { SelectField, TextAreaField, TextField } from "@/components/page/fields"
import { FilterMenu } from "@/components/page/filter-menu"
import {
  FormSlider,
  FormSwitch,
  FormTagInput,
} from "@/components/page/form-controls"
import { LinkTabs } from "@/components/page/link-tabs"
import { PageHeader } from "@/components/page/page-header"
import { PagedTable } from "@/components/page/paged-table"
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
  createRule,
  createRuleList,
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
          <CreateDialog
            trigger={t("firewall.newRule")}
            title={t("firewall.newRule")}
            action={createRule.bind(null, tenant)}
            submit={t("common.create")}
            sections={[
              {
                value: "rule",
                label: t("firewall.expression"),
                content: (
                  <>
                    <TextField
                      name="description"
                      label={t("firewall.description")}
                      maxLength={200}
                      placeholder="Admin area only from the office"
                    />
                    <TextAreaField
                      name="expression"
                      label={t("firewall.expression")}
                      description={t("firewall.expressionHint")}
                      required
                      rows={4}
                      spellCheck={false}
                      className="font-mono text-xs"
                      placeholder='http.path starts_with "/admin" and not ip.src in $office'
                    />
                  </>
                ),
              },
              {
                value: "action",
                label: t("firewall.action"),
                content: (
                  <>
                    <SelectField
                      name="action"
                      label={t("firewall.action")}
                      defaultValue="block"
                      options={[
                        { value: "block", label: t("firewall.block") },
                        { value: "challenge", label: t("firewall.challenge") },
                        { value: "log", label: t("firewall.log") },
                        { value: "skip", label: t("firewall.skip") },
                        { value: "set_header", label: t("firewall.setHeader") },
                        { value: "rate_limit", label: t("firewall.rateLimit") },
                      ]}
                    />
                    <TextField
                      name="status"
                      type="number"
                      min={400}
                      max={599}
                      defaultValue={403}
                      label={t("firewall.status")}
                    />
                  </>
                ),
              },
              {
                value: "header",
                label: t("firewall.setHeader"),
                content: (
                  <div className="grid gap-4 sm:grid-cols-2">
                    <TextField
                      name="header_name"
                      label={t("firewall.headerName")}
                      placeholder="x-risk"
                      className="font-mono"
                    />
                    <TextField
                      name="header_value"
                      label={t("firewall.headerValue")}
                    />
                  </div>
                ),
              },
              {
                value: "rate",
                label: t("firewall.rateLimit"),
                content: (
                  <>
                    <div className="grid grid-cols-[minmax(0,1fr)_10rem] gap-4">
                      <TextField
                        name="requests"
                        type="number"
                        min={1}
                        label={t("firewall.requests")}
                        placeholder="10"
                      />
                      <SelectField
                        name="window_seconds"
                        label={t("rate.per")}
                        defaultValue="60"
                        options={[
                          { value: "1", label: t("rate.second") },
                          { value: "60", label: t("rate.minute") },
                          { value: "3600", label: t("rate.hour") },
                          { value: "86400", label: t("rate.day") },
                        ]}
                      />
                    </div>
                    <TextField
                      name="keys"
                      label={t("firewall.keys")}
                      description={t("firewall.keysHint")}
                      placeholder='ip.src, http.arg["user"]'
                      className="font-mono"
                    />
                  </>
                ),
              },
            ]}
          />
        )}
        {writable && tab === "lists" && (
          <CreateDialog
            trigger={t("firewall.newList")}
            title={t("firewall.newList")}
            action={createRuleList.bind(null, tenant)}
            submit={t("common.create")}
          >
            <TextField
              id="list-name"
              name="name"
              label={t("firewall.listName")}
              description={t("firewall.listNameHint")}
              required
              pattern="[a-z0-9_]{1,64}"
              placeholder="office"
              className="font-mono"
            />
            <TextAreaField
              name="items"
              label={t("firewall.items")}
              description={t("firewall.itemsHint")}
              required
              rows={6}
              className="font-mono text-xs"
              placeholder={"198.51.100.0/24\n2001:db8::/32"}
            />
          </CreateDialog>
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
            page={page}
            params={{ tab: "rules", q, action }}
            toolbar={
              <>
                <SearchField
                  placeholder={t("search.table")}
                  value={q}
                  keep={{ tab: "rules", action }}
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
              { label: "#", className: "w-10" },
              t("firewall.description"),
              t("firewall.expression"),
              t("firewall.action"),
              { label: "", align: "right", className: "w-0" },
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
                key: r.id,
                cells: [
                  <span key="p" className="text-muted-foreground tabular-nums">
                    {index + 1}
                  </span>,
                  <span key="d" className="flex items-center gap-2 font-medium">
                    {r.description || "–"}
                    {!r.enabled && (
                      <StatusBadge tone="neutral">
                        {t("firewall.disabled")}
                      </StatusBadge>
                    )}
                  </span>,
                  <code
                    key="e"
                    className="block max-w-xl font-mono text-xs break-all whitespace-normal"
                  >
                    {r.expression}
                  </code>,
                  <Badge
                    key="a"
                    variant={
                      r.action.type === "block" ? "destructive" : "secondary"
                    }
                  >
                    {describe(r.action)}
                  </Badge>,
                  writable ? (
                    <span key="x" className="flex justify-end gap-1">
                      <ActionForm
                        action={setRuleEnabled.bind(
                          null,
                          tenant,
                          r,
                          !r.enabled
                        )}
                        submit={
                          r.enabled
                            ? t("firewall.disable")
                            : t("firewall.enable")
                        }
                        icon={<PowerIcon />}
                      />
                      <ActionForm
                        action={deleteRule.bind(null, tenant, r.id)}
                        submit={t("common.delete")}
                        icon={<Trash2Icon />}
                      />
                    </span>
                  ) : null,
                ],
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
            page={listsPage}
            name="lists"
            params={{ tab: "lists" }}
            columns={[
              t("firewall.listName"),
              { label: t("firewall.itemCount"), align: "right" },
              t("firewall.items"),
              { label: "", align: "right", className: "w-0" },
            ]}
            empty={t("firewall.emptyLists")}
            rows={lists.map((l) => ({
              key: l.id,
              cells: [
                <code key="n" className="font-mono font-medium">
                  ${l.name}
                </code>,
                l.items.length,
                <code
                  key="i"
                  className="block font-mono text-xs break-all whitespace-normal text-muted-foreground"
                >
                  {l.items.slice(0, 5).join(" ")}
                  {l.items.length > 5 ? " …" : ""}
                </code>,
                writable ? (
                  <ActionForm
                    key="d"
                    action={deleteRuleList.bind(null, tenant, l.id)}
                    submit={t("common.delete")}
                    icon={<Trash2Icon />}
                  />
                ) : null,
              ],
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
                columns={[
                  t("waf.rule"),
                  t("waf.pathPrefix"),
                  t("waf.location"),
                  { label: "", align: "right", className: "w-0" },
                ]}
                empty={t("waf.noExceptions")}
                rows={waf.exceptions.map((e, index) => ({
                  key: `${index}-${e.rule}`,
                  cells: [
                    <code key="r" className="font-mono text-xs">
                      {e.rule}
                    </code>,
                    e.path_prefix ? (
                      <code key="p" className="font-mono text-xs">
                        {e.path_prefix}
                      </code>
                    ) : (
                      "–"
                    ),
                    e.location ? (
                      <code key="l" className="font-mono text-xs">
                        {e.location}
                      </code>
                    ) : (
                      "–"
                    ),
                    writable ? (
                      <Tooltip key="d">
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
                  ],
                }))}
              />
            </CollapsibleSection>
          </ActionForm>
        </>
      )}
    </>
  )
}
