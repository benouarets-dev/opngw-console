"use client"

import { QrCodeIcon } from "lucide-react"
import * as React from "react"

import { Button } from "@/components/ui/button"
import {
  Dialog,
  DialogContent,
  DialogDescription,
  DialogHeader,
  DialogTitle,
} from "@/components/ui/dialog"
import { useI18n } from "@/lib/i18n/client"

type Client = "app" | "authenticator"

type Pairing =
  | { ok: true; url: string; qr: string; expiresAt: string }
  | { ok: false; error: string }

/**
 * "Connect the opngw app" or "Connect Authenticator": asks for a one-time pairing code and shows
 * it as a QR code the phone scans (opngw ADR-0163 §2). Valid for five minutes and once.
 */
export function AppPairing({
  client,
  create,
}: {
  client: Client
  create: (client: Client) => Promise<Pairing>
}) {
  const { t } = useI18n()
  const [pairing, setPairing] = React.useState<Pairing | null>(null)
  const [pending, startTransition] = React.useTransition()
  const name =
    client === "app" ? t("pairing.appName") : t("pairing.authenticatorName")
  const open = () =>
    startTransition(async () => {
      setPairing(await create(client))
    })
  return (
    <>
      <Button variant="outline" onClick={open} disabled={pending}>
        <QrCodeIcon />
        {client === "app"
          ? t("pairing.connectApp")
          : t("pairing.connectAuthenticator")}
      </Button>
      <Dialog
        open={pairing !== null}
        onOpenChange={(next) => {
          if (!next) setPairing(null)
        }}
      >
        <DialogContent className="sm:max-w-sm">
          <DialogHeader>
            <DialogTitle>{t("pairing.dialogTitle", { app: name })}</DialogTitle>
            <DialogDescription>
              {t("pairing.dialogBody", { app: name })}
            </DialogDescription>
          </DialogHeader>
          {pairing?.ok ? (
            <div className="flex flex-col items-center gap-3">
              {/* eslint-disable-next-line @next/next/no-img-element -- a data URL, nothing to optimize */}
              <img
                src={pairing.qr}
                alt={pairing.url}
                width={224}
                height={224}
                className="rounded-md bg-white p-2"
              />
              <p className="text-center text-xs text-muted-foreground">
                {t("pairing.validFor")}
              </p>
              <Button
                variant="ghost"
                size="sm"
                onClick={open}
                disabled={pending}
              >
                {t("pairing.newCode")}
              </Button>
            </div>
          ) : (
            <p className="text-sm text-destructive">{pairing?.error}</p>
          )}
        </DialogContent>
      </Dialog>
    </>
  )
}
