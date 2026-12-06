export type LiveViewMode = "view" | "interactive"

/** A target (tab, popup, worker) of the session. */
export interface LiveViewTarget {
  targetId: string
  type: string
  url: string
  title: string
  attached: boolean
}

/** `Page.screencastFrame` metadata of a frame. */
export interface LiveViewFrameMetadata {
  /** CSS px of the page. */
  deviceWidth: number
  deviceHeight: number
  pageScaleFactor: number
  offsetTop: number
  scrollOffsetX: number
  scrollOffsetY: number
  /** Seconds. */
  timestamp: number
}

export type LiveViewCloseReason =
  | "NormalClosure"
  | "BrowserIdle"
  | "BrowserCrashed"
  | "SessionEvicted"
  | "TargetClosed"
  | "Expired"

export type LiveViewErrorCode =
  "read_only" | "invalid" | "target_not_found" | "rate_limited"

export interface LiveViewHelloMessage {
  type: "hello"
  protocol: 1
  sessionId: string
  mode: LiveViewMode
  targetId: string
  targets: LiveViewTarget[]
}
export interface LiveViewFrameMessage {
  type: "frame"
  /** From 1. */
  seq: number
  /** Base64 JPEG. */
  data: string
  metadata: LiveViewFrameMetadata
}
export interface LiveViewPageMessage {
  type: "page"
  targetId: string
  url: string
  title: string
  loading: boolean
  canGoBack: boolean
  canGoForward: boolean
}
export interface LiveViewTargetsMessage {
  type: "targets"
  targets: LiveViewTarget[]
}
export interface LiveViewClosedMessage {
  type: "closed"
  reason: LiveViewCloseReason
}
export interface LiveViewErrorMessage {
  type: "error"
  code: LiveViewErrorCode
  message: string
}

/** Server → viewer. */
export type LiveViewServerMessage =
  | LiveViewHelloMessage
  | LiveViewFrameMessage
  | LiveViewPageMessage
  | LiveViewTargetsMessage
  | LiveViewClosedMessage
  | LiveViewErrorMessage

export type LiveViewMouseButton = "none" | "left" | "middle" | "right"

export interface LiveViewTouchPoint {
  x: number
  y: number
  id: number
  radiusX: number
  radiusY: number
  force: number
}

export interface LiveViewAckMessage {
  type: "ack"
  seq: number
}
export interface LiveViewConfigureMessage {
  type: "configure"
  /** Device px of the view. */
  maxWidth: number
  maxHeight: number
  /** 1–100, default 60. */
  quality: number
  /** Default 1. */
  everyNthFrame: number
}
export interface LiveViewSelectTargetMessage {
  type: "selectTarget"
  targetId: string
}
export interface LiveViewMouseMessage {
  type: "mouse"
  event: "mousePressed" | "mouseReleased" | "mouseMoved" | "mouseWheel"
  /** CSS px of the page. */
  x: number
  y: number
  button: LiveViewMouseButton
  /** Left 1, right 2, middle 4, back 8, forward 16 (as `MouseEvent.buttons`). */
  buttons: number
  clickCount: number
  /** CSS px; 0 unless `mouseWheel`. */
  deltaX: number
  deltaY: number
  modifiers: number
}
export interface LiveViewTouchMessage {
  type: "touch"
  event: "touchStart" | "touchMove" | "touchEnd" | "touchCancel"
  points: LiveViewTouchPoint[]
  modifiers: number
}
export interface LiveViewKeyMessage {
  type: "key"
  event: "keyDown" | "keyUp" | "char"
  key: string
  code: string
  /** The character for `char`; empty otherwise. */
  text: string
  keyCode: number
  modifiers: number
}
export interface LiveViewInsertTextMessage {
  type: "insertText"
  text: string
}
export interface LiveViewResizeMessage {
  type: "resize"
  width: number
  height: number
  deviceScaleFactor: number
  mobile: boolean
}
export interface LiveViewNavigateMessage {
  type: "navigate"
  /** http or https. */
  url: string
}
export interface LiveViewHistoryMessage {
  type: "back" | "forward" | "reload" | "stop"
}
export interface LiveViewNewTargetMessage {
  type: "newTarget"
  url?: string
}
export interface LiveViewCloseTargetMessage {
  type: "closeTarget"
  targetId: string
}

/** Input and page control: interactive mode only (the server answers `read_only` in `view`). */
export type LiveViewInputMessage =
  | LiveViewMouseMessage
  | LiveViewTouchMessage
  | LiveViewKeyMessage
  | LiveViewInsertTextMessage
  | LiveViewResizeMessage
  | LiveViewNavigateMessage
  | LiveViewHistoryMessage
  | LiveViewNewTargetMessage
  | LiveViewCloseTargetMessage

/** Viewer → server. */
export type LiveViewClientMessage =
  | LiveViewAckMessage
  | LiveViewConfigureMessage
  | LiveViewSelectTargetMessage
  | LiveViewInputMessage

/** Modifier bits of `mouse`, `touch` and `key`. */
export const LIVE_VIEW_MODIFIERS = {
  alt: 1,
  ctrl: 2,
  meta: 4,
  shift: 8,
} as const

/** The modifier bitmask of a DOM keyboard, mouse or pointer event. */
export function modifiersOf(e: {
  altKey: boolean
  ctrlKey: boolean
  metaKey: boolean
  shiftKey: boolean
}): number {
  return (
    (e.altKey ? 1 : 0) |
    (e.ctrlKey ? 2 : 0) |
    (e.metaKey ? 4 : 0) |
    (e.shiftKey ? 8 : 0)
  )
}

/** The device presets of the toolbar's device menu (sent as `resize`). */
export const LIVE_VIEW_DEVICES = {
  desktop: { width: 1280, height: 800, deviceScaleFactor: 1, mobile: false },
  tablet: { width: 820, height: 1180, deviceScaleFactor: 1, mobile: true },
  phone: { width: 390, height: 844, deviceScaleFactor: 3, mobile: true },
} as const satisfies Record<string, Omit<LiveViewResizeMessage, "type">>

export type LiveViewDevice = keyof typeof LIVE_VIEW_DEVICES

/* ------------------------------------------------------------------------------------------------
 * Coordinate mapping
 * --------------------------------------------------------------------------------------------- */

export interface LiveViewRect {
  x: number
  y: number
  width: number
  height: number
}

/** Where an image of `image` size is drawn letterboxed (aspect kept, centred) into `view`. */
export function fitRect(
  view: { width: number; height: number },
  image: { width: number; height: number }
): LiveViewRect {
  if (!image.width || !image.height || !view.width || !view.height) {
    return { x: 0, y: 0, width: 0, height: 0 }
  }
  const scale = Math.min(view.width / image.width, view.height / image.height)
  const width = image.width * scale
  const height = image.height * scale
  return {
    x: (view.width - width) / 2,
    y: (view.height - height) / 2,
    width,
    height,
  }
}

/**
 * A point of the view (`x`, `y` and the view's size in CSS px) in CSS px of the page: minus the
 * letterbox offset, divided by the drawn image's size, times `deviceWidth`/`deviceHeight`, minus
 * `offsetTop` when Chromium reports one. `null` outside the image.
 */
export function mapPoint(
  view: { x: number; y: number; width: number; height: number },
  image: { width: number; height: number },
  metadata: Pick<
    LiveViewFrameMetadata,
    "deviceWidth" | "deviceHeight" | "offsetTop"
  >
): { x: number; y: number } | null {
  const rect = fitRect(view, image)
  if (!rect.width || !rect.height) return null
  const rx = (view.x - rect.x) / rect.width
  const ry = (view.y - rect.y) / rect.height
  if (rx < 0 || ry < 0 || rx > 1 || ry > 1) return null
  const x = rx * metadata.deviceWidth
  const y = ry * metadata.deviceHeight - (metadata.offsetTop || 0)
  if (y < 0) return null
  return { x: Math.round(x * 100) / 100, y: Math.round(y * 100) / 100 }
}

/**
 * The iOS client's mapping (opngw-app `toPage`): the same letterbox maths with the page's aspect
 * from the metadata instead of the image's size (equal for screencast frames).
 */
export function toPage(
  point: { x: number; y: number },
  view: { width: number; height: number },
  metadata: Pick<
    LiveViewFrameMetadata,
    "deviceWidth" | "deviceHeight" | "offsetTop"
  >
): { x: number; y: number } | null {
  return mapPoint(
    { ...point, ...view },
    { width: metadata.deviceWidth, height: metadata.deviceHeight },
    metadata
  )
}

/** `https://` in front of an address without a scheme; `null` for schemes other than http(s). */
export function normalizeLiveViewUrl(input: string): string | null {
  const value = input.trim()
  if (!value) return null
  const withScheme = /^[a-z][a-z0-9+.-]*:/i.test(value)
    ? value
    : `https://${value}`
  try {
    const url = new URL(withScheme)
    return url.protocol === "http:" || url.protocol === "https:"
      ? url.href
      : null
  } catch {
    return null
  }
}

/* ------------------------------------------------------------------------------------------------
 * Transport
 * --------------------------------------------------------------------------------------------- */

/** The part of `WebSocket` the store uses; a browser `WebSocket` satisfies it. */
export interface LiveViewSocket {
  send(data: string): void
  close(code?: number, reason?: string): void
  onopen: ((event: unknown) => void) | null
  onmessage: ((event: { data: unknown }) => void) | null
  onclose: ((event: { code: number; reason: string }) => void) | null
  onerror: ((event: unknown) => void) | null
}

/** Opens a socket for a URL: `new WebSocket(url)` unless a test or demo passes its own. */
export type LiveViewTransport = (url: string) => LiveViewSocket

export const webSocketTransport: LiveViewTransport = (url) =>
  new WebSocket(url) as unknown as LiveViewSocket

/* ------------------------------------------------------------------------------------------------
 * Store
 * --------------------------------------------------------------------------------------------- */

export type LiveViewState =
  "connecting" | "live" | "reconnecting" | "ended" | "failed"

/**
 * Why a view is `failed` (ADR-0130 L3, failures): `unauthorized` (401/4401: not signed in, bad
 * token), `forbidden` (403/4403: no `config:read` or `config:deploy`), `expired` (410/4410: a signed
 * URL not connected in time), `rejected` (429/400/1008: viewer limit, input rate, protocol
 * violation), `unreachable` (the reconnect attempts ran out).
 */
export type LiveViewFailure =
  "unauthorized" | "forbidden" | "expired" | "rejected" | "unreachable"

/** Why a view `ended`: the `closed` message's reason, or `SessionGone` for close code 4404 (404). */
export type LiveViewEndReason = LiveViewCloseReason | "SessionGone"

export interface LiveViewPage {
  targetId: string
  url: string
  title: string
  loading: boolean
  canGoBack: boolean
  canGoForward: boolean
}

export interface LiveViewSnapshot {
  state: LiveViewState
  /** The server's mode after `hello`; `null` before. */
  mode: LiveViewMode | null
  sessionId: string | null
  targetId: string | null
  targets: LiveViewTarget[]
  /** The shown target's page (falls back to its target's url and title). */
  page: LiveViewPage | null
  /** The drawn frame's image size and metadata (the image itself: `store.image()`). */
  frame: {
    seq: number
    width: number
    height: number
    metadata: LiveViewFrameMetadata
  } | null
  /** No frame for `staleAfterMs` while `live` (Chromium sends frames only on change). */
  stale: boolean
  /** Reconnect attempt (1–5) while `reconnecting`. */
  attempt: number
  maxAttempts: number
  /** Whole seconds to the next attempt while `reconnecting`. */
  retryIn: number
  reason: LiveViewEndReason | null
  failure: LiveViewFailure | null
  /** The last `error` message; cleared after a few seconds. */
  error: { code: LiveViewErrorCode; message: string; at: number } | null
}

export interface LiveViewStoreOptions {
  /** Default `webSocketTransport`. */
  transport?: LiveViewTransport
  /** JPEG quality asked for in `configure` (1–100, default 60). */
  quality?: number
  /** Default 1. */
  everyNthFrame?: number
  /** Default [1, 2, 4, 8, 15] s: also the number of attempts. */
  backoff?: number[]
  /** Default 5000 ms. */
  staleAfterMs?: number
  /** Input messages per second at most (default 120). */
  maxInputPerSecond?: number
  /**
   * A signed URL (`/browser/live/<token>`; default: detected from the path). Browsers do not
   * expose the HTTP status of a refused upgrade, so a signed URL whose first connect fails before
   * the upgrade is `failed` (expired or invalid link) instead of retried.
   */
  signed?: boolean
}

export interface LiveViewEvents {
  ended: (reason: LiveViewEndReason) => void
  failed: (failure: LiveViewFailure) => void
  error: (error: { code: LiveViewErrorCode; message: string }) => void
}

/** Draws a decoded frame; the store acks the frame after this returns. */
export type LiveViewRenderer = (
  image: CanvasImageSource & { width: number; height: number },
  metadata: LiveViewFrameMetadata
) => void

export interface LiveViewStore {
  subscribe(listener: () => void): () => void
  getSnapshot(): LiveViewSnapshot
  getServerSnapshot(): LiveViewSnapshot
  /** Opens the socket (idempotent); ref callbacks call it when the canvas mounts. */
  start(): void
  /** Closes the socket and stops timers; `start` resumes. */
  stop(): void
  /** A new connection after `failed` (unreachable) or `ended`. */
  retry(): void
  /** The latest decoded frame, for redraws after a resize. */
  image(): (CanvasImageSource & { width: number; height: number }) | null
  setRenderer(renderer: LiveViewRenderer | null): void
  /** The view's size in device px; sends `configure` (debounced 200 ms). */
  setViewport(width: number, height: number): void
  selectTarget(targetId: string): void
  /** Interactive messages, rate limited; moves, touch moves and wheels coalesce. */
  send(message: LiveViewInputMessage): void
  clearError(): void
  on<K extends keyof LiveViewEvents>(
    event: K,
    handler: LiveViewEvents[K]
  ): () => void
}

const DEFAULT_BACKOFF = [1, 2, 4, 8, 15]
const ERROR_CLEAR_MS = { read_only: 2500, other: 6000 }

/**
 * What a WebSocket close code means (ADR-0130 L3, failures): `failed` for 4401, 4403, 4410 and
 * 1008, `ended` for 4404 and 1000 (normally after `closed`), otherwise a reconnect (1011,
 * 1001, 1006, …). The same mapping as the iOS client (opngw-app `LiveViewStore`).
 */
export function liveViewCloseOutcome(
  code: number
):
  | { kind: "failed"; failure: LiveViewFailure }
  | { kind: "ended"; reason: LiveViewEndReason }
  | { kind: "reconnect" } {
  switch (code) {
    case 4401:
      return { kind: "failed", failure: "unauthorized" }
    case 4403:
      return { kind: "failed", failure: "forbidden" }
    case 4410:
      return { kind: "failed", failure: "expired" }
    case 1008:
      return { kind: "failed", failure: "rejected" }
    case 4404:
      return { kind: "ended", reason: "SessionGone" }
    case 1000:
      return { kind: "ended", reason: "NormalClosure" }
    default:
      return { kind: "reconnect" }
  }
}

/** Whether a Live View URL is a signed one (`/api/v1/browser/live/<token>`). */
export function isSignedLiveViewUrl(url: string): boolean {
  try {
    return /\/browser\/live\/[^/]+\/?$/.test(new URL(url, "http://x").pathname)
  } catch {
    return false
  }
}

function initialSnapshot(maxAttempts: number): LiveViewSnapshot {
  return {
    state: "connecting",
    mode: null,
    sessionId: null,
    targetId: null,
    targets: [],
    page: null,
    frame: null,
    stale: false,
    attempt: 0,
    maxAttempts,
    retryIn: 0,
    reason: null,
    failure: null,
    error: null,
  }
}

/** Decodes a base64 JPEG to something drawable (ImageBitmap where available). */
async function decodeJpeg(
  data: string
): Promise<CanvasImageSource & { width: number; height: number }> {
  const bytes = Uint8Array.from(atob(data), (c) => c.charCodeAt(0))
  const blob = new Blob([bytes], { type: "image/jpeg" })
  if (typeof createImageBitmap === "function") return createImageBitmap(blob)
  const url = URL.createObjectURL(blob)
  try {
    const img = new Image()
    img.src = url
    await img.decode()
    return img
  } finally {
    URL.revokeObjectURL(url)
  }
}

const COALESCE = (m: LiveViewInputMessage) =>
  (m.type === "mouse" &&
    (m.event === "mouseMoved" || m.event === "mouseWheel")) ||
  (m.type === "touch" && m.event === "touchMove")

/**
 * The Live View connection of one URL as an external store: socket, state machine
 * (connecting → live → (reconnecting → live)* → ended | failed), targets, page info, the last
 * frame with acks after drawing, stale detection, `configure` on hello and resize, and an input
 * budget. Nothing runs until `start()`.
 */
export function createLiveViewStore(
  url: string,
  options: LiveViewStoreOptions = {}
): LiveViewStore {
  const transport = options.transport ?? webSocketTransport
  const backoff = options.backoff ?? DEFAULT_BACKOFF
  const staleAfter = options.staleAfterMs ?? 5000
  const budget = options.maxInputPerSecond ?? 120
  const signed = options.signed ?? isSignedLiveViewUrl(url)
  // Whether any connection reached `hello`; a signed URL refused before that is final.
  let greeted = false

  let snapshot = initialSnapshot(backoff.length)
  const server = snapshot
  const listeners = new Set<() => void>()
  const handlers: { [K in keyof LiveViewEvents]: Set<LiveViewEvents[K]> } = {
    ended: new Set(),
    failed: new Set(),
    error: new Set(),
  }

  let socket: LiveViewSocket | null = null
  let running = false
  let attempt = 0
  let retryTimer: ReturnType<typeof setTimeout> | undefined
  let countdownTimer: ReturnType<typeof setInterval> | undefined
  let staleTimer: ReturnType<typeof setInterval> | undefined
  let errorTimer: ReturnType<typeof setTimeout> | undefined
  let configureTimer: ReturnType<typeof setTimeout> | undefined
  let flushTimer: ReturnType<typeof setTimeout> | undefined
  let lastFrameAt = 0
  let viewport: { width: number; height: number } | null = null
  let lastConfigure = ""
  let renderer: LiveViewRenderer | null = null
  let image: (CanvasImageSource & { width: number; height: number }) | null =
    null
  const pages = new Map<string, LiveViewPage>()
  // Frames: one decode at a time; a newer frame replaces a waiting one. Acks are cumulative, so
  // the ack after drawing covers the replaced frame too.
  let decoding = false
  let waiting: LiveViewFrameMessage | null = null
  // Input budget: timestamps of the last second's sends and a queue for the rest.
  const sent: number[] = []
  let queue: LiveViewInputMessage[] = []
  // After `newTarget`: the targets known then, so the new one is shown when it appears.
  let before: Set<string> | null = null

  function set(patch: Partial<LiveViewSnapshot>) {
    snapshot = { ...snapshot, ...patch }
    for (const l of listeners) l()
  }

  function emit<K extends keyof LiveViewEvents>(
    event: K,
    ...args: Parameters<LiveViewEvents[K]>
  ) {
    for (const h of handlers[event])
      (h as (...a: Parameters<LiveViewEvents[K]>) => void)(...args)
  }

  function raw(message: LiveViewClientMessage) {
    if (!socket || snapshot.state !== "live") return
    try {
      socket.send(JSON.stringify(message))
    } catch {
      // A closing socket: the close handler decides what happens next.
    }
  }

  function pageFor(targetId: string | null, targets: LiveViewTarget[]) {
    if (!targetId) return null
    const page = pages.get(targetId)
    if (page) return page
    const target = targets.find((t) => t.targetId === targetId)
    return target
      ? {
          targetId,
          url: target.url,
          title: target.title,
          loading: false,
          canGoBack: false,
          canGoForward: false,
        }
      : null
  }

  function configure(force = false) {
    if (!viewport) return
    const message: LiveViewConfigureMessage = {
      type: "configure",
      maxWidth: Math.max(1, Math.round(viewport.width)),
      maxHeight: Math.max(1, Math.round(viewport.height)),
      quality: Math.min(100, Math.max(1, Math.round(options.quality ?? 60))),
      everyNthFrame: Math.max(1, Math.round(options.everyNthFrame ?? 1)),
    }
    const key = JSON.stringify(message)
    if (!force && key === lastConfigure) return
    lastConfigure = key
    raw(message)
  }

  function clearTimers() {
    clearTimeout(retryTimer)
    clearInterval(countdownTimer)
    clearInterval(staleTimer)
    clearTimeout(configureTimer)
    clearTimeout(flushTimer)
    retryTimer =
      countdownTimer =
      staleTimer =
      configureTimer =
      flushTimer =
        undefined
  }

  function detach() {
    if (!socket) return
    const s = socket
    socket = null
    s.onopen = s.onmessage = s.onclose = s.onerror = null
    try {
      s.close(1000, "viewer closed")
    } catch {
      // Already closed.
    }
  }

  function connect() {
    detach()
    let s: LiveViewSocket
    try {
      s = transport(url)
    } catch {
      scheduleRetry()
      return
    }
    socket = s
    let opened = false
    s.onopen = () => {
      opened = true
    }
    s.onmessage = (event) => {
      if (socket !== s || typeof event.data !== "string") return
      let message: LiveViewServerMessage
      try {
        message = JSON.parse(event.data)
      } catch {
        return
      }
      handle(message)
    }
    s.onclose = (event) => {
      if (socket !== s) return
      socket = null
      closed(event.code, opened)
    }
  }

  function closed(code: number, opened: boolean) {
    clearInterval(staleTimer)
    staleTimer = undefined
    if (snapshot.state === "ended" || snapshot.state === "failed") return
    // Refused before the upgrade (HTTP 401/403/404/410/429): a browser only sees the close.
    if (!opened && signed && !greeted) return fail("expired")
    const outcome = liveViewCloseOutcome(code)
    if (outcome.kind === "failed") return fail(outcome.failure)
    if (outcome.kind === "ended") return end(outcome.reason)
    if (!running) return
    scheduleRetry()
  }

  function end(reason: LiveViewEndReason) {
    clearTimers()
    detach()
    set({ state: "ended", reason, stale: false, retryIn: 0 })
    emit("ended", reason)
  }

  function fail(failure: LiveViewFailure) {
    clearTimers()
    detach()
    set({ state: "failed", failure, stale: false, retryIn: 0 })
    emit("failed", failure)
  }

  function scheduleRetry() {
    if (attempt >= backoff.length) return fail("unreachable")
    const delay = backoff[attempt]
    attempt += 1
    let left = delay
    set({
      state: "reconnecting",
      attempt,
      retryIn: left,
      stale: false,
    })
    clearInterval(countdownTimer)
    countdownTimer = setInterval(() => {
      left = Math.max(0, left - 1)
      set({ retryIn: left })
    }, 1000)
    clearTimeout(retryTimer)
    retryTimer = setTimeout(() => {
      clearInterval(countdownTimer)
      countdownTimer = undefined
      if (running) connect()
    }, delay * 1000)
  }

  function handle(message: LiveViewServerMessage) {
    switch (message.type) {
      case "hello": {
        attempt = 0
        greeted = true
        lastConfigure = ""
        const targets = message.targets ?? []
        set({
          state: "live",
          mode: message.mode,
          sessionId: message.sessionId,
          targetId: message.targetId,
          targets,
          page: pageFor(message.targetId, targets),
          attempt: 0,
          retryIn: 0,
          reason: null,
          failure: null,
          stale: false,
        })
        lastFrameAt = Date.now()
        clearInterval(staleTimer)
        staleTimer = setInterval(() => {
          const stale =
            snapshot.state === "live" && Date.now() - lastFrameAt > staleAfter
          if (stale !== snapshot.stale) set({ stale })
        }, 1000)
        configure(true)
        return
      }
      case "frame":
        lastFrameAt = Date.now()
        if (snapshot.stale) set({ stale: false })
        if (decoding) {
          waiting = message
        } else {
          void draw(message)
        }
        return
      case "page": {
        const page: LiveViewPage = {
          targetId: message.targetId,
          url: message.url,
          title: message.title,
          loading: message.loading,
          canGoBack: message.canGoBack,
          canGoForward: message.canGoForward,
        }
        pages.set(message.targetId, page)
        if (message.targetId === snapshot.targetId) set({ page })
        return
      }
      case "targets": {
        const targets = message.targets ?? []
        for (const id of [...pages.keys()])
          if (!targets.some((t) => t.targetId === id)) pages.delete(id)
        let targetId = snapshot.targetId
        const created =
          before &&
          visibleTargets(targets).find((t) => !before!.has(t.targetId))
        if (created) {
          before = null
          targetId = created.targetId
          raw({ type: "selectTarget", targetId })
        } else if (!targets.some((t) => t.targetId === targetId)) {
          targetId = visibleTargets(targets)[0]?.targetId ?? null
          if (targetId) raw({ type: "selectTarget", targetId })
        }
        set({ targets, targetId, page: pageFor(targetId, targets) })
        return
      }
      case "closed":
        // The server follows with close 1000; the store ends here and closes its side.
        end(message.reason)
        return
      case "error": {
        const error = {
          code: message.code,
          message: message.message,
          at: Date.now(),
        }
        set({ error })
        emit("error", { code: message.code, message: message.message })
        clearTimeout(errorTimer)
        errorTimer = setTimeout(
          () => set({ error: null }),
          message.code === "read_only"
            ? ERROR_CLEAR_MS.read_only
            : ERROR_CLEAR_MS.other
        )
        return
      }
    }
  }

  async function draw(message: LiveViewFrameMessage) {
    decoding = true
    let next: LiveViewFrameMessage | null = message
    while (next) {
      const current: LiveViewFrameMessage = next
      try {
        const decoded = await decodeJpeg(current.data)
        await new Promise<void>((resolve) =>
          typeof requestAnimationFrame === "function"
            ? requestAnimationFrame(() => resolve())
            : setTimeout(resolve, 16)
        )
        if (image && "close" in image && typeof image.close === "function")
          image.close()
        image = decoded
        renderer?.(decoded, current.metadata)
        const f = snapshot.frame
        if (
          !f ||
          f.width !== decoded.width ||
          f.height !== decoded.height ||
          f.metadata.deviceWidth !== current.metadata.deviceWidth ||
          f.metadata.deviceHeight !== current.metadata.deviceHeight ||
          f.metadata.offsetTop !== current.metadata.offsetTop
        ) {
          set({
            frame: {
              seq: current.seq,
              width: decoded.width,
              height: decoded.height,
              metadata: current.metadata,
            },
          })
        } else {
          // Same geometry: keep the snapshot (no re-render per frame), update in place.
          f.seq = current.seq
          f.metadata = current.metadata
        }
      } catch {
        // An undecodable frame is acked and skipped.
      }
      raw({ type: "ack", seq: current.seq })
      next = waiting
      waiting = null
    }
    decoding = false
  }

  function flush() {
    flushTimer = undefined
    const now = Date.now()
    while (sent.length && now - sent[0] >= 1000) sent.shift()
    while (queue.length && sent.length < budget) {
      const message = queue.shift()!
      sent.push(now)
      raw(message)
    }
    if (queue.length) flushTimer = setTimeout(flush, 1000 - (now - sent[0]))
  }

  return {
    subscribe(listener) {
      listeners.add(listener)
      return () => listeners.delete(listener)
    },
    getSnapshot: () => snapshot,
    getServerSnapshot: () => server,
    start() {
      if (running) return
      running = true
      if (snapshot.state === "ended" || snapshot.state === "failed") return
      if (snapshot.state === "reconnecting" && retryTimer) return
      set({ state: snapshot.frame ? "reconnecting" : "connecting" })
      connect()
    },
    stop() {
      running = false
      clearTimers()
      clearTimeout(errorTimer)
      detach()
      queue = []
    },
    retry() {
      if (snapshot.failure && snapshot.failure !== "unreachable") return
      attempt = 0
      running = true
      clearTimers()
      set({ state: "connecting", failure: null, reason: null, retryIn: 0 })
      connect()
    },
    image: () => image,
    setRenderer(next) {
      renderer = next
      if (next && image && snapshot.frame) next(image, snapshot.frame.metadata)
    },
    setViewport(width, height) {
      viewport = { width, height }
      clearTimeout(configureTimer)
      configureTimer = setTimeout(() => configure(), 200)
    },
    selectTarget(targetId) {
      if (targetId === snapshot.targetId) return
      raw({ type: "selectTarget", targetId })
      set({ targetId, page: pageFor(targetId, snapshot.targets) })
    },
    send(message) {
      if (snapshot.state !== "live" || snapshot.mode !== "interactive") return
      if (message.type === "newTarget")
        before = new Set(snapshot.targets.map((t) => t.targetId))
      // Only the queue's last message coalesces, so the order of presses and moves holds.
      if (COALESCE(message) && queue.length) {
        const i = queue.length - 1
        const last = queue[i]
        if (
          last.type === message.type &&
          "event" in last &&
          "event" in message &&
          last.event === message.event
        ) {
          const prev = queue[i]
          if (
            message.type === "mouse" &&
            prev.type === "mouse" &&
            message.event === "mouseWheel"
          ) {
            queue[i] = {
              ...message,
              deltaX: prev.deltaX + message.deltaX,
              deltaY: prev.deltaY + message.deltaY,
            }
          } else {
            queue[i] = message
          }
          return
        }
      }
      queue.push(message)
      if (!flushTimer) flush()
    },
    clearError() {
      clearTimeout(errorTimer)
      set({ error: null })
    },
    on(event, handler) {
      handlers[event].add(handler as never)
      return () => handlers[event].delete(handler as never)
    },
  }
}

/** The targets a tab strip shows: the runner sends only pages, other types are skipped. */
export function visibleTargets(targets: LiveViewTarget[]): LiveViewTarget[] {
  return targets.filter((t) => t.type === "page")
}
