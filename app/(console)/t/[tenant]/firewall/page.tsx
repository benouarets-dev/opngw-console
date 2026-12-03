import { PowerIcon, Trash2Icon } from "lucide-react"
import { ActionForm } from "@/components/action-form"
import { DataTable } from "@/components/data-table"
import { PagedTable } from "@/components/paged-table"
import {
  FormSlider,
  FormSwitch,
  FormTagInput,
} from "@/components/form-controls"
import { SelectField, TextAreaField, TextField } from "@/components/field"
import { CollapsibleSection } from "@/components/collapsible-section"
import { CreateDialog } from "@/components/create-dialog"
import { IconTip } from "@/components/icon-tip"
import { PageHeader } from "@/components/page-header"
import { NativeSelect } from "@/components/native-select"
import {
  SettingsCard,
  SettingsRow,
  SettingsSection,
} from "@/components/settings-list"
import { Badge } from "@/components/ui/badge"
import { Button } from "@/components/ui/button"
import { GatewayHistory } from "@/components/gateway-history"
import { TabsContent, TabsList, TabsTrigger } from "@/components/ui/tabs"
import { TabOnly, UrlTabs } from "@/components/url-tabs"
import { load } from "@/lib/control"
import { getT } from "@/lib/i18n/server"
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

export default async function FirewallPage({
  params,
  searchParams,
}: {
  params: Promise<{ tenant: string }>
  searchParams: Promise<{ tab?: string; page?: string; lists?: string }>
}) {
  const [{ tenant }, { tab: requested, page, lists: listsPage }] =
    await Promise.all([params, searchParams])
  // The sidebar links to a tab with ?tab=.
  const tab =
    (["rules", "lists", "managed", "history"] as const).find(
      (t) => t === requested
    ) ?? "rules"
  const { entry } = await getTenant(tenant)
  const t = await getT()
  const [rules, lists, waf] = await Promise.all([
    load<FirewallRule[]>(`/tenants/${tenant}/firewall/rules`),
    load<RuleList[]>(`/tenants/${tenant}/firewall/lists`),
    load<WafSettings>(`/tenants/${tenant}/firewall/waf`),
  ])
  const categories = ["sqli", "xss", "cmdi", "lfi", "ssrf", "protocol"] as const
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
      <UrlTabs key={tab} defaultValue={tab}>
        <PageHeader
          title={t("firewall.title")}
          description={t("firewall.hint")}
        >
          {writable && (
            <>
              <TabOnly value="rules">
                <CreateDialog
                  trigger={t("firewall.newRule")}
                  title={t("firewall.newRule")}
                  action={createRule.bind(null, tenant)}
                  submit={t("common.create")}
                >
                  <TextField
                    name="description"
                    label={t("firewall.description")}
                    maxLength={200}
                    placeholder="Admin area only from the office"
                  />
                  <TextAreaField
                    name="expression"
                    label={t("firewall.expression")}
                    hint={t("firewall.expressionHint")}
                    required
                    className="font-mono text-xs"
                    placeholder='http.path starts_with "/admin" and not ip.src in $office'
                  />
                  <SelectField
                    id="action"
                    label={t("firewall.action")}
                    name="action"
                    defaultValue="block"
                  >
                    <option value="block">{t("firewall.block")}</option>
                    <option value="challenge">{t("firewall.challenge")}</option>
                    <option value="log">{t("firewall.log")}</option>
                    <option value="skip">{t("firewall.skip")}</option>
                    <option value="set_header">
                      {t("firewall.setHeader")}
                    </option>
                    <option value="rate_limit">
                      {t("firewall.rateLimit")}
                    </option>
                  </SelectField>
                  <TextField
                    name="status"
                    type="number"
                    min={400}
                    max={599}
                    defaultValue={403}
                    label={t("firewall.status")}
                  />
                  <TextField
                    name="header_name"
                    label={t("firewall.headerName")}
                    placeholder="x-risk"
                  />
                  <TextField
                    name="header_value"
                    label={t("firewall.headerValue")}
                  />
                  <div className="grid grid-cols-[minmax(0,1fr)_8rem] items-end gap-3">
                    <TextField
                      fieldClassName="min-w-0"
                      name="requests"
                      type="number"
                      min={1}
                      label={t("firewall.requests")}
                      placeholder="10"
                    />
                    <SelectField
                      className="min-w-0"
                      id="window_seconds"
                      name="window_seconds"
                      label={t("rate.per")}
                      defaultValue="60"
                    >
                      <option value="1">{t("rate.second")}</option>
                      <option value="60">{t("rate.minute")}</option>
                      <option value="3600">{t("rate.hour")}</option>
                      <option value="86400">{t("rate.day")}</option>
                    </SelectField>
                  </div>
                  <TextField
                    name="keys"
                    label={t("firewall.keys")}
                    hint={t("firewall.keysHint")}
                    placeholder='ip.src, http.arg["user"]'
                  />
                </CreateDialog>
              </TabOnly>
              <TabOnly value="lists">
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
                    hint={t("firewall.listNameHint")}
                    required
                    pattern="[a-z0-9_]{1,64}"
                    placeholder="office"
                  />
                  <TextAreaField
                    name="items"
                    label={t("firewall.items")}
                    hint={t("firewall.itemsHint")}
                    required
                    className="font-mono text-xs"
                    placeholder={"198.51.100.0/24\n2001:db8::/32"}
                  />
                </CreateDialog>
              </TabOnly>
            </>
          )}
        </PageHeader>
        <TabsList className="mt-4">
          <TabsTrigger value="rules">{t("firewall.tabRules")}</TabsTrigger>
          <TabsTrigger value="lists">{t("firewall.tabLists")}</TabsTrigger>
          <TabsTrigger value="managed">{t("waf.tab")}</TabsTrigger>
          <TabsTrigger value="history">{t("firewall.tabHistory")}</TabsTrigger>
        </TabsList>
        <TabsContent value="rules" className="pt-4">
          <SettingsSection
            title={t("firewall.tabRules")}
            description={t("firewall.rulesHint")}
          >
            <PagedTable
              paged={{ page, params: { tab: "rules" } }}
              columns={[
                "#",
                t("firewall.description"),
                t("firewall.expression"),
                t("firewall.action"),
                "",
              ]}
              empty={t("firewall.emptyRules")}
              rows={rules.map((r, index) => [
                <span key="p" className="text-muted-foreground">
                  {index + 1}
                </span>,
                <span key="d" className="flex items-center gap-2 font-medium">
                  {r.description || "–"}
                  {!r.enabled && (
                    <Badge variant="outline">{t("firewall.disabled")}</Badge>
                  )}
                </span>,
                <code key="e" className="text-xs break-all">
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
                  <span key="x" className="flex gap-1">
                    <ActionForm
                      action={setRuleEnabled.bind(null, tenant, r, !r.enabled)}
                      submit={
                        r.enabled ? t("firewall.disable") : t("firewall.enable")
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
              ])}
            />
          </SettingsSection>
        </TabsContent>
        <TabsContent value="lists" className="pt-4">
          <SettingsSection
            title={t("firewall.tabLists")}
            description={t("firewall.listsHint")}
          >
            <PagedTable
              paged={{
                page: listsPage,
                name: "lists",
                params: { tab: "lists" },
              }}
              columns={[
                t("firewall.listName"),
                t("firewall.itemCount"),
                t("firewall.items"),
                "",
              ]}
              empty={t("firewall.emptyLists")}
              rows={lists.map((l) => [
                <code key="n" className="font-medium">
                  ${l.name}
                </code>,
                l.items.length,
                <code key="i" className="text-xs break-all">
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
              ])}
            />
          </SettingsSection>
        </TabsContent>
        <TabsContent value="managed" className="flex flex-col gap-8 pt-4">
          <p className="text-sm text-muted-foreground">{t("waf.hint")}</p>
          {/* One form and one save button for the whole tab. */}
          <ActionForm
            // New settings remount the form: React resets forms after an action to their
            // previous default values otherwise.
            key={waf.updated_at}
            action={saveManaged.bind(null, tenant)}
            submit={t("common.save")}
            className="flex flex-col items-start gap-8"
          >
            <div className="w-full">
              <CollapsibleSection
                title={t("waf.rulesTitle")}
                description={t("waf.rulesHint")}
              >
                <SettingsCard>
                  <SettingsRow
                    label={t("waf.mode")}
                    description={t("waf.modeHint")}
                  >
                    <NativeSelect
                      id="waf-mode"
                      aria-label={t("waf.mode")}
                      name="mode"
                      defaultValue={waf.mode}
                      disabled={!writable}
                      className="sm:w-56"
                    >
                      <option value="monitor">{t("waf.monitor")}</option>
                      <option value="block">{t("waf.block")}</option>
                      <option value="off">{t("waf.off")}</option>
                    </NativeSelect>
                  </SettingsRow>
                  {categories.map((c) => (
                    <SettingsRow
                      key={c}
                      label={t(`waf.category.${c}`)}
                      description={t(`waf.categoryHint.${c}`)}
                    >
                      <FormSwitch
                        id={`waf-${c}`}
                        name="category"
                        value={c}
                        label={t(`waf.category.${c}`)}
                        defaultChecked={!waf.disabled.includes(c)}
                        disabled={!writable}
                      />
                    </SettingsRow>
                  ))}
                </SettingsCard>
              </CollapsibleSection>
            </div>
            <div className="w-full">
              <CollapsibleSection
                title={t("spam.title")}
                description={t("spam.hint")}
              >
                <SettingsCard>
                  <SettingsRow
                    label={t("spam.enabled")}
                    description={t("spam.enabledHint")}
                  >
                    <FormSwitch
                      id="spam-enabled"
                      name="spam_enabled"
                      label={t("spam.enabled")}
                      defaultChecked={waf.spam?.enabled ?? false}
                      disabled={!writable}
                    />
                  </SettingsRow>
                  <SettingsRow
                    label={t("spam.honeypots")}
                    description={t("spam.honeypotsHint")}
                  >
                    <div className="sm:w-72">
                      <FormTagInput
                        name="honeypots"
                        label={t("spam.honeypots")}
                        visibleLabel={false}
                        placeholder="website"
                        defaultValue={waf.spam?.honeypots ?? []}
                      />
                    </div>
                  </SettingsRow>
                  <SettingsRow
                    label={t("spam.duplicates")}
                    description={t("spam.duplicatesHint")}
                  >
                    <FormSlider
                      name="duplicates"
                      label={t("spam.duplicates")}
                      min={0}
                      max={100}
                      defaultValue={Math.min(waf.spam?.duplicates ?? 3, 100)}
                      disabled={!writable}
                    />
                  </SettingsRow>
                  <SettingsRow
                    label={t("spam.bursts")}
                    description={t("spam.burstsHint")}
                  >
                    <FormSlider
                      name="bursts"
                      label={t("spam.bursts")}
                      min={0}
                      max={500}
                      step={5}
                      defaultValue={Math.min(waf.spam?.bursts ?? 10, 500)}
                      disabled={!writable}
                    />
                  </SettingsRow>
                </SettingsCard>
              </CollapsibleSection>
            </div>
            <div className="w-full">
              <CollapsibleSection
                title={t("waf.exceptions")}
                description={t("waf.exceptionsHint")}
                action={
                  writable && (
                    <CreateDialog
                      secondary
                      trigger={t("waf.newException")}
                      title={t("waf.newException")}
                      description={t("waf.exceptionsHint")}
                      action={addWafException.bind(null, tenant)}
                      submit={t("common.create")}
                    >
                      <TextField
                        name="rule"
                        label={t("waf.rule")}
                        hint={t("waf.ruleHint")}
                        required
                        placeholder="sqli"
                      />
                      <TextField
                        name="path_prefix"
                        label={t("waf.pathPrefix")}
                        placeholder="/search"
                      />
                      <TextField
                        name="location"
                        label={t("waf.location")}
                        hint={t("waf.locationHint")}
                        placeholder="arg:q"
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
                    "",
                  ]}
                  empty={t("waf.noExceptions")}
                  rows={waf.exceptions.map((e, index) => [
                    <code key="r">{e.rule}</code>,
                    e.path_prefix ? <code key="p">{e.path_prefix}</code> : "–",
                    e.location ? <code key="l">{e.location}</code> : "–",
                    writable ? (
                      <IconTip key="d" label={t("common.delete")}>
                        <Button
                          type="submit"
                          formAction={removeWafException.bind(
                            null,
                            tenant,
                            index
                          )}
                          variant="ghost"
                          size="icon-sm"
                        >
                          <Trash2Icon />
                        </Button>
                      </IconTip>
                    ) : null,
                  ])}
                />
              </CollapsibleSection>
            </div>
          </ActionForm>
        </TabsContent>
        <TabsContent value="history" className="pt-4">
          <GatewayHistory
            tenant={tenant}
            page={tab === "history" ? page : undefined}
          />
        </TabsContent>
      </UrlTabs>
    </>
  )
}
