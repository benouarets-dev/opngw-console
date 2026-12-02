import { ActionForm } from "@/components/action-form"
import {
  CheckboxField,
  SelectField,
  TextAreaField,
  TextField,
} from "@/components/field"
import {
  Card,
  CardContent,
  CardDescription,
  CardHeader,
} from "@/components/ui/card"
import { getT } from "@/lib/i18n/server"
import type { Branding, FormState } from "@/lib/types"

const COLORS = [
  ["primary", "#1a73e8"],
  ["primary_dark", "#8ab4f8"],
  ["background", "#f5f5f5"],
  ["background_dark", "#171717"],
] as const
const PICTURES = ["logo", "logo_dark", "background", "favicon"] as const
const LINKS = ["imprint", "privacy", "terms", "support"] as const
const LANGUAGES = [
  ["de", "Deutsch"],
  ["en", "English"],
] as const

/** Look of the sign-in pages: settings and pictures only, no code. */
export async function BrandingForm({
  branding,
  assets,
  action,
  inherit,
}: {
  branding: Branding
  /** Kinds of the pictures there are. */
  assets: string[]
  action: (state: FormState, formData: FormData) => Promise<FormState>
  /** For an application: what is not set comes from the directory. */
  inherit?: boolean
}) {
  const t = await getT()
  return (
    <ActionForm
      action={action}
      submit={t("brand.save")}
      className="flex flex-col gap-5"
    >
      {inherit && (
        <p className="text-sm text-muted-foreground">{t("brand.inherit")}</p>
      )}
      <div className="grid items-start gap-4 xl:grid-cols-2">
        <div className="grid min-w-0 gap-4">
          <BrandingSection title={t("brand.general")}>
            <div className="grid gap-4 @lg:grid-cols-2">
              <TextField
                name="title"
                fieldClassName="min-w-0"
                label={t("brand.name")}
                hint={t("brand.nameHint")}
                maxLength={60}
                defaultValue={branding.title ?? ""}
              />
              <SelectField
                name="layout"
                label={t("brand.layout")}
                defaultValue={branding.layout ?? ""}
              >
                <option value="">{t("brand.default")}</option>
                <option value="center">{t("brand.layout.center")}</option>
                <option value="left">{t("brand.layout.left")}</option>
                <option value="right">{t("brand.layout.right")}</option>
              </SelectField>
              <SelectField
                name="theme"
                label={t("brand.theme")}
                defaultValue={branding.theme ?? ""}
              >
                <option value="">{t("brand.default")}</option>
                <option value="system">{t("brand.theme.system")}</option>
                <option value="light">{t("brand.theme.light")}</option>
                <option value="dark">{t("brand.theme.dark")}</option>
              </SelectField>
              <TextField
                name="radius"
                fieldClassName="min-w-0"
                type="number"
                min={0}
                max={32}
                label={t("brand.radius")}
                defaultValue={branding.radius ?? ""}
              />
            </div>
          </BrandingSection>
          <BrandingSection
            title={t("brand.colors")}
            description={t("brand.colorsHint")}
          >
            <div className="grid gap-4 @lg:grid-cols-2">
              {COLORS.map(([name, fallback]) => (
                <div key={name} className="grid gap-2 rounded-md border p-3">
                  <TextField
                    name={name}
                    type="color"
                    label={t(`brand.color.${name}`)}
                    className="h-9 w-full p-1"
                    fieldClassName="min-w-0"
                    defaultValue={branding[name] ?? fallback}
                  />
                  <CheckboxField
                    name={`${name}_on`}
                    label={t("brand.use")}
                    defaultChecked={branding[name] !== undefined}
                  />
                </div>
              ))}
            </div>
          </BrandingSection>
          <BrandingSection
            title={t("brand.pictures")}
            description={t("brand.picturesHint")}
          >
            <div className="grid gap-4 @lg:grid-cols-2">
              {PICTURES.map((kind) => (
                <div
                  key={kind}
                  className="min-w-0 space-y-2 rounded-md border p-3"
                >
                  <TextField
                    id={`file-${kind}`}
                    name={`${kind}_file`}
                    type="file"
                    fieldClassName="min-w-0"
                    accept="image/png,image/jpeg,image/webp,image/x-icon"
                    label={t(`brand.picture.${kind}`)}
                    hint={
                      assets.includes(kind) ? t("brand.pictureSet") : undefined
                    }
                  />
                  {assets.includes(kind) && (
                    <CheckboxField
                      name={`${kind}_remove`}
                      label={t("brand.pictureRemove")}
                    />
                  )}
                </div>
              ))}
            </div>
          </BrandingSection>
        </div>
        <div className="grid min-w-0 gap-4">
          <BrandingSection
            title={t("brand.texts")}
            description={t("brand.textsHint")}
          >
            <div className="grid gap-4 @lg:grid-cols-2">
              {LANGUAGES.map(([code, label]) => (
                <fieldset
                  key={code}
                  className="grid min-w-0 gap-3 rounded-md border p-3"
                >
                  <legend className="px-1 text-sm font-medium">{label}</legend>
                  <TextField
                    name={`heading_${code}`}
                    label={t("brand.heading")}
                    fieldClassName="min-w-0"
                    maxLength={80}
                    defaultValue={branding.texts?.[code]?.heading ?? ""}
                  />
                  <TextAreaField
                    name={`text_${code}`}
                    label={t("brand.text")}
                    maxLength={300}
                    rows={3}
                    defaultValue={branding.texts?.[code]?.text ?? ""}
                  />
                </fieldset>
              ))}
            </div>
          </BrandingSection>
          <BrandingSection title={t("brand.links")}>
            <div className="grid gap-4 @lg:grid-cols-2">
              {LINKS.map((name) => (
                <TextField
                  key={name}
                  name={name}
                  fieldClassName="min-w-0"
                  type="url"
                  label={t(`brand.link.${name}`)}
                  placeholder="https://"
                  defaultValue={branding.links?.[name] ?? ""}
                />
              ))}
            </div>
          </BrandingSection>
        </div>
      </div>
    </ActionForm>
  )
}

function BrandingSection({
  title,
  description,
  children,
}: {
  title: string
  description?: string
  children: React.ReactNode
}) {
  return (
    <Card>
      <CardHeader>
        <h3 className="text-sm font-semibold">{title}</h3>
        {description && <CardDescription>{description}</CardDescription>}
      </CardHeader>
      <CardContent className="@container">{children}</CardContent>
    </Card>
  )
}
