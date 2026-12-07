import {
  AlertCircleIcon,
  Columns3Icon,
  ArrowRightIcon,
  KeyRoundIcon,
  LinkIcon,
  ListTreeIcon,
  PencilIcon,
  PlusIcon,
  SearchIcon,
  ShieldCheckIcon,
  ShieldIcon,
  TableIcon,
  Trash2Icon,
} from "lucide-react"

import { DataTable } from "@/components/app/data-table"
import { NameCell } from "@/components/app/name-cell"
import { Pager } from "@/components/app/pager"
import { SectionCard } from "@/components/app/section-card"
import {
  CheckboxField,
  SelectField,
  TextAreaField,
  TextField,
} from "@/components/page/fields"
import { StatusBadge } from "@/components/opngw/status-badge"
import { Alert, AlertDescription, AlertTitle } from "@/components/ui/alert"
import { Button } from "@/components/ui/button"
import { ApiError, load } from "@/lib/control"
import { getT } from "@/lib/i18n/server"
import type { Translate } from "@/lib/i18n"
import { paginate } from "@/lib/paging"
import type {
  DatabaseSchema,
  SchemaForeignKey,
  SchemaPolicy,
  SchemaTable,
} from "@/lib/types"

import {
  changeSchema,
  type SchemaChangeSpec,
  type SchemaChangeState,
  type SchemaTarget,
} from "./schema-actions"
import { SchemaChangeDialog } from "./schema-change-dialog"

/** Tables per page of the schema view. */
const TABLES_PER_PAGE = 10

const ACTIONS = [
  "no_action",
  "restrict",
  "cascade",
  "set_null",
  "set_default",
] as const
const COMMANDS = ["all", "select", "insert", "update", "delete"] as const
const METHODS = ["btree", "hash", "gin", "gist", "spgist", "brin"] as const

/** `no_action` → `NO ACTION`, as the SQL says it. */
const keyword = (value: string) => value.replaceAll("_", " ").toUpperCase()

/** Kinds that take indexes, keys and policies (views do not). */
const editable = (table: SchemaTable) =>
  table.kind === "table" || table.kind === "partitioned_table"

/**
 * The schema of a SQLite database or a PostgreSQL instance (opngw ADR-0126 addendum): its tables
 * with columns and indexes, the relations between them, and (PostgreSQL) row level security and
 * policies. Every change runs as a dry run first and shows its SQL before it is applied. The URL
 * holds the schema, a table filter and the page.
 */
export async function SchemaView({
  target,
  deploy,
  href,
  query,
}: {
  target: SchemaTarget
  /** May apply changes (config:deploy); everyone may preview them. */
  deploy: boolean
  /** The schema tab's URL, for the filter form. */
  href: string
  query: { schema?: string; table?: string; page?: string }
}) {
  const t = await getT()
  const postgres = target.engine === "postgres"
  const api =
    target.engine === "sqlite"
      ? `/tenants/${target.tenant}/databases/${encodeURIComponent(target.id)}/editor`
      : `/tenants/${target.tenant}/postgres/${encodeURIComponent(target.id)}/editor`
  const params = new URLSearchParams()
  if (query.schema) params.set("schema", query.schema)
  if (query.table) params.set("table", query.table)
  let schema: DatabaseSchema
  let schemas: string[] = []
  try {
    ;[schema, schemas] = await Promise.all([
      load<DatabaseSchema>(`${api}/schema?${params}`),
      postgres
        ? load<{ schemas: string[] }>(`${api}/schemas`).then((r) => r.schemas)
        : Promise.resolve([]),
    ])
  } catch (error) {
    if (!(error instanceof ApiError)) throw error
    return (
      <Alert variant="destructive">
        <AlertCircleIcon />
        <AlertTitle>
          {error.code === "not_running"
            ? t("editor.notRunning")
            : t("editor.failed")}
        </AlertTitle>
        <AlertDescription>{error.message}</AlertDescription>
      </Alert>
    )
  }
  const bind = (spec: SchemaChangeSpec) => changeSchema.bind(null, target, spec)
  const tables = schema.tables.filter(editable)
  const relations = schema.tables.flatMap((table) =>
    table.foreign_keys.map((key, index) => ({ table, key, index }))
  )
  const page = paginate(schema.tables, query.page, TABLES_PER_PAGE)

  return (
    <div className="flex flex-col gap-6">
      <div className="flex flex-wrap items-end gap-3 rounded-lg border p-4">
        <form action={href} className="flex flex-wrap items-end gap-3">
          {postgres && schemas.length > 0 && (
            <div className="w-48">
              <SelectField
                name="schema"
                label={t("editor.schemas")}
                defaultValue={schema.schema}
                options={schemas.map((s) => ({ value: s, label: s }))}
              />
            </div>
          )}
          <div className="w-64">
            <TextField
              name="table"
              label={t("schema.tableFilter")}
              defaultValue={query.table ?? ""}
              placeholder={t("schema.tableFilterHint")}
            />
          </div>
          <Button type="submit" variant="outline">
            <SearchIcon data-icon="inline-start" />
            {t("schema.show")}
          </Button>
        </form>
        <div className="ml-auto flex flex-wrap gap-2">
          {tables.length > 0 && (
            <SchemaChangeDialog
              trigger={t("schema.createIndex")}
              icon={<PlusIcon data-icon="inline-start" />}
              title={t("schema.createIndex")}
              description={t("schema.createIndexHint")}
              action={bind({ op: "create-index", schema: schema.schema })}
              deploy={deploy}
            >
              <IndexFields t={t} postgres={postgres} tables={tables} />
            </SchemaChangeDialog>
          )}
          {postgres && tables.length > 0 && (
            <SchemaChangeDialog
              trigger={t("schema.addForeignKey")}
              icon={<LinkIcon data-icon="inline-start" />}
              title={t("schema.addForeignKey")}
              description={t("schema.foreignKeyHint")}
              action={bind({ op: "add-foreign-key", schema: schema.schema })}
              deploy={deploy}
            >
              <ForeignKeyFields t={t} tables={tables} />
            </SchemaChangeDialog>
          )}
          {postgres && tables.length > 0 && (
            <SchemaChangeDialog
              trigger={t("schema.createPolicy")}
              icon={<ShieldIcon data-icon="inline-start" />}
              title={t("schema.createPolicy")}
              description={t("schema.policyHint")}
              action={bind({ op: "create-policy", schema: schema.schema })}
              deploy={deploy}
            >
              <PolicyFields t={t} tables={tables} roles={schema.roles} />
            </SchemaChangeDialog>
          )}
        </div>
      </div>

      {schema.truncated && (
        <Alert>
          <AlertCircleIcon />
          <AlertDescription>{t("schema.truncated")}</AlertDescription>
        </Alert>
      )}
      {!postgres && (
        <Alert>
          <AlertCircleIcon />
          <AlertDescription>{t("schema.sqliteLimits")}</AlertDescription>
        </Alert>
      )}

      <SectionCard
        title={t("schema.relations")}
        description={t("schema.relationsHint")}
        icon={<LinkIcon />}
        flush
      >
        <DataTable
          id="schema-relations"
          bare
          columns={[
            { id: "from", header: t("schema.from") },
            { id: "to", header: t("schema.to") },
            { id: "delete", header: t("schema.onDelete") },
            { id: "update", header: t("schema.onUpdate") },
            { id: "actions", header: "" },
          ]}
          empty={t("schema.noRelations")}
          emptyIcon={LinkIcon}
          rows={relations.map(({ table, key, index }) => ({
            id: `${table.name}:${key.name ?? index}`,
            cells: {
              from: (
                <span className="font-mono text-xs">
                  {table.name}({key.columns.join(", ")})
                </span>
              ),
              to: (
                <span className="flex items-center gap-1 font-mono text-xs">
                  <ArrowRightIcon className="size-3 text-muted-foreground" />
                  {key.references.schema !== table.schema &&
                    `${key.references.schema}.`}
                  {key.references.table}
                  {key.references.columns.length > 0 &&
                    `(${key.references.columns.join(", ")})`}
                </span>
              ),
              delete: keyword(key.on_delete),
              update: keyword(key.on_update),
              actions:
                postgres && key.name ? (
                  <div className="flex justify-end gap-1">
                    <SchemaChangeDialog
                      iconOnly
                      trigger={t("schema.editForeignKey")}
                      icon={<PencilIcon />}
                      title={t("schema.editForeignKeyTitle", {
                        name: key.name,
                      })}
                      description={t("schema.editForeignKeyHint")}
                      action={bind({
                        op: "alter-foreign-key",
                        schema: table.schema,
                        table: table.name,
                        name: key.name,
                      })}
                      deploy={deploy}
                    >
                      <ForeignKeyFields t={t} tables={tables} current={key} />
                    </SchemaChangeDialog>
                    <SchemaChangeDialog
                      iconOnly
                      destructive
                      trigger={t("schema.dropForeignKey")}
                      icon={<Trash2Icon />}
                      title={t("schema.dropForeignKey")}
                      description={t("schema.dropForeignKeyHint", {
                        name: key.name,
                        table: table.name,
                      })}
                      action={bind({
                        op: "drop-foreign-key",
                        schema: table.schema,
                        table: table.name,
                        name: key.name,
                      })}
                      deploy={deploy}
                    />
                  </div>
                ) : null,
            },
          }))}
        />
      </SectionCard>

      {page.rows.length === 0 && (
        <Alert>
          <TableIcon />
          <AlertDescription>{t("editor.noTables")}</AlertDescription>
        </Alert>
      )}
      {page.rows.map((table) => (
        <TableCard
          key={`${table.schema}.${table.name}`}
          t={t}
          table={table}
          postgres={postgres}
          deploy={deploy}
          roles={schema.roles}
          bind={bind}
        />
      ))}
      <Pager
        page={page.page}
        total={page.total}
        size={TABLES_PER_PAGE}
        params={{ schema: query.schema, table: query.table }}
      />
    </div>
  )
}

/** One table: columns, indexes, and (PostgreSQL) row level security with its policies. */
function TableCard({
  t,
  table,
  postgres,
  deploy,
  roles,
  bind,
}: {
  t: Translate
  table: SchemaTable
  postgres: boolean
  deploy: boolean
  roles: DatabaseSchema["roles"]
  bind: (
    spec: SchemaChangeSpec
  ) => (
    state: SchemaChangeState,
    formData: FormData
  ) => Promise<SchemaChangeState>
}) {
  const security = table.row_security
  const withKeys = editable(table)
  return (
    <SectionCard
      id={`table-${table.name}`}
      title={
        <span className="flex flex-wrap items-center gap-2">
          <span className="font-mono">{table.name}</span>
          <StatusBadge tone="neutral">
            {t(`editor.kind.${table.kind}`)}
          </StatusBadge>
          {security && (
            <StatusBadge tone={security.enabled ? "success" : "warning"}>
              {security.enabled
                ? security.forced
                  ? t("schema.rlsForced")
                  : t("schema.rlsEnabled")
                : t("schema.rlsDisabled")}
            </StatusBadge>
          )}
        </span>
      }
      description={t("schema.tableSummary", {
        columns: table.columns.length,
        indexes: table.indexes.length,
        keys: table.foreign_keys.length,
      })}
      icon={<TableIcon />}
      action={
        postgres && security && withKeys ? (
          <SchemaChangeDialog
            trigger={t("schema.rowSecurity")}
            icon={<ShieldCheckIcon data-icon="inline-start" />}
            title={t("schema.rowSecurityTitle", { table: table.name })}
            description={t("schema.rowSecurityHint")}
            action={bind({
              op: "row-security",
              schema: table.schema,
              table: table.name,
            })}
            deploy={deploy}
          >
            <CheckboxField
              name="enabled"
              label={t("schema.rlsEnable")}
              description={t("schema.rlsEnableHint")}
              defaultChecked={security.enabled}
            />
            <CheckboxField
              name="forced"
              label={t("schema.rlsForce")}
              description={t("schema.rlsForceHint")}
              defaultChecked={security.forced}
            />
          </SchemaChangeDialog>
        ) : undefined
      }
      flush
    >
      <DataTable
        id={`columns-${table.name}`}
        bare
        columns={[
          { id: "name", header: t("common.name") },
          { id: "type", header: t("editor.type") },
          { id: "nullable", header: t("editor.nullable") },
          { id: "default", header: t("editor.default") },
        ]}
        empty={t("editor.noColumns")}
        rows={table.columns.map((column) => ({
          id: column.name,
          cells: {
            name: (
              <NameCell icon={column.primary_key ? KeyRoundIcon : Columns3Icon}>
                <span className="font-mono text-xs">{column.name}</span>
              </NameCell>
            ),
            type: (
              <span className="font-mono text-xs">{column.type ?? "—"}</span>
            ),
            nullable: column.nullable ? t("editor.yes") : t("editor.no"),
            default: (
              <span className="font-mono text-xs">
                {column.generated ?? column.identity ?? column.default ?? "—"}
              </span>
            ),
          },
        }))}
      />
      <div className="border-t px-4 pt-4 pb-2 text-sm font-medium">
        {t("schema.indexes")}
      </div>
      <DataTable
        id={`indexes-${table.name}`}
        bare
        columns={[
          { id: "name", header: t("common.name") },
          { id: "columns", header: t("schema.columns") },
          { id: "kind", header: t("schema.indexKind") },
          { id: "predicate", header: t("schema.where") },
          { id: "actions", header: "" },
        ]}
        empty={t("schema.noIndexes")}
        emptyIcon={ListTreeIcon}
        rows={table.indexes.map((index) => ({
          id: index.name,
          cells: {
            name: <span className="font-mono text-xs">{index.name}</span>,
            columns: (
              <span className="font-mono text-xs">
                {index.columns
                  .map((c) => c ?? t("schema.expression"))
                  .join(", ")}
              </span>
            ),
            kind:
              [
                index.primary
                  ? t("editor.primaryKey")
                  : index.unique
                    ? t("schema.unique")
                    : null,
                index.method,
              ]
                .filter(Boolean)
                .join(" · ") || "—",
            predicate: (
              <span className="font-mono text-xs">
                {index.predicate ?? "—"}
              </span>
            ),
            // The primary key's index belongs to its constraint.
            actions: index.primary ? null : (
              <div className="flex justify-end gap-1">
                {postgres && (
                  <SchemaChangeDialog
                    iconOnly
                    trigger={t("schema.renameIndex")}
                    icon={<PencilIcon />}
                    title={t("schema.renameIndex")}
                    action={bind({
                      op: "rename-index",
                      schema: table.schema,
                      name: index.name,
                    })}
                    deploy={deploy}
                  >
                    <TextField
                      name="name"
                      label={t("schema.newName")}
                      required
                      defaultValue={index.name}
                    />
                  </SchemaChangeDialog>
                )}
                <SchemaChangeDialog
                  iconOnly
                  destructive
                  trigger={t("schema.dropIndex")}
                  icon={<Trash2Icon />}
                  title={t("schema.dropIndex")}
                  description={t("schema.dropIndexHint", { name: index.name })}
                  action={bind({
                    op: "drop-index",
                    schema: table.schema,
                    name: index.name,
                  })}
                  deploy={deploy}
                />
              </div>
            ),
          },
        }))}
      />
      {postgres && withKeys && (
        <>
          <div className="flex items-center justify-between border-t px-4 pt-4 pb-2">
            <span className="text-sm font-medium">{t("schema.policies")}</span>
            <SchemaChangeDialog
              trigger={t("schema.createPolicy")}
              icon={<PlusIcon data-icon="inline-start" />}
              title={t("schema.createPolicyOn", { table: table.name })}
              description={t("schema.policyHint")}
              action={bind({
                op: "create-policy",
                schema: table.schema,
                table: table.name,
              })}
              deploy={deploy}
            >
              <PolicyFields t={t} roles={roles} />
            </SchemaChangeDialog>
          </div>
          <DataTable
            id={`policies-${table.name}`}
            bare
            columns={[
              { id: "name", header: t("common.name") },
              { id: "command", header: t("schema.command") },
              { id: "roles", header: t("schema.roles") },
              { id: "using", header: "USING" },
              { id: "check", header: "WITH CHECK" },
              { id: "actions", header: "" },
            ]}
            empty={
              security?.enabled
                ? t("schema.noPoliciesEnabled")
                : t("schema.noPolicies")
            }
            emptyIcon={ShieldIcon}
            rows={table.policies.map((policy) => ({
              id: policy.name,
              cells: {
                name: <span className="font-mono text-xs">{policy.name}</span>,
                command: `${keyword(policy.command)}${
                  policy.permissive ? "" : ` · ${t("schema.restrictive")}`
                }`,
                roles: (
                  <span className="font-mono text-xs">
                    {policy.roles.join(", ")}
                  </span>
                ),
                using: (
                  <span className="font-mono text-xs">
                    {policy.using ?? "—"}
                  </span>
                ),
                check: (
                  <span className="font-mono text-xs">
                    {policy.with_check ?? "—"}
                  </span>
                ),
                actions: (
                  <div className="flex justify-end gap-1">
                    <SchemaChangeDialog
                      iconOnly
                      trigger={t("schema.editPolicy")}
                      icon={<PencilIcon />}
                      title={t("schema.editPolicyTitle", {
                        name: policy.name,
                      })}
                      description={t("schema.editPolicyHint")}
                      action={bind({
                        op: "alter-policy",
                        schema: table.schema,
                        table: table.name,
                        name: policy.name,
                      })}
                      deploy={deploy}
                    >
                      <PolicyFields t={t} roles={roles} current={policy} />
                    </SchemaChangeDialog>
                    <SchemaChangeDialog
                      iconOnly
                      destructive
                      trigger={t("schema.dropPolicy")}
                      icon={<Trash2Icon />}
                      title={t("schema.dropPolicy")}
                      description={t("schema.dropPolicyHint", {
                        name: policy.name,
                        table: table.name,
                      })}
                      action={bind({
                        op: "drop-policy",
                        schema: table.schema,
                        table: table.name,
                        name: policy.name,
                      })}
                      deploy={deploy}
                    />
                  </div>
                ),
              },
            }))}
          />
        </>
      )}
    </SectionCard>
  )
}

/** A select of the schema's tables, for forms that start from the toolbar. */
function TableField({ t, tables }: { t: Translate; tables: SchemaTable[] }) {
  return (
    <SelectField
      name="table"
      label={t("schema.table")}
      required
      options={tables.map((table) => ({
        value: table.name,
        label: table.name,
      }))}
    />
  )
}

function IndexFields({
  t,
  postgres,
  tables,
}: {
  t: Translate
  postgres: boolean
  tables: SchemaTable[]
}) {
  return (
    <>
      <TableField t={t} tables={tables} />
      <TextField
        name="columns"
        label={t("schema.columns")}
        description={t("schema.columnsHint")}
        required
        placeholder="created_at, id"
      />
      <TextField
        name="name"
        label={t("schema.indexName")}
        description={t("schema.indexNameHint")}
      />
      {postgres && (
        <SelectField
          name="method"
          label={t("schema.method")}
          defaultValue="btree"
          options={METHODS.map((m) => ({ value: m, label: m }))}
        />
      )}
      <TextField
        name="where"
        label={t("schema.where")}
        description={t("schema.whereHint")}
        placeholder="deleted_at IS NULL"
      />
      <CheckboxField name="unique" label={t("schema.unique")} />
    </>
  )
}

function ForeignKeyFields({
  t,
  tables,
  current,
}: {
  t: Translate
  tables: SchemaTable[]
  /** The key being edited; absent for a new one. */
  current?: SchemaForeignKey
}) {
  const actions = ACTIONS.map((a) => ({ value: a, label: keyword(a) }))
  return (
    <>
      {!current && <TableField t={t} tables={tables} />}
      <TextField
        name="columns"
        label={t("schema.columns")}
        description={t("schema.columnsHint")}
        required
        defaultValue={current?.columns.join(", ")}
        placeholder="customer_id"
      />
      <div className="grid gap-4 sm:grid-cols-2">
        <TextField
          name="references_table"
          label={t("schema.referencesTable")}
          required
          defaultValue={current?.references.table}
          placeholder="customers"
        />
        <TextField
          name="references_schema"
          label={t("schema.referencesSchema")}
          defaultValue={current?.references.schema}
          placeholder="public"
        />
      </div>
      <TextField
        name="references_columns"
        label={t("schema.referencesColumns")}
        description={t("schema.referencesColumnsHint")}
        defaultValue={current?.references.columns.join(", ")}
        placeholder="id"
      />
      <div className="grid gap-4 sm:grid-cols-2">
        <SelectField
          name="on_delete"
          label={t("schema.onDelete")}
          defaultValue={current?.on_delete ?? "no_action"}
          options={actions}
        />
        <SelectField
          name="on_update"
          label={t("schema.onUpdate")}
          defaultValue={current?.on_update ?? "no_action"}
          options={actions}
        />
      </div>
      <TextField
        name="name"
        label={current ? t("schema.newName") : t("schema.constraintName")}
        description={t("schema.constraintNameHint")}
        defaultValue={current?.name ?? undefined}
      />
    </>
  )
}

function PolicyFields({
  t,
  tables,
  roles,
  current,
}: {
  t: Translate
  /** A table select for a policy started from the toolbar. */
  tables?: SchemaTable[]
  roles: DatabaseSchema["roles"]
  /** The policy being edited; command and mode cannot change. */
  current?: SchemaPolicy
}) {
  return (
    <>
      {tables && <TableField t={t} tables={tables} />}
      <TextField
        name="name"
        label={current ? t("schema.newName") : t("common.name")}
        required={!current}
        defaultValue={current?.name}
        placeholder="owner_reads"
      />
      {!current && (
        <div className="grid gap-4 sm:grid-cols-2">
          <SelectField
            name="command"
            label={t("schema.command")}
            defaultValue="all"
            options={COMMANDS.map((c) => ({ value: c, label: keyword(c) }))}
          />
          <SelectField
            name="permissive"
            label={t("schema.policyMode")}
            defaultValue="permissive"
            options={[
              { value: "permissive", label: t("schema.permissive") },
              { value: "restrictive", label: t("schema.restrictive") },
            ]}
          />
        </div>
      )}
      <TextField
        name="roles"
        label={t("schema.roles")}
        description={
          roles
            ? t("schema.rolesHint", { app: roles.app, owner: roles.owner })
            : t("schema.rolesHintPlain")
        }
        defaultValue={current?.roles.join(", ") ?? roles?.app}
      />
      {/* Which expressions the policy has, so an emptied field removes it (PATCH with null). */}
      {current?.using ? (
        <input type="hidden" name="had_using" value="1" />
      ) : null}
      {current?.with_check ? (
        <input type="hidden" name="had_with_check" value="1" />
      ) : null}
      <TextAreaField
        name="using"
        label="USING"
        description={
          current ? t("schema.usingHintEdit") : t("schema.usingHint")
        }
        defaultValue={current?.using ?? undefined}
        placeholder="owner_id = current_setting('app.user_id')::uuid"
        className="font-mono text-xs"
      />
      <TextAreaField
        name="with_check"
        label="WITH CHECK"
        description={
          current ? t("schema.withCheckHintEdit") : t("schema.withCheckHint")
        }
        defaultValue={current?.with_check ?? undefined}
        className="font-mono text-xs"
      />
    </>
  )
}
