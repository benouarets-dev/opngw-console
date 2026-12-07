"use client"

import { CircleCheckIcon, QrCodeIcon, ShieldXIcon } from "lucide-react"
import { useRouter } from "next/navigation"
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
  | { ok: true; id: string; url: string; qr: string; expiresAt: string }
  | { ok: false; error: string }

interface PairingStatus {
  status: "waiting" | "scanned" | "active" | "rejected" | "expired"
  number: number | null
  device_name: string | null
  expires_at: string
}

const FINAL = new Set(["active", "rejected", "expired"])

/**
 * Follows a pairing every two seconds while the dialog shows it; stops at a final status. The
 * polling lives as long as the subscription (no effect).
 */
function pairingStore(
  id: string,
  status: (id: string) => Promise<PairingStatus | null>,
  done: () => void
) {
  let snapshot: PairingStatus | null = null
  return {
    get: () => snapshot,
    subscribe(notify: () => void) {
      let stopped = false
      let timer: number | undefined
      const tick = async () => {
        const next = await status(id)
        if (stopped) return
        if (next) {
          snapshot = next
          notify()
          if (FINAL.has(next.status)) {
            done()
            return
          }
        }
        timer = window.setTimeout(tick, 2000)
      }
      timer = window.setTimeout(tick, 2000)
      return () => {
        stopped = true
        window.clearTimeout(timer)
      }
    },
  }
}

const NO_STATUS = () => null

/**
 * "Connect the opngw app" or "Connect Authenticator": asks for a one-time pairing code and shows
 * it as a QR code the phone scans; after the scan the person picks the shown number in the app
 * (opngw ADR-0163 §2 and addendum "confirmed pairing"). Valid for five minutes and once.
 */
export function AppPairing({
  client,
  create,
  status,
}: {
  client: Client
  create: (client: Client) => Promise<Pairing>
  status: (id: string) => Promise<PairingStatus | null>
}) {
  const { t } = useI18n()
  const router = useRouter()
  const [pairing, setPairing] = React.useState<Pairing | null>(null)
  const [pending, startTransition] = React.useTransition()
  const name =
    client === "app" ? t("pairing.appName") : t("pairing.authenticatorName")
  const id = pairing?.ok ? pairing.id : null
  const store = React.useMemo(
    () => (id ? pairingStore(id, status, () => router.refresh()) : null),
    [id, status, router]
  )
  const noop = React.useCallback(() => () => {}, [])
  const current = React.useSyncExternalStore(
    store?.subscribe ?? noop,
    store?.get ?? NO_STATUS,
    NO_STATUS
  )
  const open = () =>
    startTransition(async () => {
      setPairing(await create(client))
    })
  const state = current?.status ?? "waiting"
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
              {state === "waiting"
                ? t("pairing.dialogBody", { app: name })
                : (current?.device_name ?? name)}
            </DialogDescription>
          </DialogHeader>
          {!pairing?.ok ? (
            <p className="text-sm text-destructive">{pairing?.error}</p>
          ) : state === "waiting" ? (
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
          ) : state === "scanned" ? (
            <div
              className="flex flex-col items-center gap-3 text-center"
              aria-live="polite"
            >
              <p className="text-sm text-muted-foreground">
                {t("pairing.confirmHint", { app: name })}
              </p>
              <output
                aria-label={t("pairing.numberLabel")}
                className="font-mono text-6xl font-semibold tracking-tight tabular-nums"
              >
                {current?.number}
              </output>
            </div>
          ) : state === "active" ? (
            <p
              className="flex items-center justify-center gap-2 text-sm"
              aria-live="polite"
            >
              <CircleCheckIcon className="size-4 text-primary" />
              {t("pairing.connected", { app: name })}
            </p>
          ) : (
            <div
              className="flex flex-col items-center gap-3 text-center"
              aria-live="polite"
            >
              <p className="flex items-center gap-2 text-sm text-destructive">
                <ShieldXIcon className="size-4" />
                {state === "rejected"
                  ? t("pairing.rejected")
                  : t("pairing.expired")}
              </p>
              <Button
                variant="outline"
                size="sm"
                onClick={open}
                disabled={pending}
              >
                {t("pairing.newCode")}
              </Button>
            </div>
          )}
        </DialogContent>
      </Dialog>
    </>
  )
}
