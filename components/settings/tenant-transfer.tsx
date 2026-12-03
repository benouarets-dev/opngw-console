"use client"

import { DownloadIcon, UploadIcon } from "lucide-react"
import { useRouter } from "next/navigation"
import * as React from "react"

import { SelectField, TextField } from "@/components/page/fields"
import {
  Tooltip,
  TooltipContent,
  TooltipTrigger,
} from "@/components/ui/tooltip"
import { Alert, AlertDescription } from "@/components/ui/alert"
import { Button } from "@/components/ui/button"
import {
  Dialog,
  DialogContent,
  DialogDescription,
  DialogHeader,
  DialogTitle,
  DialogTrigger,
} from "@/components/ui/dialog"
import { useI18n } from "@/lib/i18n/client"

/**
 * Export of a tenant: the form posts to a route handler that streams the archive from the
 * management API, so the browser downloads it without the console holding a copy.
 */
export function TenantExport({
  tenant,
  name,
}: {
  tenant: string
  name: string
}) {
  const { t } = useI18n()
  return (
    <Dialog>
      <Tooltip>
        <TooltipTrigger
          render={
            <DialogTrigger
              render={
                <Button
                  variant="ghost"
                  size="icon-sm"
                  aria-label={t("transfer.export")}
                />
              }
            />
          }
        >
          <DownloadIcon />
        </TooltipTrigger>
        <TooltipContent>{t("transfer.export")}</TooltipContent>
      </Tooltip>
      <DialogContent className="sm:max-w-lg">
        <DialogHeader>
          <DialogTitle>{`${t("transfer.export")}: ${name}`}</DialogTitle>
          <DialogDescription>{t("transfer.exportHint")}</DialogDescription>
        </DialogHeader>
        <form
          method="post"
          action={`/settings/tenants/${encodeURIComponent(tenant)}/export`}
          className="flex flex-col gap-4"
        >
          <TextField
            id={`passphrase-${tenant}`}
            name="passphrase"
            type="password"
            autoComplete="new-password"
            label={t("transfer.passphrase")}
            description={t("transfer.passphraseHint")}
            required
            minLength={12}
            maxLength={1024}
          />
          <Button type="submit">
            <DownloadIcon data-icon="inline-start" />
            {t("transfer.download")}
          </Button>
        </form>
      </DialogContent>
    </Dialog>
  )
}

type Imported = {
  name: string
  slug: string
  data?: { objects: number; backup_files: number }
}

/**
 * Import of a tenant archive into an organization. The file goes to a route handler as the raw
 * request body (archives can be large; a form upload would be read into memory).
 */
export function TenantImport({
  organizations,
}: {
  organizations: { id: string; name: string }[]
}) {
  const { t } = useI18n()
  const router = useRouter()
  const [pending, setPending] = React.useState(false)
  const [error, setError] = React.useState<string | null>(null)
  const [imported, setImported] = React.useState<Imported | null>(null)

  async function submit(event: React.FormEvent<HTMLFormElement>) {
    event.preventDefault()
    const form = new FormData(event.currentTarget)
    const archive = form.get("archive")
    if (!(archive instanceof File)) return
    const query = new URLSearchParams({ org: String(form.get("org") ?? "") })
    for (const key of ["name", "slug"]) {
      const value = String(form.get(key) ?? "").trim()
      if (value) query.set(key, value)
    }
    setPending(true)
    setError(null)
    setImported(null)
    try {
      const response = await fetch(`/settings/tenants/import?${query}`, {
        method: "POST",
        headers: {
          "content-type": "application/octet-stream",
          // Percent-encoded: header values cannot carry every character of a passphrase. Not
          // `x-opngw-…`: the gateway in front of the console drops client headers of that prefix.
          "x-transfer-passphrase": encodeURIComponent(
            String(form.get("passphrase") ?? "")
          ),
        },
        body: archive,
      })
      const data = await response.json().catch(() => null)
      if (!response.ok) {
        setError(data?.message ?? response.statusText)
        return
      }
      setImported(data)
      router.refresh()
    } catch {
      setError(t("transfer.failed"))
    } finally {
      setPending(false)
    }
  }

  return (
    <Dialog>
      <DialogTrigger render={<Button variant="outline" />}>
        <UploadIcon data-icon="inline-start" />
        {t("transfer.import")}
      </DialogTrigger>
      <DialogContent className="sm:max-w-lg">
        <DialogHeader>
          <DialogTitle>{t("transfer.import")}</DialogTitle>
          <DialogDescription>{t("transfer.importHint")}</DialogDescription>
        </DialogHeader>
        <form onSubmit={submit} className="flex flex-col gap-4">
          <SelectField
            id="import-org"
            name="org"
            label={t("settings.organization")}
            required
          >
            {organizations.map((o) => (
              <option key={o.id} value={o.id}>
                {o.name}
              </option>
            ))}
          </SelectField>
          <TextField
            id="import-archive"
            name="archive"
            type="file"
            accept=".opngw-tenant"
            label={t("transfer.archive")}
            required
          />
          <TextField
            id="import-passphrase"
            name="passphrase"
            type="password"
            autoComplete="off"
            label={t("transfer.passphrase")}
            required
            minLength={12}
            maxLength={1024}
          />
          <TextField
            id="import-name"
            name="name"
            label={t("common.name")}
            description={t("transfer.nameHint")}
            maxLength={100}
          />
          <TextField
            id="import-slug"
            name="slug"
            label={t("settings.slug")}
            description={t("transfer.slugHint")}
            pattern="[a-z0-9-]{1,63}"
          />
          {error && (
            <Alert variant="destructive">
              <AlertDescription>{error}</AlertDescription>
            </Alert>
          )}
          {imported && (
            <Alert>
              <AlertDescription>
                {t("transfer.imported", {
                  name: imported.name,
                  objects: imported.data?.objects ?? 0,
                  backups: imported.data?.backup_files ?? 0,
                })}
              </AlertDescription>
            </Alert>
          )}
          <Button type="submit" disabled={pending}>
            <UploadIcon data-icon="inline-start" />
            {pending ? t("transfer.importing") : t("transfer.submit")}
          </Button>
        </form>
      </DialogContent>
    </Dialog>
  )
}
