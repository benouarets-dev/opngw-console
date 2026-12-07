// Types of the opngw management API (see /api/openapi.json?api-version=1 of opngw-control).

export type OrgRole = "owner" | "admin" | "compliance" | "member"
export type TenantRole = "admin" | "editor" | "operator" | "viewer" | "auditor"

export interface User {
  id: string
  email: string
  display_name: string
  super_admin: boolean
  platform_admin: boolean
  sso_idp_id: string | null
  created_at: string
}

export interface Organization {
  id: string
  name: string
  slug: string
  created_at: string
}

/** A scheduled or running deletion of a tenant or its organization (opngw ADR-0164 addendum). */
export interface DeletionView {
  id: string
  kind: "tenant" | "organization"
  organization_id: string
  organization_name: string | null
  tenant_id: string | null
  tenant_name: string | null
  /** When it runs (RFC 3339). */
  run_at: string
  /** Seconds until then as the server saw it (0 when due or running). */
  seconds_left: number
  /** The tenant (or the organization's tenants) is suspended until then. */
  suspend: boolean
  state: "scheduled" | "running"
  created_by: string | null
  created_at: string
}

/** One kind of resource that keeps an organization from being deleted, with how many there are. */
export interface DeletionBlocker {
  /** applications, postgres, databases, buckets, managed_dns_records, … (unknown kinds possible). */
  kind: string
  count: number
}

/** `GET /organizations/{org}/deletion`: what deleting the organization would remove. */
export interface OrganizationDeletion {
  slug: string
  name: string
  /** Only kinds with resources; empty for an empty organization. */
  blockers: DeletionBlocker[]
}

export interface Tenant {
  id: string
  organization_id: string
  name: string
  slug: string
  /** Data region (ADR-0042); null = not pinned. */
  region: string | null
  created_at: string
}

export interface MeTenant {
  tenant: Tenant
  role: TenantRole | null
}

export interface Me {
  user: User
  organizations: {
    organization: Organization
    role: OrgRole | null
    tenants: MeTenant[]
  }[]
}

export interface HealthCheck {
  path?: string
  expected_status?: number
  interval_ms?: number
  timeout_ms?: number
  unhealthy_threshold?: number
  healthy_threshold?: number
  probation_ms?: number
}

export interface Pool {
  id: string
  tenant_id: string
  name: string
  targets: string[]
  health_check: HealthCheck | null
  tls: boolean
  circuit_breaker?: CircuitBreaker | null
  slow_start_ms?: number | null
  protocol?: "http1" | "http2"
  updated_at: string
}

export interface CircuitBreaker {
  consecutive_failures: number
  open_ms: number
}

export interface HeaderRewrite {
  set?: Record<string, string>
  remove?: string[]
}

export interface RouteRewrite {
  prefix?: string | null
  request_headers?: HeaderRewrite
  response_headers?: HeaderRewrite
}

export interface RouteCors {
  origins: string[]
  methods?: string[]
  headers?: string[]
  expose_headers?: string[]
  credentials?: boolean
  max_age_seconds?: number
}

export interface Retries {
  attempts: number
  per_try_timeout_ms?: number | null
  on: number[]
}

export interface ApiSchema {
  mode: "off" | "monitor" | "block"
  document: { info?: { title?: string; version?: string }; paths?: object }
}

export interface Api {
  id: string
  tenant_id: string
  name: string
  schema?: ApiSchema
  versions: ApiVersion[]
  created_at: string
}

export type VersionStatus =
  "draft" | "beta" | "stable" | "deprecated" | "retired"

export interface ApiVersion {
  name: string
  status: VersionStatus
  deprecated_at: string | null
  sunset_at: string | null
  link: string | null
  schema?: ApiSchema
}

/** Requests per version and caller (`GET …/apis/{id}/usage`). */
export interface ApiUsage {
  days: number
  since: string
  versions: {
    version: string
    requests: number
    last_at: string | null
    daily: { day: string; requests: number }[]
    callers: {
      kind: "api_key" | "oauth_client" | "anonymous"
      id: string | null
      name: string | null
      requests: number
      last_at: string
    }[]
  }[]
}

export interface RouteAccess {
  public?: boolean
  api_key?: { scopes: string[] }
  oauth?: {
    directory: string
    scopes: string[]
    permissions?: string[]
    organization?: boolean
  }
}

export interface Route {
  id: string
  tenant_id: string
  api_id: string
  host: string | null
  prefix: string
  pool_id: string
  strip_prefix: boolean
  access: RouteAccess
  rate_limits: RateLimit[]
  quotas?: {
    key: RateLimit["key"]
    requests: number
    period: "day" | "month"
  }[]
  max_body_bytes?: number | null
  version?: string | null
  timeout_ms?: number | null
  retries?: Retries | null
  rewrite?: RouteRewrite | null
  cors?: RouteCors | null
  websockets?: boolean
  updated_at: string
}

export type RateKey = "ip" | "credential" | "route"

export interface RateLimit {
  key: RateKey
  requests: number
  window_seconds: number
}

export interface ApiKey {
  id: string
  tenant_id: string
  name: string
  scopes: string[]
  created_at: string
  created_by: string
  expires_at: string | null
}

export interface Directory {
  id: string
  tenant_id: string
  name: string
  issuer: string
  jwks_uri: string
  audiences: string[]
  algorithms: string[]
  introspection: {
    endpoint: string
    client_id: string
    secret_id: string
  } | null
  updated_at: string
}

export interface Deployment {
  revision: number
  config_version: number
  created_at: string
  created_by: string
  routes: number
}

export interface Node {
  id: string
  name: string
  role: "gateway" | "edge" | "runner" | "storage" | "database"
  created_at: string
  last_seen_at: string | null
  software_version: string | null
  reported_version: number | null
  report_ok: boolean | null
  report_error: string | null
}

export interface Rollout {
  published_version: number
  revision: number | null
  required_version: number | null
  nodes: Node[]
}

export interface AuditRecord {
  seq: number
  id: string
  at: string
  actor_user_id: string | null
  action: string
  subject: string
  before: unknown
  after: unknown
  hash: string
}

export interface Member<R> {
  user: User
  role: R
}

export interface Ceremony {
  ceremony_id: string
  options: unknown
}

/** Result of a Server Action used with `useActionState`. */
/** Scope of a management API token (ADR-0034). */
export type TokenScope =
  | "config:read"
  | "config:write"
  | "config:deploy"
  | "audit:read"
  | "people:read"
  | "people:manage"
  | "registry:pull"
  | "registry:push"

/** A management API token of the signed-in user (the secret is only shown once). */
export interface ManagementToken {
  id: string
  name: string
  tenant_id: string
  scopes: TokenScope[]
  created_at: string
  expires_at: string
  last_used_at: string | null
  expired: boolean
}

export interface FormState {
  ok?: boolean
  error?: string
  /** One-time secret to show after success (node token, invitation link). */
  secret?: string
  /** One-time file to save after success (exported key). */
  download?: { name: string; type: string; base64: string }
}

export interface CertificateInfo {
  serial: string
  profile: "server" | "client" | "node"
  common_name: string
  names: string[]
  not_after: string
  created_at: string
  revoked_at: string | null
}

export interface PublicCertificate {
  id: string
  hosts: string[]
  status: "pending" | "valid" | "failed"
  not_after: string | null
  last_error: string | null
  created_at: string
  challenge: "http-01" | "tls-alpn-01" | "dns-01"
  dns_provider_id: string | null
}

export interface DnsProvider {
  id: string
  name: string
  kind: "cloudflare" | "technitium" | "hetzner" | "webhook"
  url: string | null
  propagation_seconds: number
  created_at: string
}

export interface PkiInfo {
  configured: boolean
  acme: boolean
  authorities: {
    id: string
    parent_id: string | null
    subject: string
    not_after: string
    key_online: boolean
    offline_crl_next_update: string | null
    pem: string
  }[]
}

export interface AcmeServerInfo {
  directory: string | null
  eab_keys: { id: string; name: string; created_at: string }[]
}

export interface Changes {
  added: number
  changed: number
  removed: number
}

export interface PendingChanges {
  deployed_revision: number | null
  apis: Changes
  pools: Changes
  routes: Changes
  rules: Changes
  lists: Changes
  waf: Changes
  discardable: boolean
}

export type RuleAction =
  | { type: "block"; status: number }
  | { type: "log" }
  | { type: "skip" }
  | { type: "challenge" }
  | { type: "set_header"; name: string; value: string }
  | {
      type: "rate_limit"
      requests: number
      window_seconds: number
      keys?: string[]
    }

export interface FirewallRule {
  id: string
  tenant_id: string
  position: number
  description: string
  expression: string
  action: RuleAction
  enabled: boolean
  updated_at: string
}

export interface SecurityEvent {
  id: number
  tenant_id: string
  at: string
  request_id: string
  route: string
  rule: string
  action: string
  location: string
  method: string
}

/** A domain of an organization (ADR-0043). */
export interface OrgDomain {
  organization_id: string
  domain: string
  record_name: string
  record_value: string
  tenant_id: string | null
  tenant_role: TenantRole | null
  created_at: string
  verified_at: string | null
}

/** Real-time metrics of a tenant (ADR-0041). */
export interface LiveSnapshot {
  at: number
  window: number
  rps: number
  error_rate: number
  client_error_rate: number
  p50_ms: number | null
  p95_ms: number | null
  series: { at: number; requests: number; errors: number }[]
  routes: LiveGroup[]
  nodes: LiveGroup[]
}

export interface LiveGroup {
  key: string
  rps: number
  error_rate: number
  p95_ms: number | null
}

/** A log export destination of a tenant (ADR-0040). */
export interface LogExport {
  id: string
  tenant_id: string
  name: string
  kind: "webhook" | "syslog" | "otlp"
  endpoint: string
  streams: ("traffic" | "security_events" | "audit")[]
  enabled: boolean
  created_at: string
  last_success_at: string | null
  last_error: string | null
}

/** Limits of a tenant's browser sessions (ADR-0130 §4). */
export interface BrowserLimits {
  max_concurrent_sessions: number
  new_sessions_per_minute: number
  max_keep_alive_ms: number
  quick_actions_per_minute: number
}

/** A page target of a browser session (ADR-0130 L2). */
export interface BrowserTargetView {
  targetId: string
  type: string
  url: string
  title: string
}

/** An open browser session of an environment. */
export interface BrowserSessionView {
  sessionId: string
  startTime: number
  connectionId?: string
  connectionStartTime?: number
  viewers: number
  targets: BrowserTargetView[]
}

/** A browser session that ended (Cloudflare's close reasons). */
export interface BrowserHistoryView {
  sessionId: string
  startTime: number
  endTime: number
  closeReason: number
  closeReasonText: string
}

/** `GET …/environments/{e}/browser/sessions`. */
export interface BrowserSessionsView {
  sessions: BrowserSessionView[]
  history: BrowserHistoryView[]
  limits: BrowserLimits
}

/** `POST …/browser/sessions/{id}/live_url`. */
export interface BrowserLiveUrl {
  liveViewUrl: string
  devtoolsFrontendUrl: string
  webSocketPath: string
  expiresAt: number
}

/** Retention periods of a tenant in days (ADR-0038). */
export interface Retention {
  traffic_days: number
  security_event_days: number
  usage_days: number
}

/** One routed request in the traffic log (no path, query, headers or bodies). */
export interface TrafficEntry {
  id: number
  at: string
  request_id: string
  route: string
  version: string
  method: string
  status: number
  duration_us: number
  auth: "" | "api_key" | "oauth"
  credential: string
  client: string
  upstream: string
}

export interface WafException {
  rule: string
  path_prefix?: string | null
  location?: string | null
}

export interface SpamSettings {
  enabled: boolean
  honeypots: string[]
  duplicates: number
  bursts: number
}

export interface WafSettings {
  tenant_id: string
  mode: "off" | "monitor" | "block"
  disabled: string[]
  exceptions: WafException[]
  spam?: SpamSettings
  updated_at: string
}

export interface RuleList {
  id: string
  tenant_id: string
  name: string
  items: string[]
  updated_at: string
}

export interface IdentityProvider {
  id: string
  tenant_id: string | null
  name: string
  config:
    | {
        protocol: "oidc"
        issuer: string
        client_id: string
        scopes: string[]
        groups_claim: string
      }
    | {
        protocol: "saml"
        entity_id: string
        sso_url: string
        certificates: string[]
        email_attribute: string
        name_attribute: string
        groups_attribute: string
      }
  has_secret: boolean
  enforce_new: boolean
  created_at: string
  updated_at: string
}

/** A group of the identity provider and the tenant role its members get (ADR-0045). */
export interface GroupRole {
  group: string
  role: TenantRole
}

/** Look of the sign-in pages of a user directory (ADR-0048). */
export interface Branding {
  title?: string
  primary?: string
  primary_dark?: string
  background?: string
  background_dark?: string
  radius?: number
  layout?: "center" | "left" | "right"
  theme?: "system" | "light" | "dark"
  texts?: Record<string, { heading?: string; text?: string }>
  links?: {
    imprint?: string
    privacy?: string
    terms?: string
    support?: string
  }
}

/** A user directory: people of the tenant's applications and their sign-in pages. */
export interface Realm {
  id: string
  tenant_id: string
  name: string
  domain: string
  issuer: string
  record_name: string
  record_value: string
  domain_verified_at: string | null
  audience: string
  sign_up: boolean
  passwords: boolean
  require_mfa: boolean
  branding: Branding
  created_at: string
  updated_at: string
  /** Kinds of its pictures (only when loaded alone). */
  assets?: string[]
  /** Whether mails can be sent (only when loaded alone). */
  mail?: boolean
}

export type RealmClientKind = "web" | "spa" | "native" | "service"

/** An application that signs people in with a user directory. */
export interface RealmClient {
  id: string
  realm_id: string
  name: string
  kind: RealmClientKind
  has_secret: boolean
  redirect_uris: string[]
  logout_uris: string[]
  scopes: string[]
  home_url: string | null
  organizations: "none" | "optional" | "required"
  branding: Branding
  created_at: string
  updated_at: string
  /** Kinds of its pictures (only when loaded alone). */
  assets?: string[]
}

/** A person in a user directory. */
export interface RealmUser {
  id: string
  email: string
  email_verified: boolean
  display_name: string
  has_password: boolean
  passkeys: number
  /** Whether a password also needs a code of an authenticator app. */
  totp: boolean
  locked_until: string | null
  disabled_at: string | null
  last_sign_in_at: string | null
  created_at: string
}

/** A name for permissions of people in a user directory. */
export interface RealmRole {
  id: string
  name: string
  description: string
  kind: "directory" | "organization"
  permissions: string[]
  manage_members: boolean
  /** Set when an application's manifest defines the role (opngw ADR-0076 addendum). */
  managed_by?: ManagedBy | null
}

/**
 * The application and `kind: oidc` resource whose manifest defines a role, group or profile
 * field; people cannot edit or delete such an entry (409 managed_by_manifest).
 */
export interface ManagedBy {
  application: string
  resource: string
}

/** A group with what defines it (`GET …/groups?details=true`). */
export interface RealmGroup {
  name: string
  managed_by: ManagedBy | null
}

/** A customer of the tenant with its people. */
export interface RealmOrganization {
  id: string
  name: string
  members: number
  disabled_at: string | null
  created_at: string
}

export interface RealmMember {
  user_id: string
  email: string
  display_name: string
  roles: string[]
  since: string
}

export interface RealmInvitation {
  email: string
  client_id: string | null
  organization_id: string | null
  roles: string[]
  created_at: string
  expires_at: string
}

/** SCIM provisioning of a tenant's identity provider (ADR-0046). */
export interface ScimView {
  base_url: string | null
  tokens: {
    id: string
    name: string
    created_at: string
    expires_at: string
    last_used_at: string | null
  }[]
  users: number
  groups: { name: string; members: number }[]
}

export interface IdpView {
  idp: IdentityProvider | null
  redirect_uri: string
  saml: { entity_id: string; acs_url: string; metadata: string }
  certificates: { subject: string; fingerprint: string; not_after: string }[]
}
export interface RealmAttribute {
  key: string
  label: string
  kind: "text" | "integer" | "boolean"
  managed_by?: ManagedBy | null
}

export type RealmAttributeValues = Record<string, string | number | boolean>

export interface RealmProvider {
  id: string
  name: string
  issuer: string
  client_id: string
  sign_up: boolean
}

export interface RealmProviderLink {
  provider: string
  subject: string
}

/** A component of a hosted application (M18). */
export interface ApplicationComponent {
  name: string
  kind: "api" | "application" | "workflow" | "worker" | "isolate"
  preset: string | null
  port: number | null
  /** Public routes as `host/prefix`. */
  routes: string[]
  /** A PostgreSQL instance from `resources` (backed up, restorable); shown as a binding. */
  postgres: boolean
  /** Resources the component refers to through variables or secrets, by name. */
  bindings: string[]
  /**
   * Resources the component can reach when it runs, by name: its `bindings` and every binding
   * of its environment (Durable Objects included, except for workflow components: ADR-0121 §17).
   * Missing on control planes before ADR-0091's API addendum.
   */
  reaches?: string[]
}

/**
 * Which components reach a resource when they run: `environment` (a binding of every component,
 * `env.<name>`; Durable Objects: every component but workflows, ADR-0121 §17) or `variables`
 * (only the components that refer to it, `used_by`).
 */
export type ResourceReach = "environment" | "variables"

/** A resource of an application (`resources:` in `opngw.yaml`) and the components bound to it. */
export interface ApplicationResource {
  name: string
  kind:
    | "bucket"
    | "sqlite"
    | "postgres"
    | "mysql"
    | "oidc"
    | "service"
    | "kv"
    | "queue"
    | "workflow"
    | "durable_object"
  provider: "opngw" | "external"
  version: string | null
  /** Components whose variables or secrets refer to it. */
  used_by: string[]
  /** Missing on control planes before ADR-0091's API addendum. */
  reach?: ResourceReach
  /** Components that can reach it when they run. */
  reachable_by?: string[]
  /** The class of a Durable Object namespace (ADR-0091, ADR-0121). */
  class_name?: string
  /**
   * The component that hosts `class_name`: an isolate component exporting it (workerd) or an
   * `api`, `application` or `worker` component whose SDK registers it (a class host, ADR-0121).
   */
  component?: string
  /** Where a namespace's objects live (ADR-0121 §16); missing on older control planes. */
  runtime?: ObjectRuntime
  /**
   * The class's language: `javascript` for isolates, what the SDK reported for class hosts;
   * null until it has (ADR-0121 §16), missing on older control planes.
   */
  language?: ObjectLanguage | null
  /** The workflow component a `kind: workflow` resource starts (ADR-0091). */
  workflow?: string
}

/** A hosted application with its `opngw.yaml` (M18, ADR-0052). */
/** A secret of an application environment; values are write-only. */
export interface ApplicationSecret {
  environment: string
  name: string
  created_at: string
  updated_at: string
}

export type DeploymentStatus =
  | "building"
  | "pending"
  | "releasing"
  | "rolling_out"
  | "succeeded"
  | "failed"
  | "superseded"

/** One container of a deployment on its runner. */
export interface DeploymentContainer {
  component: string
  replica: number
  state: string
  /** Runs this deployment's version. */
  current: boolean
  exit_code: number | null
  message: string | null
  /** The container's last restart in the running generation (absent when there was none; for
   * isolate components, their host's). */
  restart?: ContainerRestart
  /** Isolate components: the JavaScript heap's peak and limit (absent when unknown). */
  heap?: ContainerHeap
  updated_at: string
}

/** Why a container was restarted: its memory limit, its process limit, the JavaScript heap of an
 * isolate, another exit, or it stopped answering. */
export type ContainerRestartReason =
  "memory" | "pids_limit" | "heap" | "crashed" | "stalled"

/** The last restart of a container (opngw ContainerView `restart`). */
export interface ContainerRestart {
  /** RFC 3339 UTC. */
  at: string
  reason: ContainerRestartReason
  /** Restarts in the current generation, at least 1. */
  count: number
  /** `crashed`: the exit code (137 killed, 139 segmentation fault). */
  exit_code?: number
}

/** An isolate's JavaScript heap (opngw ContainerView `heap`). */
export interface ContainerHeap {
  used_peak_bytes: number
  limit_bytes: number
}

/** What an environment needs before it can be deployed. */
export interface ApplicationInputs {
  environment: string
  secrets: {
    name: string
    source: "generated" | "computed" | "input"
    description: string | null
    set: boolean
  }[]
  variables: {
    name: string
    description: string | null
    default: string | null
    value: string | null
  }[]
  missing: {
    kind: "secret" | "variable"
    name: string
    description: string | null
  }[]
  /** Sign-in resources: the user directory and client they use (ADR-0076). */
  sign_in: {
    resource: string
    /** Directory the manifest names, used while none is chosen. */
    wanted: string
    /** Domain of the sign-in pages if opngw creates that directory. */
    domain: string | null
    directory: { id: string; name: string } | null
    client: { id: string; name: string } | null
  }[]
}

/** A rollout of an application environment. */
export interface ApplicationDeployment {
  id: string
  environment: string
  status: DeploymentStatus
  message: string | null
  images: Record<string, string>
  /** The repository commit (full SHA) it deployed; null without a connected repository and for
   * deployments made before commits were recorded. */
  commit_sha: string | null
  node_id: string
  created_by: string | null
  created_at: string
  updated_at: string
  /** Only on single reads. */
  containers?: DeploymentContainer[]
  /** Only on single reads. */
  builds?: {
    component: string
    status: "queued" | "running" | "succeeded" | "failed"
    digest: string | null
    error: string | null
    log: string | null
    updated_at: string
  }[]
  /** What the status does not tell; empty for failed and superseded deployments. */
  warnings?: DeploymentWarning[]
  /**
   * DNS status of the deployment's hosts (opngw ADR-0168 §3); only on single reads, and only
   * once its environment's DNS binding was synced.
   */
  dns?: DeploymentDns
}

/** The DNS status of a deployment (opngw ADR-0168 §3). */
export interface DeploymentDns {
  state: "synced" | "pending" | "conflict" | "error"
  records: DeploymentDnsRecord[]
  synced_at: string
}

/** What a DNS sync did to one record; `name` and `type` are empty when none was planned. */
export interface DeploymentDnsRecord {
  name: string
  type: "A" | "AAAA" | "CNAME" | ""
  action:
    | "create"
    | "update"
    | "unchanged"
    | "delete"
    | "pending"
    | "conflict"
    | "skipped"
    | "error"
  /** Why, for conflicts, skipped hosts, pending changes and errors; never a secret. */
  detail?: string
}

/** The DNS provider and zone an environment's hosts are published in (opngw ADR-0168 §3). */
export interface EnvironmentDnsBinding {
  provider_id: string
  /** The provider's name. */
  provider: string
  zone: string
  /** `manifest`: `environments.<env>.dns` in opngw.yaml (changed there); `api`: set here. */
  source: "manifest" | "api"
}

/** A warning of a deployment that is or may become live (opngw ADR-0076 addendum). */
export interface DeploymentWarning {
  /** `routes_withheld`, `directory_schema` or `isolate_heap_oom`. */
  code: string
  reason: string
  /** The user directory concerned. */
  directory: string
  hosts: string[]
  routes: string[]
  /** `directory_schema`: `role:<name>`, `group:<name>` and `attribute:<key>`;
   * `isolate_heap_oom`: `component:<name>`. */
  entries?: string[]
  /** `isolate_heap_oom`: the memory budget to set, e.g. `256Mi`; absent at the largest
   * budget (512Mi). */
  suggested_memory?: string
  message: string
}

/**
 * Output of a running build as the deployment events stream it (`event: build_output`, opngw
 * ADR-0102): `reset` replaces what was shown for the build, otherwise `text` is appended.
 */
export interface BuildOutputEvent {
  build: string
  component: string
  reset: boolean
  text: string
  /** Output is missing (only the end is kept, or the runner dropped some). */
  truncated: boolean
  /** No more live output follows; the end of the log comes with the build's result. */
  capped: boolean
}

/**
 * An environment of an application (ADR-0100): production, a branch, the preview template
 * (`previews`, no URLs) or one open pull request (`preview`, named `<base>-pr-<n>`).
 */
export interface EnvironmentView {
  name: string
  kind: "production" | "branch" | "previews" | "preview"
  branch: string | null
  pull_request: {
    number: number
    title: string
    url: string
    sha: string
  } | null
  urls: string[]
  /** The newest deployment of the environment. */
  deployment: {
    id: string
    status: DeploymentStatus
    message: string | null
    created_at: string
    updated_at: string
  } | null
  /** The live deployment, if any. */
  live: string | null
  /**
   * The runner that holds the environment's Durable Objects (ADR-0091); null before its first
   * deployment with them, missing on older control planes.
   */
  object_storage?: ObjectStorage | null
  /** The deployment DNS binding; null without one, missing on older control planes. */
  dns?: EnvironmentDnsBinding | null
}

/** Where an environment's Durable Objects are stored (ADR-0091). */
export interface ObjectStorage {
  /** Node id of the runner. */
  runner: string
  /** Null when the node is gone. */
  runner_name: string | null
  /** Still an approved runner; otherwise deployments fail with `object_storage_unavailable`. */
  available: boolean
  /** The environment's directory in the runner's `objects` volume. */
  directory: string
}

/** Where a Durable Object namespace's objects live: workerd, or a class host (ADR-0121 §1). */
export type ObjectRuntime = "isolate" | "container"

/** The language of a Durable Object class (ADR-0121 §16). */
export type ObjectLanguage =
  "javascript" | "typescript" | "go" | "python" | "rust"

/** How an object host stands (ADR-0121 §16). */
export type ObjectHostState =
  "starting" | "running" | "asleep" | "stopped" | "failed"

/**
 * An object host of an environment as its runner last reported it (ADR-0121 §16): workerd's
 * (`component: null`) or the class host of a container component.
 */
export interface ObjectHost {
  runtime: ObjectRuntime
  /** Null for workerd's object host. */
  component: string | null
  /** `javascript` for workerd's; a class host's is null until its SDK answered (ADR-0121 §17). */
  language: ObjectLanguage | null
  /** Null for workerd's, and for a class host until its SDK answered. */
  sdk_version: string | null
  /** The classes it serves (a class host: those its SDK registered). */
  classes: string[]
  state: ObjectHostState
  /** Why the host failed; null in every other state. */
  message: string | null
  /** `name` is null when the runner is gone (removed from the installation). */
  runner: { id: string; name: string | null; available: boolean }
  updated_at: string
}

/** `GET …/environments/{environment}/objects/hosts`. */
export interface ObjectHostList {
  hosts: ObjectHost[]
}

/** How the backups of an environment's Durable Objects stand (ADR-0092). */
export interface ObjectBackupStatus {
  runner: { id: string; name: string | null; available: boolean }
  /** Minutes between scheduled backups; 0: on request only. */
  backup_minutes: number
  /** The runner's last answer to a due backup (written, unchanged or failed). */
  last_check_at: string | null
  /** The last backup's error, if it failed. */
  last_error: string | null
  /** A requested backup the runner has not answered yet. */
  backup_requested_at: string | null
  /** The last requested restore and its outcome (ADR-0092 addendum). */
  restore: ObjectRestore | null
  created_at: string
}

/** Where a restore of Durable Objects stands. */
export type ObjectRestoreState = "pending" | "applied" | "failed"

/**
 * The last restore of an environment's Durable Objects: carried by deployments while pending,
 * applied once; an applied or failed one stays until the next request.
 */
export interface ObjectRestore {
  id: string
  /** The backup's id. */
  backup: string
  requested_at: string
  state: ObjectRestoreState
  /** Why the runner could not put the backup in place (failed). */
  error: string | null
  /** When the runner reported it applied or failed; null while pending. */
  finished_at: string | null
}

/** A backup of an environment's Durable Objects (ADR-0092). */
export interface ObjectBackup {
  /** Unix milliseconds; what a restore names. */
  id: string
  taken_at: string
  /** The runner that wrote it. */
  runner: string
  files: number
  bytes: number
  /** What was uploaded for it (unchanged objects are shared with earlier backups). */
  uploaded_bytes: number
  /** The request it answered; null for a scheduled backup. */
  request: string | null
}

/** Backups, newest first, a page at a time. */
export interface ObjectBackupList {
  backups: ObjectBackup[]
  cursor: string | null
}

/** Replicas of a component in an environment: the manifest's, an override and what runs (ADR-0082). */
export interface ComponentReplicas {
  environment: string
  component: string
  manifest: number
  override: number | null
  replicas: number
}

/** One line of the live log tail of an application. */
export interface LogLine {
  component: string
  replica: number
  stream: "stdout" | "stderr"
  time: string
  text: string
}

/** Where an environment is in its sleep cycle (ADR-0085). */
export type ScaleState = "running" | "stopping" | "idle" | "starting"

/** Scale to zero of one environment of an application (ADR-0085). */
export interface ApplicationScale {
  environment: string
  state: ScaleState
  /** Components that sleep. */
  components: string[]
  idle_seconds: number
  /** Newest request a gateway reported. */
  last_activity_at: string | null
  /** Last state change. */
  changed_at: string
  cold_starts: number
  /** From the wake request until every sleeping component was ready, last cold start. */
  last_cold_start_ms: number | null
}

export type WorkflowInstanceStatus =
  | "queued"
  | "running"
  | "sleeping"
  | "waiting"
  | "retrying"
  | "complete"
  | "errored"
  | "terminated"

/**
 * An instance's status in Cloudflare Workflows' words (ADR-0091): `paused` and `waitingForPause`
 * (paused while a call holds it) next to the engine's own statuses.
 */
export type WorkflowInstanceState =
  | "queued"
  | "running"
  | "waiting"
  | "paused"
  | "waitingForPause"
  | "complete"
  | "errored"
  | "terminated"

/** A step of a workflow instance; its output is kept, so it runs once (ADR-0087). */
export interface WorkflowStep {
  name: string
  status: "complete" | "failed" | "sleeping" | "waiting"
  output: unknown
  error: string | null
  attempts: number
  started_at: string
  finished_at: string | null
}

/** An instance of a workflow component in an environment (ADR-0087). */
export interface WorkflowInstance {
  id: string
  /**
   * The id code gave it (ADR-0091); its UUID otherwise. This, `state` and `paused_at` are
   * missing on older control planes, which also have no pause, resume or restart.
   */
  name?: string
  workflow: string
  environment: string
  status: WorkflowInstanceStatus
  /** The status in Cloudflare Workflows' words (a `WorkflowInstanceState`). */
  state?: string
  /** Since when it is paused. */
  paused_at?: string | null
  params: unknown
  output: unknown
  error: string | null
  /** Failed calls of the current piece of work. */
  attempt: number
  /** When the engine calls it next. */
  next_at: string | null
  /** The event type it waits for. */
  waiting_for: string | null
  created_at: string
  updated_at: string
  finished_at: string | null
  /** Only on single reads. */
  steps?: WorkflowStep[]
}

/** A fire of a cron trigger (ADR-0087). */
export interface CronRun {
  environment: string
  component: string
  cron: string
  /** The minute it fired for. */
  scheduled_at: string
  status: "running" | "succeeded" | "failed"
  started_at: string
  finished_at: string | null
  duration_ms: number | null
  /** The component's answer. */
  http_status: number | null
  error: string | null
  /** The workflow instance a fire of a workflow started. */
  instance: string | null
}

/** Health of an environment's live version and its scale to zero (ADR-0085). */
export interface ApplicationMetrics {
  environment: string
  deployment: string | null
  components: {
    component: string
    /** Desired replicas. */
    replicas: number
    running: number
    ready: number
    failing: number
    message: string | null
  }[]
  /** Only for environments that scale to zero. */
  scale: {
    state: ScaleState
    cold_starts: number
    last_cold_start_ms: number | null
    last_activity_at: string | null
  } | null
  /** Requests the gateways counted (opngw ADR-0158); missing from older control planes. */
  requests?: RequestMetrics
}

/** Requests, status classes and latency of a range or one step (opngw ADR-0158). */
export interface RequestStats {
  requests: number
  status_2xx: number
  status_3xx: number
  status_4xx: number
  status_5xx: number
  mean_ms: number | null
  p50_ms: number | null
  p95_ms: number | null
  p99_ms: number | null
}

/** `requests` of `GET …/applications/{id}/metrics?environment=&from=&to=&step=`. */
export interface RequestMetrics {
  from: string
  to: string
  /** Seconds per point. */
  step: number
  /** Seconds per stored bucket: 60 or 3600. */
  resolution: number
  total: RequestStats
  components: (RequestStats & { component: string })[]
  /** Every step, oldest first. */
  points: (RequestStats & { at: string })[]
}

/** One environment of an `api` component in the portal listing (opngw ADR-0082 addendum). */
export interface ApiEnvironment {
  environment: string
  version: string | null
  deployment: string | null
  deployed_at: string | null
  urls: string[]
  operations: number
  openapi_path: string | null
}

/** One version of an API across environments. */
export interface ApiVersionSummary {
  version: string
  live_in: string[]
  environments: string[]
  last_deployed_at: string
  revisions: number
}

/** `GET …/applications/{id}/apis`: the developer-portal listing of an application. */
export interface ApplicationApis {
  application: string
  name: string
  apis: {
    component: string
    title: string
    description: string | null
    path: string
    validation: string
    environments: ApiEnvironment[]
    versions: ApiVersionSummary[]
  }[]
}

/** `GET …/applications/{id}/apis/versions`: a page of versions. */
export interface ApiVersionPage {
  versions: {
    environment: string
    component: string
    version: string
    title: string
    digest: string
    deployment_id: string
    revisions: number
    first_deployed_at: string
    last_deployed_at: string
    live: boolean
    openapi_path: string
  }[]
  total: number
}

/** What a repository holds: an `opngw.yaml`, or a recognized framework with a starter manifest. */
export interface RepositoryDetection {
  manifest: boolean
  preset: string | null
  kind: "application" | "api" | null
  port: number | null
  /** A manifest to create the application from when there is no `opngw.yaml`. */
  starter: string | null
}

/** One finding of a Wrangler translation (opngw ADR-0122 §2, §8). */
export interface WranglerDiagnostic {
  level: "error" | "warning" | "info"
  /** Key path in Wrangler's notation (`d1_databases[0].binding`); empty for the whole file. */
  path: string
  /** Code of the error catalog, e.g. `unsupported_binding`. */
  code: string
  message: string
  /** Link to the code's entry in the reference. */
  docs: string
}

/**
 * The dry run of a Wrangler configuration (`POST …/applications/translate`, opngw ADR-0122 §2).
 * `ok` is false when any diagnostic is an error, then `manifest` and `dockerfiles` are null;
 * `source` is null when the repository has no Wrangler file.
 */
/**
 * One line of the import preview (opngw ADR-0122 addendum 2026-12-07): a Wrangler key path and
 * the `opngw.yaml` path it became, or why it was not imported.
 */
export interface WranglerMapping {
  /** Key path in Wrangler's notation (`d1_databases[0]`, `vars.API_URL`). */
  wrangler: string
  /** The `opngw.yaml` path; null when not imported. */
  opngw: string | null
  /** The diagnostic code on this path. */
  code: string | null
  note: string | null
  /** The application a service binding or tail consumer reaches. */
  application?: string
}

export interface WranglerTranslation {
  source: string | null
  framework: { id: string; name: string; adapter: string | null } | null
  ok: boolean
  manifest: string | null
  dockerfiles: Record<string, string> | null
  diagnostics: WranglerDiagnostic[]
  /** The field-by-field preview; absent from control planes before 2026-12-07. */
  mapping?: WranglerMapping[]
}

/** Whose GitHub connection an installation is: the organization's or the person's own. */
export type GitHubSource = "organization" | "personal"

/** GitHub in a tenant: whether the app exists and the installations the caller can use there. */
export interface GitHubConnection {
  /** False while the platform has not created the GitHub App. */
  configured: boolean
  slug: string | null
  installations: {
    installation_id: number
    account: string
    source: GitHubSource
    created_at: string
  }[]
}

/** The GitHub connections of an organization or of the signed-in person (ADR-0084). */
export interface GitHubOwnerConnection {
  /** Absent while the platform has not created the GitHub App. */
  install_url: string | null
  slug: string | null
  /** Whether the caller may connect and disconnect installations here. */
  can_manage: boolean
  installations: {
    installation_id: number
    account: string
    created_at: string
    /** Application sources that read through the installation. */
    sources: number
  }[]
}

/** A repository a connected installation can read. */
export interface GitHubRepository {
  installation_id: number
  source: GitHubSource
  /** GitHub account of the installation. */
  account: string
  full_name: string
  html_url: string
  default_branch: string
  private: boolean
}

/** The repository an application is built from (the token is never returned). */
export interface ApplicationSource {
  repository: string
  branch: string
  path: string
  has_token: boolean
  installation_id: number | null
  auto_deploy: boolean
  updated_at: string
}

/** A rule that trusts GitHub Actions' ID tokens of an application (opngw ADR-0113). */
export interface GithubTrust {
  id: string
  /** `owner/name`. */
  repository: string
  /** Pattern of the ID token's `sub`, e.g. `repo:acme/shop:ref:refs/heads/main`. */
  subject: string
  /** Environments push tokens may deploy; empty: every one but previews. */
  environments: string[]
  kind: "push" | "pull_request"
  /** GitHub's repository id, pinned at the first exchange. */
  repository_id: string | null
  created_by: string
  created_at: string
  last_used_at: string | null
}

/** An application's trust rules and what a workflow needs (`GET …/github-trust`). */
export interface GithubTrustList {
  audience: string
  token_endpoint: string
  issuer: string
  rules: GithubTrust[]
}

export interface Application {
  id: string
  name: string
  components: ApplicationComponent[]
  resources: ApplicationResource[]
  environments: string[]
  /** Only on single reads. */
  manifest?: string
  /** The newest deployment, if any. */
  latest_deployment: {
    id: string
    environment: string
    status: DeploymentStatus
    created_at: string
  } | null
  created_at: string
  updated_at: string
}

/** A route the gateway serves for a hosted application. */
export interface ManagedRoute {
  application_id: string
  application: string
  environment: string
  host: string | null
  prefix: string
  access: ("public" | "api_key" | "oauth" | "mtls" | "zero_trust")[]
  targets: number
}

/** A bucket of the object storage (ADR-0061). */
export interface StorageBucket {
  id: string
  name: string
  created_at: string
}

/** An S3 access key without its secret. */
export interface StorageKey {
  id: string
  name: string
  write: boolean
  /** Every bucket of the tenant, including later ones. */
  all_buckets: boolean
  buckets: string[]
  created_at: string
}

/** A page of a bucket's objects below a prefix (ADR-0105). */
export interface BucketListing {
  /** Prefixes ending in `/` that hold further objects. */
  folders: string[]
  objects: { key: string; size: number; etag: string; last_modified: string }[]
  next_token: string | null
}

/** An object's metadata. */
export interface BucketObjectInfo {
  key: string
  size: number
  etag: string
  last_modified: string
  content_type: string
  headers: Record<string, string>
}

/** Objects and bytes of a bucket; `complete` is false when the count stopped early. */
export interface BucketUsage {
  objects: number
  bytes: number
  complete: boolean
}

/** A bucket's versioning (ADR-0107); `null` when it was never enabled. */
export interface BucketVersioning {
  status: "Enabled" | "Suspended" | null
}

/** A lifecycle rule of a bucket (ADR-0107). */
export interface LifecycleRule {
  id: string
  enabled: boolean
  prefix: string
  expiration_days: number | null
  noncurrent_days: number | null
  abort_upload_days: number | null
}

/** A bucket's lifecycle rules. */
export interface BucketLifecycle {
  rules: LifecycleRule[]
}

/** A created access key with its secret (shown once). */
export interface StorageKeyCreated extends StorageKey {
  secret: string
}

/** A SQLite database (ADR-0065). */
export interface HostedDatabase {
  id: string
  name: string
  max_bytes: number
  created_at: string
  /** Time of the last requested point-in-time restore. */
  restored_to: string | null
  /**
   * `sqlite`; `kv` for a KV namespace, `queues` for an environment's queues (ADR-0090). Missing
   * on control planes before ADR-0090.
   */
  kind?: "sqlite" | "kv" | "queues"
  /** Read replicas on other database nodes (ADR-0125 and its addendum). */
  read_replication?: ReadReplication
  /**
   * The application resource the database belongs to; `null` for a standalone database. Missing
   * on control planes that do not report it yet.
   */
  application?: DatabaseApplication | null
}

/** The application, environment and manifest resource a database belongs to. */
export interface DatabaseApplication {
  id: string
  environment: string
  resource: string
}

/** Cloudflare D1's `read_replication`, with regions (ADR-0125 addendum). */
export interface ReadReplication {
  mode: "disabled" | "auto"
  /** Region of the primary, fixed at creation; absent: the oldest database node of all. */
  primary_region?: string
  /** Regions whose database nodes run replicas with `auto`; empty: every region. */
  regions: string[]
}

/** A database node holding a copy of a database (ADR-0125 addendum). */
export interface DatabaseReplica {
  node_id: string
  node: string
  region: string | null
  role: "primary" | "replica"
  /** What the node reports; `null` when it did not answer. */
  status: {
    lag_commits?: number
    lag_ms?: number
    last_pull_at?: string
    error?: string
  } | null
}

/** The regions of the approved database nodes (ADR-0125 addendum), for region pickers. */
export interface DatabaseRegions {
  regions: { region: string; nodes: number }[]
  /** The region of the oldest database node, where a primary without a region lives. */
  default_region: string | null
  /** Approved database nodes without a region. */
  nodes_without_region: number
}

/** A column in the schema editor (ADR-0126 addendum). */
export interface SchemaColumn {
  name: string
  type: string | null
  nullable: boolean
  default: string | null
  primary_key: boolean
  identity?: string | null
  generated?: string | null
}

/** An index; `columns` holds `null` for an expression. */
export interface SchemaIndex {
  name: string
  columns: (string | null)[]
  unique: boolean
  primary: boolean
  /** The `WHERE` of a partial index. */
  predicate: string | null
  /** PostgreSQL: `btree`, `hash`, `gin`, … */
  method: string | null
  definition: string | null
}

/** A referential action of a foreign key. */
export type ForeignKeyAction =
  "no_action" | "restrict" | "cascade" | "set_null" | "set_default"

/** A foreign key (a relation); SQLite keeps no constraint name. */
export interface SchemaForeignKey {
  name: string | null
  columns: string[]
  references: { schema: string; table: string; columns: string[] }
  on_delete: ForeignKeyAction
  on_update: ForeignKeyAction
  definition: string | null
}

/** A row level security policy (PostgreSQL). */
export interface SchemaPolicy {
  name: string
  command: "all" | "select" | "insert" | "update" | "delete"
  permissive: boolean
  roles: string[]
  using: string | null
  with_check: string | null
}

/** A table or view with its structure. */
export interface SchemaTable {
  schema: string
  name: string
  kind:
    | "table"
    | "view"
    | "materialized_view"
    | "foreign_table"
    | "partitioned_table"
  columns: SchemaColumn[]
  indexes: SchemaIndex[]
  foreign_keys: SchemaForeignKey[]
  /** PostgreSQL only. */
  row_security: { enabled: boolean; forced: boolean } | null
  policies: SchemaPolicy[]
}

/** `GET …/editor/schema` (ADR-0126 addendum). */
export interface DatabaseSchema {
  engine: "sqlite" | "postgres"
  schema: string
  tables: SchemaTable[]
  /** More than 500 tables: filter with `table`. */
  truncated: boolean
  /** PostgreSQL: the owner (migrations) and application roles. */
  roles: { owner: string; app: string } | null
}

/** The answer of a schema change: its statements, and whether they ran. */
export interface SchemaChange {
  sql: string
  statements: string[]
  dry_run: boolean
  applied: boolean
  duration_ms: number | null
}

/** A manual branch of an application database (ADR-0120 addendum). */
export interface ManualBranch {
  name: string
  kind: "sqlite" | "postgres"
  mode: "schema" | "copy" | "empty"
  status: "pending" | "copying" | "ready" | "failed"
  message: string | null
  application_id: string
  source_environment: string
  resource: string
  source: string
  created_at: string
  branched_at: string | null
  bytes: number | null
  database_id: string | null
  postgres_instance: string | null
  postgres_database: string | null
}

/** A finding of the security and performance advisors (ADR-0126 addendum). */
export interface AdvisorFinding {
  name: string
  category: "security" | "performance"
  level: "error" | "warn" | "info"
  title: string
  detail: string
  remediation: string
  schema: string
  table: string
  object?: string
}

/** One statement of `pg_stat_statements` (ADR-0126 addendum). */
export interface PgStatement {
  query_id: string
  query: string
  calls: number
  total_ms: number
  mean_ms: number
  max_ms: number
  rows: number
}

/** A five-minute window in which a statement was slow (ADR-0126 addendum). */
export interface QuerySample extends PgStatement {
  window_start: string
  window_end: string
}

/** A bucket's access policy (ADR-0127 addendum). */
export interface BucketPolicy {
  public_prefixes: string[]
  signed_urls: {
    enabled: boolean
    methods: string[]
    prefixes: string[]
    max_expires_seconds: number
  }
  cors?: {
    allowed_origins: string[]
    allowed_methods: string[]
    allowed_headers: string[]
    expose_headers: string[]
    max_age_seconds: number
  }
}

/** A replica of a bucket (opngw ADR-0139). */
export interface ReplicaView {
  node_id: string
  role: "primary" | "follower"
  /** False while a replacement copies the bucket. */
  ready: boolean
  in_sync: boolean
  reported_at?: string | null
}

/** Where a bucket is kept and how its replicas are doing (opngw ADR-0139). */
export interface BucketReplicationView {
  bucket_id: string
  name: string
  tenant_id?: string | null
  status: "replicated" | "degraded" | "unavailable" | "unplaced"
  replication_factor: number
  /** Increases whenever the primary changes. */
  epoch?: number | null
  /** The replica set, primary first. */
  replicas: ReplicaView[]
}

export interface BucketPolicyView {
  bucket: string
  policy: BucketPolicy
  signing_generation: number
  updated_at: string | null
}

/** An export or import of a PostgreSQL instance, run by its runner (ADR-0080). */
export interface PostgresJob {
  id: string
  instance: string
  kind: "export" | "import"
  format: "custom" | "sql"
  status: "pending" | "running" | "succeeded" | "failed"
  message: string | null
  bytes: number | null
  file_name: string | null
  requested_by: string | null
  created_at: string
  started_at: string | null
  finished_at: string | null
  /** Exports only: when the file is deleted. */
  expires_at: string | null
  downloadable: boolean
}

/** A managed PostgreSQL instance of an application environment (ADR-0068, ADR-0080). */
export interface PostgresInstance {
  /** The workload id: `<12 hex>-<environment>-<resource>`. */
  id: string
  kind: "application" | "standalone"
  /** `null` for a standalone database (ADR-0081). */
  application: { id: string; name: string } | null
  environment: string | null
  /** The resource name; for a standalone database its name. */
  resource: string
  version: string
  database: string
  owner_user: string
  user: string
  grants: "default" | "explicit"
  /** Whether the environment has a live deployment. */
  deployed: boolean
  /** Container state on the runner, if known. */
  state: string | null
  backups: {
    latest_base_backup_at: string | null
    oldest_restorable_at: string | null
  }
  last_export: PostgresJob | null
  last_import: PostgresJob | null
  /** Environments that bind a standalone database (ADR-0083); empty for application instances. */
  bindings: PostgresBinding[]
  /** When a standalone database was created; `null` for application instances. */
  created_at: string | null
}

/** An application environment that binds a standalone PostgreSQL database (ADR-0083). */
export interface PostgresBinding {
  application: { id: string; name: string }
  environment: string
  /** The binding's name in the application's manifest. */
  resource: string
}

/** A table or view in the database editor (ADR-0083). */
export interface EditorTable {
  schema: string
  name: string
  kind:
    | "table"
    | "view"
    | "materialized_view"
    | "foreign_table"
    | "partitioned_table"
}

/** A table with its columns in the database editor. */
export interface EditorTableDetail extends EditorTable {
  columns: {
    name: string
    /** Declared type (SQLite, `null` when none) or type name (PostgreSQL). */
    type: string | null
    nullable: boolean
    default: string | null
    primary_key: boolean
  }[]
}

/**
 * A value of an editor result: `null`, booleans, numbers up to 32 bits, larger integers and
 * `numeric` as strings, JSON as JSON, SQLite blobs as `{"blob": "<base64>"}`, the rest as text.
 */
export type EditorValue =
  | null
  | boolean
  | number
  | string
  | { blob: string }
  | Record<string, unknown>
  | unknown[]

/** The result of one statement or a page of a table's rows in the database editor. */
export interface EditorResult {
  columns: { name: string; type: string | null }[]
  rows: EditorValue[][]
  row_count: number
  /** More than 1000 rows or 4 MiB of values: the rest was left out. */
  truncated: boolean
  /** The statement's first keyword, e.g. `SELECT`. */
  command: string
  changes: number
  duration_ms: number
}

/** An error of the database editor; SQL errors carry PostgreSQL's SQLSTATE and position. */
export interface EditorError {
  code: string
  message: string
  sqlstate?: string
  /** 1-based character position in the statement. */
  position?: number
}

/** What the SQL form of the editor shows after a run. */
export interface EditorQueryState {
  /** The statement that ran (for the error position). */
  sql?: string
  result?: EditorResult
  error?: EditorError
}

/** A token of a database without its secret. */
export interface DatabaseToken {
  id: string
  name: string
  created_at: string
}

/** A created token with its secret (shown once). */
export interface DatabaseTokenCreated extends DatabaseToken {
  token_secret: string
}

/** An image repository of the organization registry (ADR-0077). */
export interface RegistryRepository {
  /** Full name with the organization, e.g. `acme/shop/api`. */
  name: string
  /** Path inside the organization, e.g. `shop/api`. */
  path: string
  /** What `docker pull` takes. */
  image: string
}

/** An external container registry of a tenant (opngw ADR-0167); the password is write-only. */
export interface ContainerRegistry {
  id: string
  name: string
  host: string
  username: string
  created_at: string
  updated_at: string
}

export interface RegistryTag {
  tag: string
  digest: string
  media_type: string
  size: number
  created: string | null
  platforms: string[]
}

/** A device login of `opngw registry login` waiting for approval. */
export interface RegistryDevice {
  user_code: string
  client: string
  /** `account`: the console's functions and the registry (opngw login); `registry`: only that. */
  access: "account" | "registry"
  created_at: string
  expires_at: string
  status: "pending" | "approved" | "denied"
}

/** A sign-in of the mobile app (ADR-0078). */
export interface AppLogin {
  id: string
  label: string
  created_at: string
  last_used_at: string | null
  expires_at: string
  push: boolean
  current: boolean
}

/** A login of the command line tool or docker (ADR-0077, ADR-0089). */
export interface RegistryLogin {
  id: string
  label: string
  access: "account" | "registry"
  management_token_id: string | null
  created_at: string
  last_used_at: string | null
  expires_at: string
}

/** A KV namespace of an application environment (ADR-0090). */
export interface KvNamespace {
  name: string
  /** Its database (kind `kv`), once the environment was deployed with it. */
  database: string | null
}

/** A key of a KV namespace as listed. */
export interface KvKey {
  name: string
  /** Seconds since the epoch. */
  expiration?: number
  metadata?: unknown
}

/** A page of keys; `cursor` is null when the list is complete. */
export interface KvKeyPage {
  keys: KvKey[]
  list_complete: boolean
  cursor: string | null
}

/** A value of a KV namespace with its metadata. */
export interface KvValue {
  key: string
  /** The value as UTF-8 text; null when it is not text. */
  text: string | null
  base64: string
  size: number
  metadata: unknown
  /** Seconds since the epoch. */
  expiration: number | null
}

/** The consumer of a queue (`triggers.queues`). */
export interface QueueConsumer {
  component: string
  batch_size: number
  max_wait_ms: number
  retries: number
  retry_delay_seconds: number
  dead_letter: string | null
  concurrency: number
}

/** A queue of an application environment with its state (ADR-0090). */
export interface QueueView {
  name: string
  consumer: QueueConsumer | null
  delivery_delay_seconds: number
  retention_seconds: number
  /** Messages that can be delivered now. */
  ready: number
  /** Messages waiting for their delay. */
  delayed: number
  /** Messages in batches being delivered. */
  in_flight: number
  total: number
  bytes: number
  /** When the oldest message was sent. */
  oldest_at: string | null
  /** Messages sent to the dead-letter queue (or dropped) in the recorded deliveries. */
  dead_lettered: number
  /** Failed deliveries among the recorded ones. */
  failed_deliveries: number
}

/** A batch delivered to a queue's consumer. */
export interface QueueDelivery {
  component: string
  started_at: string
  duration_ms: number
  messages: number
  acked: number
  retried: number
  dead_lettered: number
  http_status: number | null
  error: string | null
}

/** A message of a queue, peeked without a lease. */
export interface QueueMessage {
  id: string
  /** Milliseconds since the epoch. */
  timestamp: number
  attempts: number
  content_type: "json" | "text" | "bytes"
  /** The JSON value, the text, or base64 for `bytes`. */
  body: unknown
  /** Milliseconds since the epoch. */
  visible_at: number | null
  in_flight: boolean
}

/** Requests and bytes over some days (ADR-0110). */
export interface UsageTotals {
  requests: number
  bytes_in: number
  /** Bandwidth: response bytes sent. */
  bytes_out: number
}

export interface DailyUsage extends UsageTotals {
  /** `YYYY-MM-DD`. */
  day: string
}

export type DunningState = "active" | "grace" | "read_only" | "suspended"

export interface BillingQuota {
  kind: "requests" | "bandwidth" | "routes" | "nodes"
  used: number
  /** `null`: nothing included (requests, bandwidth) or unlimited (routes, nodes). */
  included: number | null
  unit: "requests" | "bytes" | "count"
  overage_cents: number | null
}

/** Usage and billing of a tenant and its organization (`GET /tenants/{id}/billing`). */
export interface TenantBilling {
  enabled: boolean
  organization_id: string
  period: { period: string; start: string; end: string }
  tenant: UsageTotals
  organization: UsageTotals
  daily: DailyUsage[]
  plan: {
    name: string
    description: string
    price_cents: number
    currency: string
  } | null
  quotas: BillingQuota[]
  state: DunningState | null
  state_since: string | null
  provider: "stripe" | "mollie" | null
  payment_method_ready: boolean
}

export interface PeriodUsage extends UsageTotals {
  /** `YYYY-MM`. */
  period: string
}

export interface InvoiceLine {
  kind: "plan" | "requests" | "bandwidth"
  description: string
  quantity: number
  unit: string
  amount_cents: number
}

export interface Invoice {
  id: string
  organization_id: string
  organization_name: string
  number: string
  period: string
  plan_name: string
  currency: string
  lines: InvoiceLine[]
  total_cents: number
  status: "open" | "paid" | "failed" | "void"
  provider: string | null
  hosted_url: string | null
  issued_at: string
  due_at: string
  failed_at: string | null
  paid_at: string | null
}

export interface InvoicePage {
  invoices: Invoice[]
  total: number
}

// Email (opngw ADR-0108 sending, ADR-0111 routing).

export type EmailRecordStatus =
  | "unchecked"
  | "ok"
  | "missing"
  | "mismatch"
  | "conflict"
  | "exists"
  | "error"
  | "skipped"

/** One record of a domain's DNS plan. */
export interface EmailRecord {
  purpose:
    | "dkim"
    | "return_path_spf"
    | "return_path_mx"
    | "dmarc"
    | "routing_mx"
    | "routing_bounce_mx"
  type: "TXT" | "MX"
  name: string
  value: string
  priority?: number
  required: boolean
  status: EmailRecordStatus
  detail?: string
  /** The provider's record id when automatic DNS created and tracks it (ADR-0108 §13). */
  managed_id?: string
}

/** A mail provider opngw recognises in a zone. */
export type EmailProvider =
  | "microsoft_365"
  | "google_workspace"
  | "cloudflare"
  | "amazon_ses"
  | "sendgrid"
  | "mailgun"
  | "mailchimp"
  | "zoho"

/** A record the zone already has; opngw keeps it as it is. */
export interface EmailExistingRecord {
  type: "MX" | "TXT" | "CNAME"
  name: string
  value: string
  priority?: number
  role:
    | "inbound_mx"
    | "spf"
    | "dkim"
    | "dmarc"
    | "verification"
    | "autodiscover"
    | "device_management"
    | "sending_subdomain"
  provider?: EmailProvider
}

/** The DMARC policy that applies to a sending domain and how mail from opngw meets it. */
export interface EmailDmarc {
  name: string
  record: string
  policy: string
  inherited: boolean
  adkim: "r" | "s"
  aspf: "r" | "s"
  dkim_aligned: boolean
  spf_aligned: boolean
  passes: boolean
  detail: string
}

export interface EmailDomain {
  domain: string
  zone: string
  subdomain: string
  existing: EmailExistingRecord[]
  dmarc: EmailDmarc | null
  status: "pending" | "verified"
  selector: string
  return_path: string
  /** `automatic`: opngw created the records through `dns_provider_id` (ADR-0108 §13). */
  dns_mode: "manual" | "automatic"
  dns_provider_id: string | null
  records: EmailRecord[]
  checked_at: string | null
  verified_at: string | null
  created_at: string
  /** Off rejects sends from the domain (ADR-0117 §7). */
  enabled: boolean
  /** On: suppressed recipients are dropped instead of failing the send (ADR-0117 §6). */
  drop_suppressed_recipients: boolean
}

export interface EmailKey {
  id: string
  name: string
  allowed_from: string[]
  application_id: string | null
  /** The SMTP submission username of a key created with `smtp` (the key is the password). */
  smtp_username: string | null
  created_at: string
  last_used_at: string | null
}

export interface EmailKeyCreated extends EmailKey {
  secret: string
}

export type EmailMessageStatus = "queued" | "deferred" | "sent" | "failed"

/** A sent message's log entry (never its content). */
export interface EmailMessage {
  id: string
  status: EmailMessageStatus
  from: string
  recipients: string[]
  size: number
  attempts: number
  last_error: string | null
  idempotency_key: string | null
  key_id: string | null
  source: "api" | "key" | "binding" | "smtp"
  application_id: string | null
  environment: string | null
  binding: string | null
  created_at: string
  updated_at: string
  next_attempt_at: string | null
  sent_at: string | null
}

export type EmailEventType =
  | "queued"
  | "sent"
  | "deferred"
  | "failed"
  | "delivered"
  | "bounced"
  | "complained"
  | "suppressed"
  | "unsubscribed"

/** A delivery event of a message (ADR-0108 §12). */
export interface EmailEvent {
  id: string
  message_id: string
  type: EmailEventType
  recipient: string | null
  detail: string | null
  domain: string
  application_id: string | null
  created_at: string
}

export type SuppressionReason =
  "manual" | "complaint" | "hard_bounce" | "soft_bounce" | "policy"

/** Where a suppression applies: every sending domain of the tenant, or one (ADR-0117 §6). */
export type SuppressionScope =
  { type: "account" } | { type: "sending_domain"; value: string }

/** An address mail is no longer sent to, in one scope (ADR-0117 §6). */
export interface EmailSuppression {
  id: string
  email: string
  reason: SuppressionReason
  scope: SuppressionScope
  note: string | null
  created_at: string
  /** `null`: never expires. */
  expires_at: string | null
  /** Set by the server (`policy` entries): no edit or delete. */
  read_only: boolean
  /** The delivery diagnostic (opngw). */
  detail?: string | null
  /** The message that caused it (opngw). */
  message_id?: string | null
}

/** One error of Cloudflare's envelope; opngw adds `detail` (ADR-0117 §3). */
export interface CloudflareError {
  code: number
  message: string
  detail?: string
}

/** Cloudflare's answer envelope of the sending API (ADR-0117 §1, §6). */
export interface CloudflareEnvelope<T> {
  success: boolean
  errors: CloudflareError[]
  messages: unknown[]
  result: T
  result_info?: { count: number; per_page: number; next_cursor: string | null }
}

/** One item of a bulk suppression import. */
export interface SuppressionImportItem {
  email: string
  expires_at?: string | null
  note?: string
  scope?: SuppressionScope
}

/** The answer to a bulk suppression import (at most 1,000 items per call). */
export interface SuppressionBulkResult {
  total: number
  processed: number
  deduplicated: number
  invalid: number
  skipped: number
  errors: number
  items: {
    index: number
    status: "processed" | "invalid" | "skipped" | "error"
    id?: string
    email?: string
    scope?: SuppressionScope
    error?: string
  }[]
}

/** The answer to `POST …/email/sending/send` (ADR-0117 §1). */
export interface EmailSendResult {
  message_id: string
  delivered: string[]
  queued: string[]
  permanent_bounces: string[]
  suppressed_recipients: string[]
}

/** Event counts of one day (or the whole span, `day` empty) and sending domain. */
export interface EmailMetricsDay {
  day: string
  domain: string
  queued: number
  sent: number
  deferred: number
  failed: number
  delivered: number
  bounced: number
  complained: number
  suppressed: number
  unsubscribed: number
  bounce_rate: number
  complaint_rate: number
}

export interface EmailMetrics {
  days: EmailMetricsDay[]
  totals: EmailMetricsDay[]
}

/** A webhook that receives delivery events, signed with its secret. */
export interface EmailWebhook {
  id: string
  url: string
  events: EmailEventType[]
  application_id: string | null
  description: string | null
  created_at: string
  last_success_at: string | null
  last_error: string | null
  last_error_at: string | null
}

export type EmailDnsAction =
  "create" | "exists" | "managed" | "update" | "conflict"

/** What automatic DNS does with one planned record. */
export interface EmailDnsChange {
  purpose: EmailRecord["purpose"]
  type: string
  name: string
  value: string
  priority?: number
  required: boolean
  action: EmailDnsAction
  detail?: string
}

export interface EmailDnsPreview {
  provider_id: string
  changes: EmailDnsChange[]
  /** No conflict on a required record. */
  applicable: boolean
}

export interface EmailDnsResult {
  domain: EmailDomain
  changes: EmailDnsChange[]
  errors: { name: string; error: string }[]
}

/** What a domain is onboarded for (opngw ADR-0133). */
export type EmailOnboardingPurpose = "sending" | "routing" | "both"

export type EmailOnboardingStepStatus =
  "done" | "pending" | "action_required" | "failed" | "skipped"

/** One step of a domain's onboarding, with a machine-readable reason when it is not done. */
export interface EmailOnboardingStep {
  id: "domain" | "dns" | "verification" | "sending" | "routing"
  status: EmailOnboardingStepStatus
  code?: string
  detail?: string
}

/** A DNS provider that can manage records (Cloudflare, Technitium or Hetzner). */
export interface EmailOnboardingProvider {
  id: string
  name: string
  kind: string
}

/** A domain's onboarding as one flow (opngw ADR-0133): steps, DNS plan, sending and routing. */
export interface EmailOnboarding {
  domain: string
  zone: string
  purpose: EmailOnboardingPurpose
  status: "active" | "pending" | "action_required"
  steps: EmailOnboardingStep[]
  next: string | null
  records: EmailRecord[]
  dns: {
    mode: "manual" | "automatic"
    provider_id: string | null
    providers: EmailOnboardingProvider[]
    /** What automatic DNS did in this call; empty on GET. */
    changes: EmailDnsChange[]
    errors: { name: string; error: string }[]
  }
  routing_subdomain: string
  takeover_apex: boolean
  sending: EmailDomain
  routing: RoutingDomain | null
}

export interface RoutingDomain {
  domain: string
  zone: string
  address_domain: string
  subdomain: string
  verification: "pending" | "verified"
  enabled: boolean
  subaddressing: boolean
  takeover_apex: boolean
  foreign_mx: string[]
  suggested_subdomain: string | null
  warning: string | null
  status: "disabled" | "pending" | "active"
  records: EmailRecord[]
  rules: number
  checked_at: string | null
  updated_at: string | null
}

export interface RoutingWorker {
  application_id: string
  environment: string
  component: string
}

export interface RoutingRule {
  id: string
  domain: string
  match: "address" | "catch_all"
  local_part: string | null
  address: string
  name: string
  enabled: boolean
  action: "forward" | "drop" | "worker"
  destinations: string[]
  worker: RoutingWorker | null
  created_at: string
  updated_at: string
}

export interface EmailDestination {
  id: string
  address: string
  status: "pending" | "verified" | "expired"
  sent_at: string | null
  verified_at: string | null
  created_at: string
}

export type RoutingOutcome =
  "forwarded" | "dropped" | "rejected" | "handled" | "failed" | "bounced"

export interface RoutingEvent {
  id: string
  domain: string
  message_id: string
  mail_from: string
  recipient: string
  rule_id: string | null
  action: string | null
  outcome: RoutingOutcome
  detail: string | null
  spf: string | null
  dkim: string | null
  dmarc: string | null
  size: number
  tls: boolean
  created_at: string
}

export interface RoutingTotals {
  received: number
  forwarded: number
  dropped: number
  rejected: number
  handled: number
  failed: number
  bounced: number
}

export interface RoutingMetrics {
  days: number
  totals: RoutingTotals
  series: (RoutingTotals & { day: string })[]
}

/** What the bulk suppression import shows: an error, the added-up result, or both. */
export interface SuppressionImportState {
  error?: string
  result?: {
    total: number
    processed: number
    deduplicated: number
    invalid: number
    skipped: number
    errors: number
    /** Items not sent because a call failed (e.g. the rate limit). */
    unsent: number
    /** Items not processed, by their line (or position in a JSON array). */
    failures: {
      line: number
      email: string
      status: "invalid" | "skipped" | "error"
      error: string | null
    }[]
    /** Failures beyond those listed. */
    more: number
  }
}

/** State of a Stream video (opngw ADR-0131, Cloudflare Stream's states). */
export type StreamState =
  "pendingupload" | "downloading" | "queued" | "inprogress" | "ready" | "error"

/** A Stream video in Cloudflare's shape (ADR-0131). */
export interface StreamVideo {
  uid: string
  creator: string | null
  /** Set once the video is ready. */
  thumbnail: string | null
  thumbnailTimestampPct: number
  readyToStream: boolean
  readyToStreamAt: string | null
  status: {
    state: StreamState
    /** Percent as a string ("42"). */
    pctComplete: string
    errorReasonCode: string
    errorReasonText: string
  }
  meta: Record<string, unknown>
  created: string
  modified: string
  scheduledDeletion: string | null
  size: number
  /** The player page (`…/<uid>/watch`), once the video is ready. */
  preview: string | null
  allowedOrigins: string[]
  requireSignedURLs: boolean
  uploaded: string | null
  uploadExpiry: string | null
  maxSizeBytes: number | null
  maxDurationSeconds: number
  /** Seconds; -1 while unknown. */
  duration: number
  input: { width: number | null; height: number | null }
  playback: { hls: string; dash: string }
  watermark: StreamWatermark | null
  clippedFrom: string | null
}

/** A Stream list answer: the envelope with the total and how many follow this page. */
export interface StreamVideoList extends CloudflareEnvelope<StreamVideo[]> {
  total: number
  range: number
}

/** A signing key of the tenant's Stream videos. */
export interface StreamKey {
  id: string
  created: string
}

/** A new signing key; `pem` and `jwk` (base64) are only in this answer. */
export interface StreamKeyCreated extends StreamKey {
  pem: string
  jwk: string
}

/** The tenant's Stream webhook. */
export interface StreamWebhook {
  notificationUrl: string
  modified: string
  secret: string
  lastStatus?: number | null
  lastError?: string | null
}

/** A watermark profile. */
export interface StreamWatermark {
  uid: string
  name: string
  size: number
  width: number
  height: number
  opacity: number
  padding: number
  scale: number
  position: "upperRight" | "upperLeft" | "lowerLeft" | "lowerRight" | "center"
  downloadedFrom: string | null
  created: string
}

/** A video's MP4 download, if one was created. */
export interface StreamDownloads {
  default?: {
    status: "inprogress" | "ready" | "error"
    url: string
    percentComplete: number
  }
}

/** A caption track of a video. */
export interface StreamCaption {
  language: string
  label: string
  generated: boolean
  status: string
}

/** A database webhook of a change stream (opngw ADR-0128 §6) and where it stands. */
export interface DatabaseWebhook {
  name: string
  /** The queue it writes to, or none. */
  queue: string | null
  /** The workflow it starts, or none. */
  workflow: string | null
  /** Tables; empty: every captured table. */
  tables: string[]
  /** `insert`, `update`, `delete`, `truncate`; empty: all. */
  events: string[]
  /** The last event it read (delivered or skipped by its filters). */
  cursor: string | null
  delivered: number
  /** Events that left the source before it could deliver them. */
  dropped: number
  /** Failed attempts since the last success. */
  attempts: number
  next_attempt_at: string | null
  last_error: string | null
  last_delivery_at: string | null
}

/** A database resource's change stream (opngw ADR-0128) and what its last pass saw. */
export interface ChangeStream {
  resource: string
  engine: "sqlite" | "postgres"
  /** Captured tables; empty: every table. */
  tables: string[]
  retention_seconds: number
  status: "starting" | "active" | "reset" | "error"
  error: string | null
  reset_at: string | null
  /** The newest cursor in the source. */
  head: string | null
  /** Events in the source. */
  pending: number
  oldest_pending_at: string | null
  updated_at: string | null
  webhooks: DatabaseWebhook[]
  /** Changes pushed to browsers (opngw ADR-0170); null while the stream does not enable them. */
  realtime?: RealtimeChanges | null
}

/** A SQLite table's realtime rule (ADR-0170 §2): every row, the owner column or a scope. */
export type RealtimeRule = "all" | { owner: string } | { scope: string }

/** A stream's realtime changes (ADR-0170 §7). */
export interface RealtimeChanges {
  /** Tables browsers may subscribe to; empty: every captured table. */
  tables: string[]
  /** DELETE delivery per table, `keys` or `none`, defaults resolved. */
  deletes: Record<string, string>
  /** Whether subscribers without a token are accepted. */
  anon: boolean
  /** SQLite rules per table. */
  rules: Record<string, RealtimeRule> | null
  status: "starting" | "active" | "reset" | "error"
  error: string | null
  /** The last cursor fanned out. */
  head: string | null
  /** Open WebSocket connections and their `postgres_changes` bindings on this stream. */
  connections: number
  subscriptions: number
}

/** The limits of realtime changes (ADR-0170 §3). */
export interface RealtimeChangesLimits {
  connections_per_environment: number
  connections_per_tenant: number
  channels_per_connection: number
  bindings_per_channel: number
  joins_per_second: number
  events_per_second: number
  token_ttl_max_seconds: number
  replay_events: number
}

/** How browsers reach an environment's realtime changes (ADR-0170 §1, §7). */
export interface RealtimeChangesSettings {
  /** `rtpk_…`: the WebSocket's `apikey`; not a secret. */
  public_key: string
  /** Changes tokens issued before this version are revoked. */
  token_version: number
  created_at: string
  rotated_at: string | null
  /** `wss://<api host>/realtime/v1`; null without `[realtime] hosts`. */
  url: string | null
  limits: RealtimeChangesLimits
}

/** An open realtime connection of an environment. */
export interface RealtimeConnection {
  id: string
  /** `sub` of its token; null without one. */
  subject: string | null
  connected_at: string
  channels: number
  subscriptions: number
  resources: string[]
  /** Events dropped by its rate limit. */
  dropped: number
}

/** What applying realtime changes started. */
export interface RealtimeApplied {
  resources: string[]
  deployment: string | null
  restart: "short" | "none"
  message: string
}

/** One change of a stream, with the names of Supabase's Database Webhooks (ADR-0128 §2). */
export interface ChangeEvent {
  id: string
  cursor: string
  database: string
  engine: string
  type: "INSERT" | "UPDATE" | "DELETE" | "TRUNCATE"
  schema: string | null
  table: string
  commit_timestamp: string | null
  primary_key?: unknown
  record?: Record<string, unknown> | null
  old_record?: Record<string, unknown> | null
  /** Set when the event was cut at 64 KiB. */
  too_large?: boolean
}

/** One batch of a database webhook. */
export interface DatabaseWebhookDelivery {
  started_at: string
  duration_ms: number
  events: number
  status: "delivered" | "failed" | "dropped"
  first_cursor: string | null
  last_cursor: string | null
  error: string | null
}

/** A TURN key of the tenant (opngw ADR-0154), in Cloudflare's shape; the token only on creation. */
export type TurnKey = {
  uid: string
  name: string
  application_id: string | null
  environment: string | null
  created: string
  modified: string
}

/** A new TURN key: `key` is the credentials API's bearer token, shown once. */
export type TurnKeyCreated = TurnKey & { key: string }

/** Realtime use of one subject on one day (`turn` keys; `sfu` apps with ADR-0155). */
export type RealtimeUsageDay = {
  day: string
  kind: string
  subject: string
  count: number
  bytes_in: number
  bytes_out: number
  seconds: number
}

/** A realtime app of the SFU (opngw ADR-0155), in Cloudflare's shape. */
export type RealtimeApp = {
  uid: string
  name: string
  created: string
  modified: string
}

/** A new realtime app: `secret` is the SFU API's bearer token, shown once. */
export type RealtimeAppCreated = RealtimeApp & { secret: string }

/** An open SFU session as the media nodes report it. */
export type RealtimeSession = {
  id: string
  app: string
  node: string
  created: string
  tracks: { location: string; mid: string; trackName: string }[]
}

/** A meeting (opngw ADR-0156, RealtimeKit's shape). */
export type RealtimeMeeting = {
  id: string
  app_id: string
  title: string
  status: "ACTIVE" | "INACTIVE"
  record_on_start: boolean
  created_at: string
  updated_at: string
}

/** A deployed writer of an Analytics Engine dataset: a resource of an application's environment. */
export type AnalyticsEngineWriter = {
  application_id: string
  application: string
  environment: string
  resource: string
}

/** An Analytics Engine dataset of the tenant (opngw ADR-0140). */
export type AnalyticsEngineDataset = {
  name: string
  created_at: string
  writers: AnalyticsEngineWriter[]
}

/** A page of the tenant's datasets with the retention of their data points. */
export type AnalyticsEngineDatasets = {
  datasets: AnalyticsEngineDataset[]
  total: number
  retention_days: number
}

/** The answer of the SQL API in `FORMAT JSON` (Cloudflare's shape). */
export type AnalyticsEngineJson = {
  meta: { name: string; type: string }[]
  data: Record<string, unknown>[]
  rows: number
  rows_before_limit_at_least?: number
}

/** A Turnstile widget (opngw ADR-0160) in Cloudflare's shape; `secret` only from create/show. */
export interface TurnstileWidget {
  sitekey: string
  secret?: string
  name: string
  domains: string[]
  mode: "managed" | "non-interactive" | "invisible"
  /** Leading zero bits of the proof of work (opngw's field). */
  difficulty: number
  ephemeral_id: boolean
  created_on: string
  modified_on: string
}

/** Where pages load Turnstile's script and servers verify tokens. */
export interface TurnstileEndpoints {
  script: string
  siteverify: string
}

/** A page of Turnstile widgets. */
export interface TurnstileWidgetList extends Omit<
  CloudflareEnvelope<TurnstileWidget[]>,
  "result_info"
> {
  result_info: {
    page: number
    per_page: number
    count: number
    total_count: number
  }
  endpoints: TurnstileEndpoints
}

/** One Turnstile widget with the endpoints. */
export interface TurnstileWidgetAnswer extends CloudflareEnvelope<TurnstileWidget> {
  endpoints: TurnstileEndpoints
}
