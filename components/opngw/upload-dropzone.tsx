"use client"

import {
  AlertCircleIcon,
  CheckIcon,
  RotateCwIcon,
  UploadCloudIcon,
  XIcon,
} from "lucide-react"
import * as React from "react"
import { toast } from "sonner"

import {
  type Action,
  ActionForm,
  type FormState,
} from "@/components/opngw/action-form"
import { Alert, AlertDescription } from "@/components/ui/alert"
import { Button } from "@/components/ui/button"
import { Spinner } from "@/components/ui/spinner"
import { cn } from "@/lib/utils"

/** The texts of the dropzone. */
export interface UploadDropzoneLabels {
  title: string
  hint: string
  choose: string
  upload: string
  uploading: string
  uploaded: string
  remove: string
  /** Direct uploads: a file waiting for its turn. */
  queued?: string
  /** Direct uploads: a chosen file not yet started. */
  ready?: string
  /** Direct uploads: cancel a running upload (`{name}`). */
  cancel?: string
  /** Direct uploads: a canceled upload. */
  canceled?: string
  /** Direct uploads: try a failed or canceled upload again (`{name}`). */
  retry?: string
  /** Direct uploads: a failed upload; `{status}` is the HTTP status. */
  failed?: string
  /** Direct uploads: a file over `maxSize`; `{size}` is the limit. */
  tooLarge?: string
  /** Direct uploads: while `onComplete` registers the uploads. */
  completing?: string
  /** Direct uploads: progress of a file, `{percent}`. */
  progress?: string
}

export const UPLOAD_DROPZONE_LABELS: UploadDropzoneLabels = {
  title: "Drop files here",
  hint: "or choose them; up to 10 files of 25 MB.",
  choose: "Choose files",
  upload: "Upload",
  uploading: "Uploading…",
  uploaded: "Uploaded",
  remove: "Remove",
  queued: "Waiting",
  ready: "Ready",
  cancel: "Cancel upload of {name}",
  canceled: "Canceled",
  retry: "Retry upload of {name}",
  failed: "Failed ({status})",
  tooLarge: "Larger than {size}",
  completing: "Saving…",
  progress: "{percent} %",
}

/** What the browser knows of a file before it is sent (plain data, fine for a Server Action). */
export interface UploadFileInfo {
  name: string
  size: number
  type: string
  lastModified: number
}

/**
 * Where one file goes. `PUT` sends the file as the body (presigned S3/R2 PUT URLs); `POST` sends
 * a multipart form with `fields` first and the file last under `fileField` (presigned POST
 * policies, plain upload endpoints). With `chunkSize` the target is a tus endpoint: `POST`
 * (default) creates the upload there, `PATCH` names an upload URL that already exists.
 */
export interface UploadTarget {
  url: string
  method?: "PUT" | "POST" | "PATCH"
  headers?: Record<string, string>
  /** Form fields sent before the file (POST). */
  fields?: Record<string, string>
  /** The form field of the file (POST); defaults to `file`. */
  fileField?: string
}

/** One HTTP request of an upload, as a transport receives it. */
export interface UploadRequest {
  url: string
  method: "PUT" | "POST" | "PATCH" | "HEAD"
  headers: Record<string, string>
  body: Blob | FormData | null
  signal: AbortSignal
  /** Bytes of this request's body sent so far. */
  onProgress: (loaded: number, total: number) => void
}

/** The answer to an upload request; header names are lowercase. */
export interface UploadResponse {
  status: number
  headers: Record<string, string>
  body: string
}

/** Sends one upload request; `xhrUploadTransport` by default, a fake one in tests and docs. */
export type UploadTransport = (
  request: UploadRequest
) => Promise<UploadResponse>

/** A finished upload, as `onComplete` receives it (plain data, fine for a Server Action). */
export interface UploadedFile extends UploadFileInfo {
  /** The URL the file went to (the tus upload URL in chunked mode). */
  url: string
  /** The last response. */
  response: UploadResponse
}

/**
 * The default transport: an XMLHttpRequest, whose upload progress events drive the progress bars.
 * A cross-origin bucket must allow the method and, for tus, expose `Location` and `Upload-Offset`.
 */
export const xhrUploadTransport: UploadTransport = (request) =>
  new Promise((resolve, reject) => {
    const xhr = new XMLHttpRequest()
    xhr.open(request.method, request.url)
    for (const [k, v] of Object.entries(request.headers))
      xhr.setRequestHeader(k, v)
    xhr.upload.onprogress = (event) =>
      request.onProgress(event.loaded, event.total)
    xhr.onload = () => {
      const headers: Record<string, string> = {}
      for (const line of xhr
        .getAllResponseHeaders()
        .trim()
        .split(/[\r\n]+/)) {
        const at = line.indexOf(":")
        if (at > 0)
          headers[line.slice(0, at).trim().toLowerCase()] = line
            .slice(at + 1)
            .trim()
      }
      resolve({ status: xhr.status, headers, body: xhr.responseText })
    }
    xhr.onerror = () => reject(new Error("Network error"))
    const abort = () => xhr.abort()
    xhr.onabort = () => reject(new DOMException("Aborted", "AbortError"))
    if (request.signal.aborted)
      return reject(new DOMException("Aborted", "AbortError"))
    request.signal.addEventListener("abort", abort, { once: true })
    xhr.send(request.body)
  })

type Status = "ready" | "queued" | "uploading" | "done" | "error" | "canceled"

interface Entry {
  id: string
  file: File
  status: Status
  loaded: number
  error?: string
  /** No retry (too large). */
  fatal?: boolean
}

const size = (bytes: number) =>
  bytes < 1024 * 1024
    ? `${Math.max(1, Math.round(bytes / 1024))} KB`
    : `${(bytes / 1024 / 1024).toFixed(1)} MB`

const fill = (text: string, values: Record<string, string | number>) =>
  text.replace(/\{(\w+)\}/g, (_, key: string) => String(values[key] ?? ""))

const info = (file: File): UploadFileInfo => ({
  name: file.name,
  size: file.size,
  type: file.type,
  lastModified: file.lastModified,
})

const base64 = (text: string) =>
  btoa(String.fromCharCode(...new TextEncoder().encode(text)))

class UploadError extends Error {
  constructor(readonly status: number) {
    super(String(status))
  }
}

const ok = (status: number) => status >= 200 && status < 300

/** Sends a whole file in one request (presigned PUT or multipart POST). */
async function sendWhole(
  file: File,
  target: UploadTarget,
  transport: UploadTransport,
  signal: AbortSignal,
  progress: (loaded: number) => void
) {
  const method = target.method ?? "POST"
  let body: Blob | FormData = file
  const headers = { ...target.headers }
  if (method === "POST") {
    const form = new FormData()
    for (const [k, v] of Object.entries(target.fields ?? {})) form.append(k, v)
    form.append(target.fileField ?? "file", file)
    body = form
  } else if (file.type && !headers["Content-Type"]) {
    headers["Content-Type"] = file.type
  }
  const response = await transport({
    url: target.url,
    method,
    headers,
    body,
    signal,
    onProgress: (loaded, total) =>
      progress(total ? (loaded / total) * file.size : loaded),
  })
  if (!ok(response.status)) throw new UploadError(response.status)
  progress(file.size)
  return { url: target.url, response }
}

/**
 * Sends a file in `chunkSize` pieces with the tus protocol (1.0.0): creates the upload (POST with
 * Upload-Length) unless the target is an upload URL (PATCH), asks the server for its offset with
 * HEAD when resuming, then PATCHes the rest from that offset. `resume` keeps the upload URL, so a
 * retry continues where the last attempt stopped.
 */
async function sendChunked(
  file: File,
  target: UploadTarget,
  chunkSize: number,
  transport: UploadTransport,
  signal: AbortSignal,
  progress: (loaded: number) => void,
  resume: { url?: string }
) {
  const base = { ...target.headers, "Tus-Resumable": "1.0.0" }
  const quiet = () => {}
  let offset = 0
  let response: UploadResponse | undefined
  if (!resume.url && (target.method ?? "POST") === "POST") {
    response = await transport({
      url: target.url,
      method: "POST",
      headers: {
        ...base,
        "Upload-Length": String(file.size),
        "Upload-Metadata": `filename ${base64(file.name)},filetype ${base64(file.type || "application/octet-stream")}`,
      },
      body: null,
      signal,
      onProgress: quiet,
    })
    if (!ok(response.status) || !response.headers.location)
      throw new UploadError(response.status)
    resume.url = new URL(response.headers.location, target.url).href
  } else {
    resume.url ??= target.url
    response = await transport({
      url: resume.url,
      method: "HEAD",
      headers: base,
      body: null,
      signal,
      onProgress: quiet,
    })
    if (!ok(response.status)) throw new UploadError(response.status)
    offset = Number(response.headers["upload-offset"] ?? 0)
  }
  progress(offset)
  while (offset < file.size) {
    const chunk = file.slice(offset, offset + chunkSize)
    const start = offset
    response = await transport({
      url: resume.url,
      method: "PATCH",
      headers: {
        ...base,
        "Upload-Offset": String(start),
        "Content-Type": "application/offset+octet-stream",
      },
      body: chunk,
      signal,
      onProgress: (loaded) => progress(start + loaded),
    })
    if (!ok(response.status)) throw new UploadError(response.status)
    offset = Number(response.headers["upload-offset"] ?? start + chunk.size)
    progress(offset)
  }
  return { url: resume.url, response }
}

function DropArea({
  labels,
  accept,
  name,
  inputRef,
  onDropFiles,
  onChooseFiles,
}: {
  labels: UploadDropzoneLabels
  accept?: string
  name?: string
  inputRef?: React.Ref<HTMLInputElement>
  onDropFiles: (files: File[]) => void
  onChooseFiles: (input: HTMLInputElement) => void
}) {
  const [over, setOver] = React.useState(false)
  return (
    <label
      onDragOver={(event) => {
        event.preventDefault()
        setOver(true)
      }}
      onDragLeave={() => setOver(false)}
      onDrop={(event) => {
        event.preventDefault()
        setOver(false)
        onDropFiles([...event.dataTransfer.files])
      }}
      className={cn(
        "flex cursor-pointer flex-col items-center justify-center gap-2 rounded-xl border border-dashed bg-muted/30 px-6 py-8 text-center transition-colors hover:bg-muted/60",
        "has-[input:focus-visible]:ring-3 has-[input:focus-visible]:ring-ring/50",
        over && "border-primary bg-muted"
      )}
    >
      <UploadCloudIcon aria-hidden className="size-7 text-muted-foreground" />
      <span className="text-sm font-medium">{labels.title}</span>
      <span className="text-xs text-muted-foreground">{labels.hint}</span>
      <input
        ref={inputRef}
        type="file"
        name={name}
        multiple
        accept={accept}
        className="sr-only"
        aria-label={labels.choose}
        onChange={(event) => onChooseFiles(event.currentTarget)}
      />
    </label>
  )
}

/**
 * Upload by drag and drop or by choosing, in two modes. Server Action mode (the default,
 * `upload`): the chosen files are listed (and can be removed) before
 * "Upload" submits them as `files` to `upload`, together with the hidden fields in `children`
 * (e.g. the folder). Dropping replaces the input's files through a DataTransfer, so the form
 * stays a plain multipart form that works with Server Actions.
 *
 * Direct mode (`uploadUrl` or `getUploadTarget`): each file goes straight from the browser to
 * storage (a presigned PUT or POST, or a plain upload endpoint), so large files never pass
 * through the Next.js server. Every file shows its progress (XMLHttpRequest upload events) and
 * can be canceled, retried after an error, or removed. `onUploaded(file, response)` runs per
 * file; `onComplete(uploads)` runs once all files of a batch are uploaded and may be a Server
 * Action that registers them (e.g. a Stream video); an `{ error }` it returns is shown.
 *
 * Chunked uploads: with `chunkSize` the direct mode speaks tus 1.0 (create with POST, resume with
 * HEAD and the `Upload-Offset` header, send PATCH chunks), so a retry continues where it
 * stopped. Without it, a file goes in one request, which is what S3/R2 presigned URLs accept.
 *
 * Server-first: `uploadUrl`, `chunkSize`, `maxSize` and the texts are plain data, and
 * `getUploadTarget` and `onComplete` may be Server Actions; `getUploadTarget` therefore receives
 * the file's name, size and type rather than the File, which a Server Action would upload.
 */
export function UploadDropzone({
  upload,
  uploadUrl,
  uploadMethod = "POST",
  getUploadTarget,
  chunkSize,
  transport = xhrUploadTransport,
  onUploaded,
  onComplete,
  autoStart = false,
  concurrency = 3,
  maxSize,
  accept,
  maxFiles = 10,
  children,
  labels: custom,
  className,
}: {
  /** Server Action mode: receives the files as `files` plus the hidden fields. */
  upload?: Action
  /** Direct mode: every file goes to this URL (`uploadMethod`, POST multipart by default). */
  uploadUrl?: string
  /** The method for `uploadUrl`: `POST` (multipart, field `file`) or `PUT` (raw body). */
  uploadMethod?: "PUT" | "POST"
  /** Direct mode: where a file goes, e.g. a presigned URL from a Server Action. */
  getUploadTarget?: (
    file: UploadFileInfo
  ) => Promise<UploadTarget> | UploadTarget
  /** Direct mode: sends files with tus in pieces of this many bytes (resumable). */
  chunkSize?: number
  /** Direct mode: sends the requests; defaults to `xhrUploadTransport`. */
  transport?: UploadTransport
  /** Direct mode: called after each file is uploaded. */
  onUploaded?: (file: File, response: UploadResponse) => void
  /**
   * Direct mode: called once all files of a batch are uploaded, e.g. a Server Action that
   * registers them. A returned `{ error }` is shown.
   */
  onComplete?: (
    uploads: UploadedFile[]
  ) => Promise<FormState | void> | FormState | void
  /** Direct mode: starts uploading as soon as files are chosen. */
  autoStart?: boolean
  /** Direct mode: files uploaded at the same time. */
  concurrency?: number
  /** Direct mode: larger files are refused before uploading (bytes). */
  maxSize?: number
  /** The input's `accept`, e.g. `image/*,application/pdf,text/*`. */
  accept?: string
  maxFiles?: number
  /** Hidden fields sent along (Server Action mode). */
  children?: React.ReactNode
  labels?: Partial<UploadDropzoneLabels>
  className?: string
}) {
  const labels = {
    ...UPLOAD_DROPZONE_LABELS,
    ...custom,
  } as Required<UploadDropzoneLabels>
  if (uploadUrl || getUploadTarget) {
    return (
      <DirectUpload
        target={
          getUploadTarget ??
          (() => ({ url: uploadUrl as string, method: uploadMethod }))
        }
        chunkSize={chunkSize}
        transport={transport}
        onUploaded={onUploaded}
        onComplete={onComplete}
        autoStart={autoStart}
        concurrency={concurrency}
        maxSize={maxSize}
        accept={accept}
        maxFiles={maxFiles}
        labels={labels}
        className={className}
      />
    )
  }
  return (
    <ActionUpload
      upload={upload ?? (async () => ({ ok: true }))}
      accept={accept}
      maxFiles={maxFiles}
      labels={labels}
      className={className}
    >
      {children}
    </ActionUpload>
  )
}

function ActionUpload({
  upload,
  accept,
  maxFiles,
  children,
  labels,
  className,
}: {
  upload: Action
  accept?: string
  maxFiles: number
  children?: React.ReactNode
  labels: Required<UploadDropzoneLabels>
  className?: string
}) {
  const input = React.useRef<HTMLInputElement>(null)
  const [files, setFiles] = React.useState<File[]>([])
  const put = (list: File[]) => {
    const kept = list.slice(0, maxFiles)
    const transfer = new DataTransfer()
    kept.forEach((f) => transfer.items.add(f))
    if (input.current) input.current.files = transfer.files
    setFiles(kept)
  }
  return (
    <ActionForm
      action={upload}
      submit={labels.upload}
      pendingLabel={labels.uploading}
      success={labels.uploaded}
      onSuccess={() => setFiles([])}
      className={className}
      layout={({ outcome, button }) => (
        <div className="flex flex-col gap-3">
          {children}
          <DropArea
            labels={labels}
            accept={accept}
            name="files"
            inputRef={input}
            onDropFiles={(dropped) => put([...files, ...dropped])}
            onChooseFiles={(element) =>
              setFiles([...(element.files ?? [])].slice(0, maxFiles))
            }
          />
          {files.length > 0 && (
            <ul className="flex flex-col divide-y rounded-lg border text-sm">
              {files.map((file, i) => (
                <li
                  key={`${i}-${file.name}`}
                  className="flex items-center gap-3 px-3 py-1.5"
                >
                  <span className="min-w-0 flex-1 truncate">{file.name}</span>
                  <span className="text-xs text-muted-foreground tabular-nums">
                    {size(file.size)}
                  </span>
                  <button
                    type="button"
                    onClick={() => put(files.filter((_, k) => k !== i))}
                    className="rounded p-0.5 text-muted-foreground hover:bg-muted hover:text-foreground"
                  >
                    <XIcon className="size-3.5" />
                    <span className="sr-only">
                      {labels.remove} {file.name}
                    </span>
                  </button>
                </li>
              ))}
            </ul>
          )}
          {outcome}
          {files.length > 0 && <div className="flex justify-end">{button}</div>}
        </div>
      )}
    />
  )
}

let nextId = 0

function DirectUpload({
  target,
  chunkSize,
  transport,
  onUploaded,
  onComplete,
  autoStart,
  concurrency,
  maxSize,
  accept,
  maxFiles,
  labels,
  className,
}: {
  target: (file: UploadFileInfo) => Promise<UploadTarget> | UploadTarget
  chunkSize?: number
  transport: UploadTransport
  onUploaded?: (file: File, response: UploadResponse) => void
  onComplete?: (
    uploads: UploadedFile[]
  ) => Promise<FormState | void> | FormState | void
  autoStart: boolean
  concurrency: number
  maxSize?: number
  accept?: string
  maxFiles: number
  labels: Required<UploadDropzoneLabels>
  className?: string
}) {
  const [entries, setEntries] = React.useState<Entry[]>([])
  // The queue runs outside React's render: the ref is the truth, the state its snapshot.
  const current = React.useRef<Entry[]>([])
  const controllers = React.useRef(new Map<string, AbortController>())
  const resumes = React.useRef(new Map<string, { url?: string }>())
  const results = React.useRef(new Map<string, UploadedFile>())
  const [completing, setCompleting] = React.useState(false)
  const [completeError, setCompleteError] = React.useState<string | null>(null)
  const [announcement, setAnnouncement] = React.useState("")

  const commit = (next: Entry[]) => {
    current.current = next
    setEntries(next)
  }
  const patch = (id: string, change: Partial<Entry>) =>
    commit(current.current.map((e) => (e.id === id ? { ...e, ...change } : e)))

  const finishBatch = async () => {
    const list = current.current
    if (list.some((e) => e.status === "queued" || e.status === "uploading"))
      return
    const uploaded = list
      .filter((e) => e.status === "done")
      .map((e) => results.current.get(e.id))
      .filter((u): u is UploadedFile => Boolean(u))
    if (
      uploaded.length === 0 ||
      list.some((e) => e.status === "error" && !e.fatal)
    )
      return
    for (const e of list) if (e.status === "done") results.current.delete(e.id)
    if (!onComplete) {
      toast.success(labels.uploaded)
      return
    }
    setCompleting(true)
    setCompleteError(null)
    try {
      const result = await onComplete(uploaded)
      if (result && result.error) setCompleteError(result.error)
      else toast.success(labels.uploaded)
    } catch (error) {
      setCompleteError(error instanceof Error ? error.message : String(error))
    } finally {
      setCompleting(false)
    }
  }

  const run = async (entry: Entry) => {
    const controller = new AbortController()
    controllers.current.set(entry.id, controller)
    patch(entry.id, { status: "uploading", error: undefined })
    const progress = (loaded: number) =>
      patch(entry.id, { loaded: Math.min(loaded, entry.file.size) })
    try {
      const where = await target(info(entry.file))
      const resume = resumes.current.get(entry.id) ?? {}
      resumes.current.set(entry.id, resume)
      const sent = chunkSize
        ? await sendChunked(
            entry.file,
            where,
            chunkSize,
            transport,
            controller.signal,
            progress,
            resume
          )
        : await sendWhole(
            entry.file,
            where,
            transport,
            controller.signal,
            progress
          )
      results.current.set(entry.id, {
        ...info(entry.file),
        url: sent.url,
        response: sent.response,
      })
      patch(entry.id, { status: "done", loaded: entry.file.size })
      setAnnouncement(`${entry.file.name}: ${labels.uploaded}`)
      onUploaded?.(entry.file, sent.response)
    } catch (error) {
      if (controller.signal.aborted) {
        patch(entry.id, { status: "canceled" })
        setAnnouncement(`${entry.file.name}: ${labels.canceled}`)
      } else {
        const message =
          error instanceof UploadError
            ? fill(labels.failed, { status: error.status })
            : error instanceof Error
              ? error.message
              : String(error)
        patch(entry.id, { status: "error", error: message })
        setAnnouncement(`${entry.file.name}: ${message}`)
      }
    } finally {
      controllers.current.delete(entry.id)
      pump()
    }
  }

  const pump = () => {
    let running = current.current.filter((e) => e.status === "uploading").length
    for (const entry of current.current) {
      if (running >= concurrency) break
      if (entry.status !== "queued") continue
      running++
      void run(entry)
    }
    void finishBatch()
  }

  const start = (ids?: string[]) => {
    commit(
      current.current.map((e) =>
        (ids ? ids.includes(e.id) : e.status === "ready") && !e.fatal
          ? { ...e, status: "queued" as const, loaded: e.loaded }
          : e
      )
    )
    setCompleteError(null)
    pump()
  }

  const add = (files: File[]) => {
    const room = Math.max(0, maxFiles - current.current.length)
    const added: Entry[] = files.slice(0, room).map((file) => {
      const tooLarge = maxSize !== undefined && file.size > maxSize
      return {
        id: `upload-${++nextId}`,
        file,
        status: tooLarge ? "error" : "ready",
        loaded: 0,
        error: tooLarge
          ? fill(labels.tooLarge, { size: size(maxSize) })
          : undefined,
        fatal: tooLarge,
      }
    })
    commit([...current.current, ...added])
    if (autoStart) start(added.filter((e) => !e.fatal).map((e) => e.id))
  }

  const cancel = (id: string) => {
    const controller = controllers.current.get(id)
    if (controller) controller.abort()
    else patch(id, { status: "canceled" })
  }

  const remove = (id: string) => {
    controllers.current.get(id)?.abort()
    resumes.current.delete(id)
    results.current.delete(id)
    commit(current.current.filter((e) => e.id !== id))
  }

  const ready = entries.filter((e) => e.status === "ready").length
  const busy = entries.some(
    (e) => e.status === "queued" || e.status === "uploading"
  )

  return (
    <div
      data-slot="upload-dropzone"
      data-mode="direct"
      className={cn("@container/upload flex flex-col gap-3", className)}
    >
      <DropArea
        labels={labels}
        accept={accept}
        onDropFiles={add}
        onChooseFiles={(element) => {
          add([...(element.files ?? [])])
          element.value = ""
        }}
      />
      {entries.length > 0 && (
        <ul className="flex flex-col divide-y rounded-lg border text-sm">
          {entries.map((entry) => {
            const percent = entry.file.size
              ? Math.round((entry.loaded / entry.file.size) * 100)
              : 100
            const moving =
              entry.status === "uploading" || entry.status === "queued"
            return (
              <li
                key={entry.id}
                data-status={entry.status}
                className="flex flex-col gap-1.5 px-3 py-2"
              >
                <div className="flex min-w-0 items-center gap-3">
                  <span className="min-w-0 flex-1 truncate">
                    {entry.file.name}
                  </span>
                  <span className="hidden text-xs text-muted-foreground tabular-nums @xs/upload:inline">
                    {size(entry.file.size)}
                  </span>
                  <span
                    className={cn(
                      "flex shrink-0 items-center gap-1 text-xs tabular-nums",
                      entry.status === "error"
                        ? "text-destructive"
                        : "text-muted-foreground"
                    )}
                  >
                    {entry.status === "uploading" &&
                      fill(labels.progress, { percent })}
                    {entry.status === "queued" && labels.queued}
                    {entry.status === "ready" && labels.ready}
                    {entry.status === "canceled" && labels.canceled}
                    {entry.status === "done" && (
                      <>
                        <CheckIcon aria-hidden className="size-3.5" />
                        {labels.uploaded}
                      </>
                    )}
                    {entry.status === "error" && (
                      <>
                        <AlertCircleIcon aria-hidden className="size-3.5" />
                        {entry.error}
                      </>
                    )}
                  </span>
                  {moving ? (
                    <Button
                      type="button"
                      variant="ghost"
                      size="icon-xs"
                      aria-label={fill(labels.cancel, {
                        name: entry.file.name,
                      })}
                      title={fill(labels.cancel, { name: entry.file.name })}
                      onClick={() => cancel(entry.id)}
                    >
                      <XIcon />
                    </Button>
                  ) : (
                    <>
                      {(entry.status === "error" ||
                        entry.status === "canceled") &&
                        !entry.fatal && (
                          <Button
                            type="button"
                            variant="ghost"
                            size="icon-xs"
                            aria-label={fill(labels.retry, {
                              name: entry.file.name,
                            })}
                            title={fill(labels.retry, {
                              name: entry.file.name,
                            })}
                            onClick={() => start([entry.id])}
                          >
                            <RotateCwIcon />
                          </Button>
                        )}
                      <Button
                        type="button"
                        variant="ghost"
                        size="icon-xs"
                        aria-label={`${labels.remove} ${entry.file.name}`}
                        title={labels.remove}
                        onClick={() => remove(entry.id)}
                      >
                        <XIcon />
                      </Button>
                    </>
                  )}
                </div>
                {(entry.status === "uploading" ||
                  (entry.status !== "done" && entry.loaded > 0)) && (
                  <div
                    role="progressbar"
                    aria-label={entry.file.name}
                    aria-valuemin={0}
                    aria-valuemax={100}
                    aria-valuenow={percent}
                    className="h-1 overflow-hidden rounded-full bg-muted"
                  >
                    <div
                      className={cn(
                        "h-full rounded-full transition-[width] motion-reduce:transition-none",
                        entry.status === "error"
                          ? "bg-destructive"
                          : entry.status === "canceled"
                            ? "bg-muted-foreground/40"
                            : "bg-primary"
                      )}
                      style={{ width: `${percent}%` }}
                    />
                  </div>
                )}
              </li>
            )
          })}
        </ul>
      )}
      {completeError && (
        <Alert variant="destructive">
          <AlertCircleIcon />
          <AlertDescription>{completeError}</AlertDescription>
        </Alert>
      )}
      <p aria-live="polite" className="sr-only">
        {announcement}
      </p>
      {(ready > 0 || busy || completing) && (
        <div className="flex justify-end">
          <Button
            type="button"
            disabled={busy || completing || ready === 0}
            focusableWhenDisabled
            aria-busy={busy || completing || undefined}
            onClick={() => start()}
          >
            {(busy || completing) && <Spinner data-icon="inline-start" />}
            {completing
              ? labels.completing
              : busy
                ? labels.uploading
                : labels.upload}
          </Button>
        </div>
      )}
    </div>
  )
}
