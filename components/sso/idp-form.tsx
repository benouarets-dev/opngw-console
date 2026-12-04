import Link from "next/link"

import { ActionForm } from "@/components/app/action-form"
import { CopyValue } from "@/components/app/copy-button"
import { Card, CardContent } from "@/components/ui/card"
import {
  CheckboxField,
  TextAreaField,
  TextField,
} from "@/components/page/fields"
import { getLocale, getT } from "@/lib/i18n/server"
import type { FormState, IdpView } from "@/lib/types"

type Action = (state: FormState, formData: FormData) => Promise<FormState>

/** Base64 in lines of 64 characters, as in PEM files. */
const lines = (base64: string) => base64.match(/.{1,64}/g)?.join("\n") ?? base64

/** Settings of an identity provider (OpenID Connect or SAML 2.0) and what it has to know about opngw. */
export async function IdpForm({
  view,
  save,
  remove,
  groups,
  protocol,
  enforceNew = true,
}: {
  view: IdpView
  save: Action
  remove: Action
  /** Ask for the claim or attribute with the groups (group → role mapping). */
  groups?: boolean
  /** Protocol chosen on the page; default: the saved one. */
  protocol?: string
  /** Offer binding new accounts (console SSO; not for directory organizations). */
  enforceNew?: boolean
}) {
  const [t, locale] = await Promise.all([getT(), getLocale()])
  const idp = view.idp
  const saml = (protocol ?? idp?.config.protocol) === "saml"
  const oidcConfig = idp?.config.protocol === "oidc" ? idp.config : null
  const samlConfig = idp?.config.protocol === "saml" ? idp.config : null
  const date = new Intl.DateTimeFormat(locale, { dateStyle: "medium" })
  return (
    <Card>
      <CardContent className="flex flex-col gap-4">
        {/* Segmented like the console's tabs. */}
        <div
          className="inline-flex h-9 w-fit items-center rounded-lg bg-muted p-[3px] ring ring-border"
          role="group"
          aria-label={t("sso.protocol")}
        >
          {(["oidc", "saml"] as const).map((p) => (
            <Link
              key={p}
              href={`?protocol=${p}`}
              aria-current={(p === "saml") === saml ? "true" : undefined}
              className="inline-flex h-full items-center rounded-md px-2.5 text-sm font-medium text-foreground/60 hover:text-foreground aria-[current=true]:bg-card aria-[current=true]:text-foreground aria-[current=true]:shadow-sm aria-[current=true]:ring aria-[current=true]:ring-border"
            >
              {t(`sso.protocol.${p}`)}
            </Link>
          ))}
        </div>
        {saml ? (
          <dl className="grid gap-2 text-sm">
            <div>
              <dt className="text-muted-foreground">{t("sso.entityIdOwn")}</dt>
              <dd>
                <CopyValue value={view.saml.entity_id} />
              </dd>
            </div>
            <div>
              <dt className="text-muted-foreground">{t("sso.acsUrl")}</dt>
              <dd>
                <CopyValue value={view.saml.acs_url} />
              </dd>
            </div>
            <div>
              <a
                className="underline underline-offset-4"
                download="opngw-saml-metadata.xml"
                href={`data:application/samlmetadata+xml;charset=utf-8,${encodeURIComponent(view.saml.metadata)}`}
              >
                {t("sso.metadataDownload")}
              </a>
            </div>
          </dl>
        ) : (
          <p className="text-sm">
            {t("sso.redirectUri")}: <CopyValue value={view.redirect_uri} />
          </p>
        )}
        <ActionForm
          key={saml ? "saml" : "oidc"}
          action={save}
          submit={idp ? t("common.save") : t("sso.connect")}
          className="grid min-w-0 grid-cols-1 gap-4"
        >
          <input type="hidden" name="protocol" value={saml ? "saml" : "oidc"} />
          <TextField
            name="name"
            label={t("common.name")}
            required
            maxLength={64}
            defaultValue={idp?.name ?? ""}
            placeholder="Entra ID"
          />
          {saml ? (
            <>
              <TextAreaField
                name="saml_metadata"
                label={t("sso.metadata")}
                description={
                  samlConfig ? t("sso.metadataKept") : t("sso.metadataHint")
                }
                required={!samlConfig}
                rows={6}
                spellCheck={false}
                className="field-sizing-fixed min-w-0 font-mono text-xs break-all"
              />
              {samlConfig && (
                <>
                  <TextField
                    name="entity_id"
                    label={t("sso.entityId")}
                    required
                    defaultValue={samlConfig.entity_id}
                  />
                  <TextField
                    name="sso_url"
                    type="url"
                    label={t("sso.ssoUrl")}
                    required
                    defaultValue={samlConfig.sso_url}
                  />
                  <TextAreaField
                    name="certificates"
                    label={t("sso.certificates")}
                    description={view.certificates
                      .map(
                        (c) =>
                          `${c.subject} – ${t("sso.validUntil")} ${date.format(new Date(c.not_after))} – SHA-256 ${c.fingerprint.slice(0, 16)}…`
                      )
                      .join("; ")}
                    required
                    rows={4}
                    spellCheck={false}
                    className="field-sizing-fixed min-w-0 font-mono text-xs break-all"
                    defaultValue={samlConfig.certificates
                      .map(lines)
                      .join("\n\n")}
                  />
                </>
              )}
              <TextField
                name="email_attribute"
                label={t("sso.emailAttribute")}
                description={t("sso.emailAttributeHint")}
                required
                maxLength={256}
                defaultValue={samlConfig?.email_attribute ?? "email"}
              />
              <TextField
                name="name_attribute"
                label={t("sso.nameAttribute")}
                required
                maxLength={256}
                defaultValue={samlConfig?.name_attribute ?? "displayName"}
              />
              {groups && (
                <TextField
                  name="groups_attribute"
                  label={t("sso.groupsAttribute")}
                  required
                  maxLength={256}
                  defaultValue={samlConfig?.groups_attribute ?? "groups"}
                />
              )}
            </>
          ) : (
            <>
              <TextField
                name="issuer"
                type="url"
                label={t("sso.issuer")}
                description={t("sso.issuerHint")}
                required
                defaultValue={oidcConfig?.issuer ?? ""}
                placeholder="https://login.microsoftonline.com/<tenant-id>/v2.0"
              />
              <TextField
                name="client_id"
                label={t("sso.clientId")}
                required
                defaultValue={oidcConfig?.client_id ?? ""}
              />
              <TextField
                name="client_secret"
                type="password"
                autoComplete="new-password"
                label={t("sso.clientSecret")}
                description={
                  idp?.has_secret
                    ? t("sso.secretKept")
                    : t("sso.secretOptional")
                }
              />
              <TextField
                name="scopes"
                label={t("sso.scopes")}
                description={t("sso.scopesHint")}
                defaultValue={
                  oidcConfig?.scopes.join(" ") ?? "openid email profile"
                }
              />
              {groups && (
                <TextField
                  name="groups_claim"
                  label={t("sso.groupsClaim")}
                  description={t("sso.groupsClaimHint")}
                  required
                  maxLength={256}
                  defaultValue={oidcConfig?.groups_claim ?? "groups"}
                />
              )}
            </>
          )}
          {enforceNew && (
            <CheckboxField
              name="enforce_new"
              label={t("sso.enforceNew")}
              defaultChecked={idp?.enforce_new ?? false}
            />
          )}
        </ActionForm>
        {idp && (
          <ActionForm
            action={remove}
            submit={t("sso.disconnect")}
            confirm={t("sso.disconnectConfirm")}
            variant="ghost"
            size="sm"
          />
        )}
      </CardContent>
    </Card>
  )
}
