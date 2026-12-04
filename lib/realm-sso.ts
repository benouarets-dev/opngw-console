// Types of enterprise SSO of directory organizations (opngw ADR-0109).

import type { IdentityProvider, IdpView } from "@/lib/types"

export interface RealmSsoTest {
  at: string
  ok: boolean
  subject: string | null
  email: string | null
  groups: string[] | null
  attributes: string[]
  error: string | null
}

export interface RealmSsoConnection {
  id: string
  realm_id: string
  org_id: string
  name: string
  config: IdentityProvider["config"]
  has_secret: boolean
  enabled: boolean
  enforcement: "fallback" | "sso_only"
  jit: boolean
  default_roles: string[]
  group_roles: { group: string; roles: string[] }[]
  attributes: Record<string, string>
  last_test: RealmSsoTest | null
  last_sign_in_at: string | null
  created_at: string
  updated_at: string
}

export interface RealmSsoView {
  connection: RealmSsoConnection | null
  service: {
    entity_id: string
    acs_url: string
    metadata: string
    redirect_uri: string
  }
  certificates: { subject: string; fingerprint: string; not_after: string }[]
  certificates_expire_at: string | null
  domains: {
    domain: string
    record_name: string
    record_value: string
    verified_at: string | null
    created_at: string
  }[]
  scim_url: string | null
  scim_tokens: {
    id: string
    name: string
    created_at: string
    expires_at: string
    last_used_at: string | null
  }[]
  setup_links?: { id: string; created_at: string; expires_at: string }[]
}

/** The view in the shape of the console's identity provider form. */
export function asIdpView(view: RealmSsoView): IdpView {
  const c = view.connection
  return {
    idp: c && {
      id: c.id,
      tenant_id: null,
      name: c.name,
      config: c.config,
      has_secret: c.has_secret,
      enforce_new: false,
      created_at: c.created_at,
      updated_at: c.updated_at,
    },
    redirect_uri: view.service.redirect_uri,
    saml: {
      entity_id: view.service.entity_id,
      acs_url: view.service.acs_url,
      metadata: view.service.metadata,
    },
    certificates: view.certificates,
  }
}

/** Days until a certificate expires (negative: expired). */
export function daysLeft(at: string | null, now = Date.now()): number | null {
  return at === null
    ? null
    : Math.floor((new Date(at).getTime() - now) / 86_400_000)
}
