"use client"

import * as React from "react"
import {
  ArrowLeftIcon,
  ArrowRightIcon,
  CircleAlertIcon,
  ClockIcon,
  EllipsisIcon,
  EyeIcon,
  GlobeIcon,
  LoaderCircleIcon,
  MaximizeIcon,
  MinimizeIcon,
  MonitorIcon,
  MousePointerClickIcon,
  PlusIcon,
  RotateCwIcon,
  SmartphoneIcon,
  TabletIcon,
  UnplugIcon,
  XIcon,
} from "lucide-react"

import {
  createLiveViewStore,
  fitRect,
  LIVE_VIEW_DEVICES,
  mapPoint,
  modifiersOf,
  normalizeLiveViewUrl,
  visibleTargets,
  type LiveViewDevice,
  type LiveViewEndReason,
  type LiveViewErrorCode,
  type LiveViewFailure,
  type LiveViewMode,
  type LiveViewMouseButton,
  type LiveViewSnapshot,
  type LiveViewStore,
  type LiveViewTouchPoint,
  type LiveViewTransport,
} from "@/components/opngw/browser-live-view-client"
import { Badge } from "@/components/ui/badge"
import { Button } from "@/components/ui/button"
import {
  DropdownMenu,
  DropdownMenuContent,
  DropdownMenuGroup,
  DropdownMenuItem,
  DropdownMenuLabel,
  DropdownMenuRadioGroup,
  DropdownMenuRadioItem,
  DropdownMenuSeparator,
  DropdownMenuTrigger,
} from "@/components/ui/dropdown-menu"
import { Input } from "@/components/ui/input"
import {
  Tooltip,
  TooltipContent,
  TooltipTrigger,
} from "@/components/ui/tooltip"
import { cn } from "@/lib/utils"

export * from "@/components/opngw/browser-live-view-client"

export const BROWSER_LIVE_VIEW_LABELS = {
  region: "Remote browser",
  liveViewOf: (title: string) => `Live view of ${title}`,
  roleDescription: "remote browser",
  untitled: "Untitled page",
  tabs: "Tabs",
  newTab: "New tab",
  closeTab: (title: string) => `Close ${title}`,
  back: "Back",
  forward: "Forward",
  reload: "Reload",
  stop: "Stop loading",
  address: "Address",
  addressPlaceholder: "Enter a URL",
  invalidUrl: "Enter an http or https address",
  device: "Device",
  devices: {
    desktop: "Desktop · 1280×800",
    tablet: "Tablet · 820×1180",
    phone: "Phone · 390×844",
  } satisfies Record<LiveViewDevice, string>,
  fullscreen: "Full screen",
  exitFullscreen: "Exit full screen",
  more: "More",
  viewOnly: "View only",
  interactive: "Interactive · actions are audited",
  connecting: "Connecting…",
  live: "Live",
  reconnecting: (seconds: number, attempt: number, max: number) =>
    seconds > 0
      ? `Reconnecting in ${seconds} s · attempt ${attempt} of ${max}`
      : `Reconnecting · attempt ${attempt} of ${max}`,
  reconnectingStatus: (attempt: number, max: number) =>
    `Connection lost. Reconnecting, attempt ${attempt} of ${max}.`,
  stale: "No new frames",
  staleHint:
    "Nothing changed for 5 s. The page may be idle: Chromium sends frames only on change.",
  ended: "Session ended",
  reasons: {
    NormalClosure: "The session was closed.",
    BrowserIdle: "The browser was idle and stopped.",
    BrowserCrashed: "The browser crashed.",
    SessionEvicted: "The session was evicted.",
    TargetClosed: "The tab was closed.",
    Expired: "The session expired.",
    SessionGone: "The session or tab no longer exists.",
  } satisfies Record<LiveViewEndReason, string>,
  failed: {
    unauthorized: "Not signed in",
    forbidden: "No permission",
    expired: "Link expired",
    rejected: "Connection refused",
    unreachable: "Couldn't connect",
  } satisfies Record<LiveViewFailure, string>,
  failedHint: {
    unauthorized: "Sign in again, then reopen the Live View.",
    forbidden:
      "Watching needs read access to the environment (config:read); taking control needs config:deploy.",
    expired:
      "This Live View link is expired or invalid: links must be opened within 5 minutes. Get a new one from the session.",
    rejected:
      "The server refused the viewer: at most 4 viewers per session, and input is limited.",
    unreachable: "The session could not be reached.",
  } satisfies Record<LiveViewFailure, string>,
  retry: "Try again",
  errors: {
    read_only: "View only: input is not sent",
    invalid: "The browser rejected that action",
    target_not_found: "That tab no longer exists",
    rate_limited: "Too much input: slow down",
  } satisfies Record<LiveViewErrorCode, string>,
  dismiss: "Dismiss",
  focusHint: "Esc twice to release the keyboard",
  focusTooltip:
    "Click to send mouse and keys to the page. Tab goes to the page too; press Esc twice to release the keyboard.",
  captured: "Keyboard captured. Press Escape twice to release it.",
  released: "Keyboard released.",
}

export type BrowserLiveViewLabels = typeof BROWSER_LIVE_VIEW_LABELS

/** What `onError` receives: a server `error` (the stream stays open) or a final failure. */
export type BrowserLiveViewError =
  | { code: LiveViewErrorCode; message: string }
  | { code: "failed"; failure: LiveViewFailure; message: string }

export interface BrowserLiveViewProps {
  /** The WebSocket URL: the console's `…/browser/sessions/{id}/live?…` or a signed `/browser/live/<token>`. */
  url: string
  /** Must match the URL's mode; the server's `hello` wins when it says `view`. */
  mode: LiveViewMode
  /** The `closed` reason, or `SessionGone` when the session or target no longer exists (4404). */
  onEnded?: (reason: LiveViewEndReason) => void
  onError?: (error: BrowserLiveViewError) => void
  className?: string
  /** JPEG quality asked for in `configure` (1–100, default 60). */
  quality?: number
  /** Default true. */
  showToolbar?: boolean
  /** "auto" (the page's aspect, default), "fill" (the parent's height) or a ratio. */
  aspect?: "auto" | "fill" | number
  /** Shown with the "Session ended" state, e.g. a link back to the sessions list. */
  endedAction?: React.ReactNode
  labels?: Partial<BrowserLiveViewLabels>
  /** Opens the socket; default `new WebSocket(url)`. For tests and demos. */
  transport?: LiveViewTransport
}

const DEVICE_ICONS = {
  desktop: MonitorIcon,
  tablet: TabletIcon,
  phone: SmartphoneIcon,
} satisfies Record<LiveViewDevice, React.ComponentType>

const BUTTON_NAMES: Record<number, LiveViewMouseButton> = {
  0: "left",
  1: "middle",
  2: "right",
}

function pressedButton(buttons: number): LiveViewMouseButton {
  if (buttons & 1) return "left"
  if (buttons & 2) return "right"
  if (buttons & 4) return "middle"
  return "none"
}

function subscribeFullscreen(callback: () => void) {
  document.addEventListener("fullscreenchange", callback)
  return () => document.removeEventListener("fullscreenchange", callback)
}

/**
 * Live View of a Browser Run session (opngw ADR-0130): the screencast of a headless Chromium
 * over a WebSocket, drawn on a canvas, with tabs, page controls and, in interactive mode, mouse,
 * touch and keyboard input. Auth travels with the URL (session cookie or signed token).
 */
export function BrowserLiveView({
  url,
  mode,
  onEnded,
  onError,
  className,
  quality,
  showToolbar = true,
  aspect = "auto",
  endedAction,
  labels: custom,
  transport,
}: BrowserLiveViewProps) {
  const labels = { ...BROWSER_LIVE_VIEW_LABELS, ...custom }
  const store = React.useMemo(
    () => createLiveViewStore(url, { transport, quality }),
    [url, transport, quality]
  )
  const snap = React.useSyncExternalStore(
    store.subscribe,
    store.getSnapshot,
    store.getServerSnapshot
  )
  const interactive = mode === "interactive" && snap.mode !== "view"
  const id = React.useId()
  const [root, setRoot] = React.useState<HTMLDivElement | null>(null)
  const [focused, setFocused] = React.useState(false)
  const [keyboardNote, setKeyboardNote] = React.useState("")
  const [device, setDevice] = React.useState<LiveViewDevice | null>(null)
  const fullscreenElement = React.useSyncExternalStore(
    subscribeFullscreen,
    () => document.fullscreenElement,
    () => null
  )
  const fullscreen = !!root && fullscreenElement === root

  // Events to the props; re-subscribed when the handlers change (no socket restart).
  const rootRef = React.useCallback(
    (el: HTMLDivElement | null) => {
      setRoot(el)
      if (!el) return
      const offs = [
        store.on("ended", (reason) => onEnded?.(reason)),
        store.on("error", (error) => onError?.(error)),
        store.on("failed", (failure) =>
          onError?.({ code: "failed", failure, message: failure })
        ),
      ]
      return () => offs.forEach((off) => off())
    },
    [store, onEnded, onError]
  )

  // The canvas: draws frames, reports its size (configure) and runs the connection.
  const canvasRef = React.useCallback(
    (canvas: HTMLCanvasElement | null) => {
      if (!canvas) return
      const ctx = canvas.getContext("2d")
      const paint = (
        image: CanvasImageSource & { width: number; height: number }
      ) => {
        if (!ctx) return
        const dpr = window.devicePixelRatio || 1
        const width = Math.max(1, Math.round(canvas.clientWidth * dpr))
        const height = Math.max(1, Math.round(canvas.clientHeight * dpr))
        if (canvas.width !== width) canvas.width = width
        if (canvas.height !== height) canvas.height = height
        ctx.clearRect(0, 0, width, height)
        const rect = fitRect({ width, height }, image)
        ctx.imageSmoothingQuality = "high"
        ctx.drawImage(image, rect.x, rect.y, rect.width, rect.height)
      }
      store.setRenderer(paint)
      const observer = new ResizeObserver(([entry]) => {
        const dpr = window.devicePixelRatio || 1
        const box = entry.devicePixelContentBoxSize?.[0]
        const width = box
          ? box.inlineSize
          : Math.round(entry.contentRect.width * dpr)
        const height = box
          ? box.blockSize
          : Math.round(entry.contentRect.height * dpr)
        if (width > 0 && height > 0) store.setViewport(width, height)
        const image = store.image()
        if (image) paint(image)
      })
      observer.observe(canvas)
      store.start()
      return () => {
        observer.disconnect()
        store.setRenderer(null)
        store.stop()
      }
    },
    [store]
  )

  // Input: attached only in interactive mode (none at all in view mode).
  const inputRef = React.useCallback(
    (el: HTMLDivElement | null) => {
      if (!el || !interactive) return
      const canvas = el.querySelector<HTMLCanvasElement>(
        "canvas[data-slot=browser-live-view-canvas]"
      )
      if (!canvas) return
      return attachInput(canvas, store, (note) => setKeyboardNote(note), {
        released: labels.released,
      })
    },
    [store, interactive, labels.released]
  )

  const targets = visibleTargets(snap.targets)
  const page = snap.page
  const title = page?.title || page?.url || labels.untitled
  const frame = snap.frame
  const dimmed =
    snap.state === "reconnecting" ||
    (snap.state === "connecting" && !!frame) ||
    snap.state === "ended" ||
    snap.state === "failed"
  const fill = fullscreen || aspect === "fill"
  const ratio =
    typeof aspect === "number"
      ? aspect
      : frame
        ? frame.width / frame.height
        : 1280 / 800

  const statusText =
    snap.state === "connecting"
      ? labels.connecting
      : snap.state === "live"
        ? labels.live
        : snap.state === "reconnecting"
          ? labels.reconnectingStatus(snap.attempt, snap.maxAttempts)
          : snap.state === "ended"
            ? `${labels.ended}. ${snap.reason ? labels.reasons[snap.reason] : ""}`
            : snap.failure
              ? labels.failed[snap.failure]
              : ""

  const selectTab = (targetId: string) => store.selectTarget(targetId)
  const toggleFullscreen = () => {
    if (fullscreen) void document.exitFullscreen?.()
    else void root?.requestFullscreen?.()
  }
  const chooseDevice = (value: LiveViewDevice) => {
    setDevice(value)
    store.send({ type: "resize", ...LIVE_VIEW_DEVICES[value] })
  }
  const live = snap.state === "live"

  return (
    <div
      ref={rootRef}
      role="region"
      aria-label={labels.region}
      data-slot="browser-live-view"
      data-state={snap.state}
      data-mode={interactive ? "interactive" : "view"}
      className={cn(
        "@container/liveview flex min-w-0 flex-col overflow-hidden rounded-xl border bg-card text-card-foreground",
        fill && "h-full",
        fullscreen && "rounded-none border-0",
        className
      )}
    >
      {showToolbar && (
        <div data-slot="browser-live-view-toolbar" className="border-b">
          <div className="flex items-end gap-2 bg-muted/50 px-2 pt-2">
            <div
              role="tablist"
              aria-label={labels.tabs}
              className="flex min-w-0 flex-1 [scrollbar-width:none] items-end gap-1 overflow-x-auto"
            >
              {targets.map((t, i) => {
                const selected = t.targetId === snap.targetId
                const tabTitle =
                  (selected ? page?.title : undefined) ||
                  t.title ||
                  t.url ||
                  labels.untitled
                return (
                  <div
                    key={t.targetId}
                    className={cn(
                      "flex h-8 max-w-48 min-w-0 shrink-0 items-center gap-0.5 rounded-t-lg border border-b-0 pr-1 pl-2 text-xs",
                      selected
                        ? "border-border bg-card text-foreground"
                        : "border-transparent text-muted-foreground hover:bg-card/60"
                    )}
                  >
                    <button
                      type="button"
                      role="tab"
                      id={`${id}-tab-${i}`}
                      aria-selected={selected}
                      aria-controls={`${id}-panel`}
                      tabIndex={selected ? 0 : -1}
                      title={t.url}
                      onClick={() => selectTab(t.targetId)}
                      onKeyDown={(e) => {
                        const next =
                          e.key === "ArrowRight"
                            ? i + 1
                            : e.key === "ArrowLeft"
                              ? i - 1
                              : e.key === "Home"
                                ? 0
                                : e.key === "End"
                                  ? targets.length - 1
                                  : null
                        if (next === null) return
                        e.preventDefault()
                        const n = (next + targets.length) % targets.length
                        selectTab(targets[n].targetId)
                        document.getElementById(`${id}-tab-${n}`)?.focus()
                      }}
                      className="flex min-w-0 flex-1 items-center gap-1.5 rounded-md py-1 pr-1 outline-none focus-visible:ring-2 focus-visible:ring-ring/50"
                    >
                      {selected && page?.loading ? (
                        <LoaderCircleIcon
                          aria-hidden
                          className="size-3.5 shrink-0 motion-safe:animate-spin"
                        />
                      ) : (
                        <GlobeIcon aria-hidden className="size-3.5 shrink-0" />
                      )}
                      <span className="truncate">{tabTitle}</span>
                    </button>
                    {interactive && (
                      <button
                        type="button"
                        aria-label={labels.closeTab(tabTitle)}
                        disabled={!live}
                        onClick={() =>
                          store.send({
                            type: "closeTarget",
                            targetId: t.targetId,
                          })
                        }
                        className="grid size-5 shrink-0 place-items-center rounded-md text-muted-foreground outline-none hover:bg-muted hover:text-foreground focus-visible:ring-2 focus-visible:ring-ring/50 disabled:opacity-50"
                      >
                        <XIcon aria-hidden className="size-3" />
                      </button>
                    )}
                  </div>
                )
              })}
              {interactive && (
                <ToolbarButton
                  label={labels.newTab}
                  disabled={!live}
                  onClick={() => store.send({ type: "newTarget" })}
                  className="mb-0.5"
                >
                  <PlusIcon />
                </ToolbarButton>
              )}
            </div>
            <ModeBadge
              interactive={interactive}
              labels={labels}
              className="mb-2 hidden @xl/liveview:inline-flex"
            />
          </div>
          <div className="flex items-center gap-1 p-1.5">
            {interactive ? (
              <>
                <ToolbarButton
                  label={labels.back}
                  disabled={!live || !page?.canGoBack}
                  onClick={() => store.send({ type: "back" })}
                >
                  <ArrowLeftIcon />
                </ToolbarButton>
                <ToolbarButton
                  label={labels.forward}
                  disabled={!live || !page?.canGoForward}
                  onClick={() => store.send({ type: "forward" })}
                  className="hidden @lg/liveview:inline-flex"
                >
                  <ArrowRightIcon />
                </ToolbarButton>
                {page?.loading ? (
                  <ToolbarButton
                    label={labels.stop}
                    disabled={!live}
                    onClick={() => store.send({ type: "stop" })}
                  >
                    <XIcon />
                  </ToolbarButton>
                ) : (
                  <ToolbarButton
                    label={labels.reload}
                    disabled={!live}
                    onClick={() => store.send({ type: "reload" })}
                  >
                    <RotateCwIcon />
                  </ToolbarButton>
                )}
                <AddressForm
                  key={`${snap.targetId}:${page?.url ?? ""}`}
                  url={page?.url ?? ""}
                  disabled={!live}
                  labels={labels}
                  onNavigate={(next) =>
                    store.send({ type: "navigate", url: next })
                  }
                />
                <DropdownMenu>
                  <DropdownMenuTrigger
                    render={
                      <Button
                        variant="ghost"
                        size="icon-sm"
                        aria-label={labels.device}
                        disabled={!live}
                        className="hidden @lg/liveview:inline-flex"
                      />
                    }
                  >
                    <DeviceIcon device={device} />
                  </DropdownMenuTrigger>
                  <DropdownMenuContent align="end" className="w-52">
                    <DeviceItems
                      device={device}
                      onChange={chooseDevice}
                      labels={labels}
                    />
                  </DropdownMenuContent>
                </DropdownMenu>
                <FullscreenButton
                  fullscreen={fullscreen}
                  onClick={toggleFullscreen}
                  labels={labels}
                  className="hidden @lg/liveview:inline-flex"
                />
                <DropdownMenu>
                  <DropdownMenuTrigger
                    render={
                      <Button
                        variant="ghost"
                        size="icon-sm"
                        aria-label={labels.more}
                        className="@lg/liveview:hidden"
                      />
                    }
                  >
                    <EllipsisIcon />
                  </DropdownMenuTrigger>
                  <DropdownMenuContent align="end" className="w-52">
                    <DropdownMenuGroup>
                      <DropdownMenuItem
                        disabled={!live || !page?.canGoForward}
                        onClick={() => store.send({ type: "forward" })}
                      >
                        <ArrowRightIcon />
                        {labels.forward}
                      </DropdownMenuItem>
                      <DropdownMenuItem onClick={toggleFullscreen}>
                        {fullscreen ? <MinimizeIcon /> : <MaximizeIcon />}
                        {fullscreen ? labels.exitFullscreen : labels.fullscreen}
                      </DropdownMenuItem>
                    </DropdownMenuGroup>
                    <DropdownMenuSeparator />
                    <DeviceItems
                      device={device}
                      onChange={chooseDevice}
                      labels={labels}
                      disabled={!live}
                    />
                  </DropdownMenuContent>
                </DropdownMenu>
              </>
            ) : (
              <>
                <span className="flex min-w-0 flex-1 items-center gap-2 px-2 py-1 text-sm text-muted-foreground">
                  {page?.loading ? (
                    <LoaderCircleIcon
                      aria-hidden
                      className="size-3.5 shrink-0 motion-safe:animate-spin"
                    />
                  ) : (
                    <GlobeIcon aria-hidden className="size-3.5 shrink-0" />
                  )}
                  <span
                    className="truncate font-mono text-xs"
                    aria-label={labels.address}
                  >
                    {page?.url ?? ""}
                  </span>
                </span>
                <FullscreenButton
                  fullscreen={fullscreen}
                  onClick={toggleFullscreen}
                  labels={labels}
                />
              </>
            )}
          </div>
          <div className="flex px-2 pb-1.5 @xl/liveview:hidden">
            <ModeBadge interactive={interactive} labels={labels} />
          </div>
        </div>
      )}

      <div
        ref={inputRef}
        id={`${id}-panel`}
        role={showToolbar && targets.length ? "tabpanel" : undefined}
        data-slot="browser-live-view-viewport"
        className={cn(
          "relative w-full overflow-hidden bg-muted",
          fill ? "min-h-0 flex-1" : "max-h-[75vh]"
        )}
        style={fill ? undefined : { aspectRatio: ratio }}
      >
        <Tooltip disabled={!interactive || focused}>
          <TooltipTrigger
            render={
              <canvas
                ref={canvasRef}
                data-slot="browser-live-view-canvas"
                role={interactive ? "application" : "img"}
                aria-roledescription={
                  interactive ? labels.roleDescription : undefined
                }
                aria-label={labels.liveViewOf(title)}
                tabIndex={interactive ? 0 : undefined}
                onFocus={() => {
                  setFocused(true)
                  setKeyboardNote(labels.captured)
                }}
                onBlur={() => setFocused(false)}
                className={cn(
                  "absolute inset-0 size-full outline-none motion-safe:transition-opacity",
                  dimmed && "opacity-40",
                  interactive &&
                    "touch-none focus-visible:ring-2 focus-visible:ring-ring focus-visible:ring-inset"
                )}
              />
            }
          />
          <TooltipContent className="max-w-64">
            {labels.focusTooltip}
          </TooltipContent>
        </Tooltip>

        {(snap.state === "connecting" || snap.state === "reconnecting") && (
          <div className="pointer-events-none absolute inset-0 grid place-items-center p-4">
            <span className="inline-flex items-center gap-2 rounded-full border bg-background/90 px-3 py-1.5 text-sm shadow-sm">
              <LoaderCircleIcon
                aria-hidden
                className="size-4 text-muted-foreground motion-safe:animate-spin motion-reduce:hidden"
              />
              {snap.state === "reconnecting"
                ? labels.reconnecting(
                    snap.retryIn,
                    snap.attempt,
                    snap.maxAttempts
                  )
                : labels.connecting}
            </span>
          </div>
        )}

        {snap.state === "live" && snap.stale && (
          <span
            title={labels.staleHint}
            className="pointer-events-none absolute top-2 right-2 inline-flex items-center gap-1 rounded-full border bg-background/90 px-2 py-0.5 text-xs text-muted-foreground"
          >
            <ClockIcon aria-hidden className="size-3" />
            {labels.stale}
          </span>
        )}

        {interactive && focused && snap.state === "live" && (
          <span className="pointer-events-none absolute bottom-2 left-2 rounded-full border bg-background/90 px-2 py-0.5 text-xs text-muted-foreground">
            {labels.focusHint}
          </span>
        )}

        {snap.error && snap.state === "live" && (
          <div className="absolute inset-x-0 bottom-2 flex justify-center px-2">
            <span
              role={snap.error.code === "read_only" ? "status" : "alert"}
              className={cn(
                "inline-flex max-w-full items-center gap-2 rounded-full border bg-background px-3 py-1 text-xs shadow-sm",
                snap.error.code !== "read_only" && "text-destructive"
              )}
            >
              <CircleAlertIcon aria-hidden className="size-3.5 shrink-0" />
              <span className="truncate">
                {snap.error.code === "read_only"
                  ? labels.errors.read_only
                  : snap.error.message || labels.errors[snap.error.code]}
              </span>
              <button
                type="button"
                aria-label={labels.dismiss}
                onClick={() => store.clearError()}
                className="grid size-4 place-items-center rounded-sm text-muted-foreground hover:text-foreground"
              >
                <XIcon aria-hidden className="size-3" />
              </button>
            </span>
          </div>
        )}

        {(snap.state === "ended" || snap.state === "failed") && (
          <EndPanel snap={snap} labels={labels} store={store}>
            {snap.state === "ended" ? endedAction : null}
          </EndPanel>
        )}
      </div>

      <div className="sr-only" aria-live="polite" role="status">
        {statusText}
      </div>
      <div className="sr-only" aria-live="polite">
        {keyboardNote}
      </div>
    </div>
  )
}

function ModeBadge({
  interactive,
  labels,
  className,
}: {
  interactive: boolean
  labels: BrowserLiveViewLabels
  className?: string
}) {
  return interactive ? (
    <Badge variant="outline" className={cn("shrink-0", className)}>
      <MousePointerClickIcon aria-hidden data-icon="inline-start" />
      {labels.interactive}
    </Badge>
  ) : (
    <Badge variant="secondary" className={cn("shrink-0", className)}>
      <EyeIcon aria-hidden data-icon="inline-start" />
      {labels.viewOnly}
    </Badge>
  )
}

function ToolbarButton({
  label,
  children,
  className,
  ...props
}: Omit<React.ComponentProps<typeof Button>, "aria-label"> & {
  label: string
}) {
  return (
    <Tooltip>
      <TooltipTrigger
        render={
          <Button
            type="button"
            variant="ghost"
            size="icon-sm"
            aria-label={label}
            className={className}
            {...props}
          />
        }
      >
        {children}
      </TooltipTrigger>
      <TooltipContent>{label}</TooltipContent>
    </Tooltip>
  )
}

function FullscreenButton({
  fullscreen,
  onClick,
  labels,
  className,
}: {
  fullscreen: boolean
  onClick: () => void
  labels: BrowserLiveViewLabels
  className?: string
}) {
  return (
    <ToolbarButton
      label={fullscreen ? labels.exitFullscreen : labels.fullscreen}
      onClick={onClick}
      className={className}
    >
      {fullscreen ? <MinimizeIcon /> : <MaximizeIcon />}
    </ToolbarButton>
  )
}

function DeviceIcon({ device }: { device: LiveViewDevice | null }) {
  const Icon = DEVICE_ICONS[device ?? "desktop"]
  return <Icon aria-hidden />
}

function DeviceItems({
  device,
  onChange,
  labels,
  disabled,
}: {
  device: LiveViewDevice | null
  onChange: (device: LiveViewDevice) => void
  labels: BrowserLiveViewLabels
  disabled?: boolean
}) {
  return (
    <DropdownMenuGroup>
      <DropdownMenuLabel>{labels.device}</DropdownMenuLabel>
      <DropdownMenuRadioGroup
        value={device ?? ""}
        onValueChange={(value: LiveViewDevice) => onChange(value)}
      >
        {(Object.keys(LIVE_VIEW_DEVICES) as LiveViewDevice[]).map((d) => {
          const Icon = DEVICE_ICONS[d]
          return (
            <DropdownMenuRadioItem
              key={d}
              value={d}
              disabled={disabled}
              closeOnClick
            >
              <Icon aria-hidden />
              {labels.devices[d]}
            </DropdownMenuRadioItem>
          )
        })}
      </DropdownMenuRadioGroup>
    </DropdownMenuGroup>
  )
}

function AddressForm({
  url,
  disabled,
  labels,
  onNavigate,
}: {
  url: string
  disabled: boolean
  labels: BrowserLiveViewLabels
  onNavigate: (url: string) => void
}) {
  const [invalid, setInvalid] = React.useState(false)
  return (
    <form
      className="min-w-0 flex-1"
      onSubmit={(e) => {
        e.preventDefault()
        const input = e.currentTarget.elements.namedItem("url")
        if (!(input instanceof HTMLInputElement)) return
        const next = normalizeLiveViewUrl(input.value)
        setInvalid(!next)
        if (!next) return
        input.value = next
        onNavigate(next)
      }}
    >
      <Input
        name="url"
        type="text"
        inputMode="url"
        autoComplete="off"
        spellCheck={false}
        defaultValue={url}
        disabled={disabled}
        aria-label={labels.address}
        aria-invalid={invalid || undefined}
        title={invalid ? labels.invalidUrl : undefined}
        placeholder={labels.addressPlaceholder}
        onChange={() => invalid && setInvalid(false)}
        onFocus={(e) => e.currentTarget.select()}
        className="h-7 font-mono text-xs md:text-xs"
      />
    </form>
  )
}

function EndPanel({
  snap,
  labels,
  store,
  children,
}: {
  snap: LiveViewSnapshot
  labels: BrowserLiveViewLabels
  store: LiveViewStore
  children?: React.ReactNode
}) {
  const ended = snap.state === "ended"
  const Icon = ended ? UnplugIcon : CircleAlertIcon
  return (
    <div className="absolute inset-0 grid place-items-center overflow-auto p-4">
      <div className="flex max-w-sm flex-col items-center gap-2 rounded-xl border bg-background/95 p-4 text-center shadow-sm">
        <Icon
          aria-hidden
          className={cn(
            "size-5",
            ended ? "text-muted-foreground" : "text-destructive"
          )}
        />
        <p className="text-sm font-medium">
          {ended ? labels.ended : snap.failure && labels.failed[snap.failure]}
        </p>
        <p className="text-xs text-muted-foreground">
          {ended
            ? snap.reason && labels.reasons[snap.reason]
            : snap.failure && labels.failedHint[snap.failure]}
        </p>
        {!ended && snap.failure === "unreachable" && (
          <Button size="sm" variant="outline" onClick={() => store.retry()}>
            <RotateCwIcon aria-hidden />
            {labels.retry}
          </Button>
        )}
        {children}
      </div>
    </div>
  )
}

/** Mouse, wheel, touch, keys and paste on the canvas; returns the cleanup. */
function attachInput(
  canvas: HTMLCanvasElement,
  store: LiveViewStore,
  note: (text: string) => void,
  text: { released: string }
): () => void {
  const toPage = (clientX: number, clientY: number) => {
    const image = store.image()
    const frame = store.getSnapshot().frame
    if (!image || !frame) return null
    const rect = canvas.getBoundingClientRect()
    return mapPoint(
      {
        x: clientX - rect.left,
        y: clientY - rect.top,
        width: rect.width,
        height: rect.height,
      },
      { width: image.width, height: image.height },
      frame.metadata
    )
  }

  // Moves and wheels go once per animation frame.
  let raf = 0
  let move: PointerEvent | null = null
  let wheel: {
    x: number
    y: number
    dx: number
    dy: number
    modifiers: number
  } | null = null
  const touches = new Map<number, LiveViewTouchPoint>()
  let touchMoved = false
  const tick = () => {
    raf = 0
    if (move) {
      const e = move
      move = null
      const p = toPage(e.clientX, e.clientY)
      if (p)
        store.send({
          type: "mouse",
          event: "mouseMoved",
          ...p,
          button: pressedButton(e.buttons),
          buttons: e.buttons,
          clickCount: 0,
          deltaX: 0,
          deltaY: 0,
          modifiers: modifiersOf(e),
        })
    }
    if (wheel) {
      const w = wheel
      wheel = null
      store.send({
        type: "mouse",
        event: "mouseWheel",
        x: w.x,
        y: w.y,
        button: "none",
        buttons: 0,
        clickCount: 0,
        deltaX: Math.round(w.dx),
        deltaY: Math.round(w.dy),
        modifiers: w.modifiers,
      })
    }
    if (touchMoved && touches.size) {
      touchMoved = false
      store.send({
        type: "touch",
        event: "touchMove",
        points: [...touches.values()],
        modifiers: 0,
      })
    }
  }
  const schedule = () => {
    if (!raf) raf = requestAnimationFrame(tick)
  }
  const flushNow = () => {
    if (raf) cancelAnimationFrame(raf)
    tick()
  }

  // Click counting: same button within 500 ms and 4 px.
  let last = { at: 0, x: 0, y: 0, button: -1, count: 0 }

  const touchPoint = (e: PointerEvent): LiveViewTouchPoint | null => {
    const p = toPage(e.clientX, e.clientY)
    return p
      ? {
          ...p,
          id: e.pointerId,
          radiusX: Math.max(1, e.width / 2),
          radiusY: Math.max(1, e.height / 2),
          force: e.pressure || 0.5,
        }
      : null
  }

  const onPointerDown = (e: PointerEvent) => {
    if (e.pointerType === "touch") {
      const point = touchPoint(e)
      if (!point) return
      e.preventDefault()
      canvas.focus({ preventScroll: true })
      canvas.setPointerCapture(e.pointerId)
      flushNow()
      touches.set(e.pointerId, point)
      store.send({
        type: "touch",
        event: "touchStart",
        points: [...touches.values()],
        modifiers: 0,
      })
      return
    }
    const p = toPage(e.clientX, e.clientY)
    if (!p) return
    e.preventDefault()
    canvas.focus({ preventScroll: true })
    canvas.setPointerCapture(e.pointerId)
    flushNow()
    const now = performance.now()
    last =
      now - last.at < 500 &&
      last.button === e.button &&
      Math.abs(e.clientX - last.x) < 4 &&
      Math.abs(e.clientY - last.y) < 4
        ? {
            at: now,
            x: e.clientX,
            y: e.clientY,
            button: e.button,
            count: last.count + 1,
          }
        : { at: now, x: e.clientX, y: e.clientY, button: e.button, count: 1 }
    store.send({
      type: "mouse",
      event: "mousePressed",
      ...p,
      button: BUTTON_NAMES[e.button] ?? "none",
      buttons: e.buttons,
      clickCount: last.count,
      deltaX: 0,
      deltaY: 0,
      modifiers: modifiersOf(e),
    })
  }

  const onPointerMove = (e: PointerEvent) => {
    if (e.pointerType === "touch") {
      if (!touches.has(e.pointerId)) return
      const point = touchPoint(e)
      if (!point) return
      touches.set(e.pointerId, point)
      touchMoved = true
    } else {
      move = e
    }
    schedule()
  }

  const onPointerUp = (e: PointerEvent) => {
    if (e.pointerType === "touch") {
      if (!touches.has(e.pointerId)) return
      flushNow()
      touches.delete(e.pointerId)
      // CDP releases a point that a later event leaves out; touchEnd carries no points.
      store.send(
        touches.size
          ? {
              type: "touch",
              event: "touchMove",
              points: [...touches.values()],
              modifiers: 0,
            }
          : {
              type: "touch",
              event: e.type === "pointercancel" ? "touchCancel" : "touchEnd",
              points: [],
              modifiers: 0,
            }
      )
      return
    }
    if (e.type === "pointercancel") return
    const p = toPage(e.clientX, e.clientY)
    flushNow()
    const image = store.image()
    const frame = store.getSnapshot().frame
    // A release outside the image is clamped to its edge, so the page sees the button go up.
    const point =
      p ??
      (image && frame ? clampToImage(canvas, e, image, frame.metadata) : null)
    if (!point) return
    store.send({
      type: "mouse",
      event: "mouseReleased",
      ...point,
      button: BUTTON_NAMES[e.button] ?? "none",
      buttons: e.buttons,
      clickCount: last.count,
      deltaX: 0,
      deltaY: 0,
      modifiers: modifiersOf(e),
    })
  }

  const onWheel = (e: WheelEvent) => {
    const p = toPage(e.clientX, e.clientY)
    if (!p) return
    e.preventDefault()
    const factor =
      e.deltaMode === 1 ? 16 : e.deltaMode === 2 ? canvas.clientHeight : 1
    wheel = {
      x: p.x,
      y: p.y,
      dx: (wheel?.dx ?? 0) + e.deltaX * factor,
      dy: (wheel?.dy ?? 0) + e.deltaY * factor,
      modifiers: modifiersOf(e),
    }
    schedule()
  }

  const onContextMenu = (e: Event) => e.preventDefault()

  // Keys: captured while the canvas has focus; Escape twice within 500 ms releases it.
  let lastEscape = 0
  const isPaste = (e: KeyboardEvent) =>
    (e.metaKey || e.ctrlKey) && !e.altKey && e.key.toLowerCase() === "v"
  const keyMessage = (
    e: KeyboardEvent,
    event: "keyDown" | "keyUp" | "char",
    value = ""
  ) => ({
    type: "key" as const,
    event,
    key: e.key,
    code: e.code,
    text: value,
    keyCode: e.keyCode,
    modifiers: modifiersOf(e),
  })
  const onKeyDown = (e: KeyboardEvent) => {
    if (e.isComposing) return
    if (e.key === "Escape") {
      const now = performance.now()
      if (now - lastEscape < 500) {
        e.preventDefault()
        lastEscape = 0
        canvas.blur()
        note(text.released)
        return
      }
      lastEscape = now
    }
    // The paste event that follows sends the clipboard as insertText.
    if (isPaste(e)) return
    e.preventDefault()
    store.send(keyMessage(e, "keyDown"))
    const value =
      e.key === "Enter"
        ? "\r"
        : e.key.length === 1 && !e.ctrlKey && !e.metaKey
          ? e.key
          : ""
    if (value) store.send(keyMessage(e, "char", value))
  }
  const onKeyUp = (e: KeyboardEvent) => {
    if (e.isComposing || isPaste(e)) return
    e.preventDefault()
    store.send(keyMessage(e, "keyUp"))
  }
  const onPaste = (e: ClipboardEvent) => {
    const value = e.clipboardData?.getData("text/plain")
    if (!value) return
    e.preventDefault()
    store.send({ type: "insertText", text: value })
  }

  const options = { passive: false } as const
  canvas.addEventListener("pointerdown", onPointerDown)
  canvas.addEventListener("pointermove", onPointerMove)
  canvas.addEventListener("pointerup", onPointerUp)
  canvas.addEventListener("pointercancel", onPointerUp)
  canvas.addEventListener("wheel", onWheel, options)
  canvas.addEventListener("contextmenu", onContextMenu)
  canvas.addEventListener("keydown", onKeyDown)
  canvas.addEventListener("keyup", onKeyUp)
  canvas.addEventListener("paste", onPaste)
  return () => {
    if (raf) cancelAnimationFrame(raf)
    canvas.removeEventListener("pointerdown", onPointerDown)
    canvas.removeEventListener("pointermove", onPointerMove)
    canvas.removeEventListener("pointerup", onPointerUp)
    canvas.removeEventListener("pointercancel", onPointerUp)
    canvas.removeEventListener("wheel", onWheel)
    canvas.removeEventListener("contextmenu", onContextMenu)
    canvas.removeEventListener("keydown", onKeyDown)
    canvas.removeEventListener("keyup", onKeyUp)
    canvas.removeEventListener("paste", onPaste)
  }
}

function clampToImage(
  canvas: HTMLCanvasElement,
  e: PointerEvent,
  image: { width: number; height: number },
  metadata: { deviceWidth: number; deviceHeight: number; offsetTop: number }
) {
  const rect = canvas.getBoundingClientRect()
  const fit = fitRect(rect, image)
  const x = Math.min(Math.max(e.clientX - rect.left, fit.x), fit.x + fit.width)
  const y = Math.min(Math.max(e.clientY - rect.top, fit.y), fit.y + fit.height)
  return mapPoint(
    { x, y, width: rect.width, height: rect.height },
    image,
    metadata
  )
}
