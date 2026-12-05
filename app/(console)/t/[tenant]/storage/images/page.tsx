import { PageHeader } from "@/components/opngw/page-header"
import { SectionCard } from "@/components/opngw/section-card"
import { Code } from "@/components/opngw/code"
import { Button } from "@/components/ui/button"
import {
  Field,
  FieldDescription,
  FieldGroup,
  FieldLabel,
} from "@/components/ui/field"
import { Input } from "@/components/ui/input"
import { NativeSelect, NativeSelectOption } from "@/components/ui/native-select"
import { getT } from "@/lib/i18n/server"
import { oneOf } from "@/lib/list"
import { getTenant } from "@/lib/session"

const FITS = [
  "scale-down",
  "contain",
  "cover",
  "crop",
  "pad",
  "squeeze",
] as const
const FORMATS = ["auto", "avif", "webp", "jpeg", "png", "json"] as const

/** A whole number in a range, or nothing. */
function bounded(value: string | undefined, max: number): number | undefined {
  const n = Number(value)
  return Number.isInteger(n) && n >= 1 && n <= max ? n : undefined
}

/**
 * URL transformations of applications with an `images` resource (ADR-0131 §3): a builder for
 * `/cdn-cgi/image/<options>/<source>` URLs with a preview. The form is a plain GET, so the page
 * stays a Server Component.
 */
export default async function ImagesPage({
  params,
  searchParams,
}: {
  params: Promise<{ tenant: string }>
  searchParams: Promise<{
    host?: string
    source?: string
    width?: string
    height?: string
    fit?: string
    format?: string
    quality?: string
  }>
}) {
  const [{ tenant }, query] = await Promise.all([params, searchParams])
  await getTenant(tenant)
  const t = await getT()
  const host = (query.host ?? "").trim().toLowerCase()
  const validHost = /^[a-z0-9.-]+$/.test(host) ? host : ""
  const source = (query.source ?? "").trim()
  const width = bounded(query.width, 12000)
  const height = bounded(query.height, 12000)
  const quality = bounded(query.quality, 100)
  const fit = oneOf(FITS, query.fit)
  const format = oneOf(FORMATS, query.format) ?? "auto"
  const options = [
    width && `width=${width}`,
    height && `height=${height}`,
    fit && `fit=${fit}`,
    `format=${format}`,
    quality && `quality=${quality}`,
  ]
    .filter(Boolean)
    .join(",")
  const path = source
    ? `/cdn-cgi/image/${options}/${source.replace(/^\/+/, "")}`
    : ""
  const url = path && validHost ? `https://${validHost}${path}` : path

  return (
    <div className="flex flex-col gap-6">
      <PageHeader title={t("images.title")} description={t("images.hint")} />
      <SectionCard
        title={t("images.builder")}
        description={t("images.builderHint")}
      >
        <form method="get" className="flex flex-col gap-4">
          <FieldGroup className="grid gap-4 sm:grid-cols-2">
            <Field>
              <FieldLabel htmlFor="host">{t("images.host")}</FieldLabel>
              <Input
                id="host"
                name="host"
                defaultValue={host}
                placeholder="app.example.com"
              />
            </Field>
            <Field>
              <FieldLabel htmlFor="source">{t("images.source")}</FieldLabel>
              <Input
                id="source"
                name="source"
                defaultValue={source}
                placeholder="/uploads/hero.jpg"
                required
              />
              <FieldDescription>{t("images.sourceHint")}</FieldDescription>
            </Field>
            <Field>
              <FieldLabel htmlFor="width">{t("images.width")}</FieldLabel>
              <Input
                id="width"
                name="width"
                type="number"
                min={1}
                max={12000}
                defaultValue={width}
              />
            </Field>
            <Field>
              <FieldLabel htmlFor="height">{t("images.height")}</FieldLabel>
              <Input
                id="height"
                name="height"
                type="number"
                min={1}
                max={12000}
                defaultValue={height}
              />
            </Field>
            <Field>
              <FieldLabel htmlFor="fit">{t("images.fit")}</FieldLabel>
              <NativeSelect id="fit" name="fit" defaultValue={fit ?? ""}>
                <NativeSelectOption value="">scale-down</NativeSelectOption>
                {FITS.filter((f) => f !== "scale-down").map((f) => (
                  <NativeSelectOption key={f} value={f}>
                    {f}
                  </NativeSelectOption>
                ))}
              </NativeSelect>
            </Field>
            <Field>
              <FieldLabel htmlFor="format">{t("images.format")}</FieldLabel>
              <NativeSelect id="format" name="format" defaultValue={format}>
                {FORMATS.map((f) => (
                  <NativeSelectOption key={f} value={f}>
                    {f}
                  </NativeSelectOption>
                ))}
              </NativeSelect>
            </Field>
            <Field>
              <FieldLabel htmlFor="quality">{t("images.quality")}</FieldLabel>
              <Input
                id="quality"
                name="quality"
                type="number"
                min={1}
                max={100}
                defaultValue={quality}
                placeholder="85"
              />
            </Field>
          </FieldGroup>
          <div>
            <Button type="submit">{t("images.build")}</Button>
          </div>
        </form>
      </SectionCard>
      {url ? (
        <SectionCard title={t("images.result")}>
          <div className="flex flex-col gap-4">
            <Code value={url} wrap />
            {validHost && format !== "json" ? (
              // A plain <img>: the gateway transforms it; Next's image optimizer must not.
              // eslint-disable-next-line @next/next/no-img-element
              <img
                src={url}
                alt={t("images.preview")}
                className="max-h-96 w-fit rounded-md border"
              />
            ) : null}
          </div>
        </SectionCard>
      ) : null}
    </div>
  )
}
