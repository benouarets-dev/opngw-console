/** What a Server-Sent Events subscription has seen so far. */
export interface StreamState<T> {
  value: T
  /** The reason the stream gave up, from its `error` event. */
  error: string | null
  /** The connection is closed (finished, failed or cut); it is not reopened by itself. */
  ended: boolean
}

interface Entry<T> {
  source: EventSource | null
  state: StreamState<T>
  listeners: Set<() => void>
}

/**
 * A store of one Server-Sent Events stream per URL for `useSyncExternalStore`: the first
 * subscriber opens the EventSource, the last one closes it. Every event of the named kinds folds
 * into the value with `reduce` (which gets the kind as well); each change is a new state object,
 * so React sees it. A closed connection is not
 * reopened automatically (the browser would replay the stream from the start); `restart` does it.
 */
export function eventStore<T>(
  events: string | readonly string[],
  initial: T,
  reduce: (value: T, data: string, event: string) => T
) {
  const kinds = typeof events === "string" ? [events] : events
  const entries = new Map<string, Entry<T>>()
  const empty: StreamState<T> = { value: initial, error: null, ended: false }
  const emit = (entry: Entry<T>) => entry.listeners.forEach((l) => l())

  function open(url: string, entry: Entry<T>) {
    const source = new EventSource(url)
    entry.source = source
    for (const kind of kinds) {
      source.addEventListener(kind, (message) => {
        entry.state = {
          ...entry.state,
          value: reduce(entry.state.value, String(message.data), kind),
        }
        emit(entry)
      })
    }
    source.addEventListener("error", (message) => {
      // A named `error` event carries the reason; a failed or finished connection has none.
      const reason =
        message instanceof MessageEvent && message.data
          ? String(message.data)
          : null
      source.close()
      if (entry.source === source) entry.source = null
      entry.state = {
        ...entry.state,
        error: reason ?? entry.state.error,
        ended: true,
      }
      emit(entry)
    })
  }

  return {
    subscribe(url: string, listener: () => void) {
      let entry = entries.get(url)
      if (!entry) {
        entry = { source: null, state: empty, listeners: new Set() }
        entries.set(url, entry)
        open(url, entry)
      }
      const own = entry
      own.listeners.add(listener)
      return () => {
        own.listeners.delete(listener)
        if (own.listeners.size === 0) {
          own.source?.close()
          entries.delete(url)
        }
      }
    },
    snapshot(url: string): StreamState<T> {
      return entries.get(url)?.state ?? empty
    },
    empty,
    /** Starts the stream again from scratch (after it ended). */
    restart(url: string) {
      const entry = entries.get(url)
      if (!entry) return
      entry.source?.close()
      entry.state = empty
      open(url, entry)
      emit(entry)
    },
  }
}
