interface BroadcastClient {
  readyState: number
  sessionId?: string | null
  send(payload: string): void
}

interface BroadcastSessions {
  /**
   * May return a promise that settles once the subscription is active (Valkey);
   * `onResubscribed` runs each time it is active again after a subscriber reconnect.
   */
  subscribeToBroadcast?: (
    channel: string,
    handler: (message: unknown) => void,
    options?: { onResubscribed?: () => void },
  ) => void | Promise<void>
}

/**
 * Opt-in readiness handling for activities that must not miss a cross-instance update.
 * Valkey does not replay messages published before a subscription is active, so a
 * socket that opened (and read state) before then can miss one.
 */
export interface BroadcastSubscriptionOptions {
  /**
   * Runs once the session's subscription is confirmed active, and again each time it is
   * re-activated after a subscriber reconnect. Use it to tell the session's local sockets
   * to re-read state. Not called for stores that subscribe synchronously (in-memory).
   * With this option, a failed subscription is retried with backoff while a local
   * socket for the session remains, and otherwise on the next `ensure` call.
   */
  onActive?: (sessionId: string) => void
  /** Base retry delay after a failed subscription (doubles per failure, capped). Default 1000 ms. */
  retryBaseMs?: number
}

const SUBSCRIBE_RETRY_MAX_MS = 30_000

interface BroadcastWsRouter {
  wss: {
    clients: Iterable<BroadcastClient>
  }
}

export type BroadcastForwardPredicate = (client: BroadcastClient, message: unknown) => boolean

/**
 * Maps a raw cross-instance broadcast envelope to the client-facing payload.
 * Use it to strip routing metadata (audience, origin, …) so a socket receives
 * the same shape whether delivery was local or via pub/sub. Defaults to identity.
 */
export type BroadcastMessageTransform = (message: unknown) => unknown

/**
 * Utility helpers for activity-level broadcast subscriptions.
 */

/**
 * Creates an ensureBroadcastSubscription helper for a given sessions store + ws router.
 * @param sessions Session store (may expose subscribeToBroadcast)
 * @param ws WebSocket router returned by createWsRouter
 * @returns Function that ensures per-session subscription at most once
 */
export function createBroadcastSubscriptionHelper(
  sessions: BroadcastSessions,
  ws: BroadcastWsRouter,
  shouldForward: BroadcastForwardPredicate = () => true,
  transformMessage: BroadcastMessageTransform = (message) => message,
  options: BroadcastSubscriptionOptions = {},
) {
  const subscribedSessions = new Set<string>()
  // One handler per session, reused on a retry: the store keeps a handler added by a
  // failed attempt, so a new one would forward every message twice.
  const handlers = new Map<string, (message: unknown) => void>()
  const { onActive, retryBaseMs = 1000 } = options

  const hasOpenLocalSocket = (sessionId: string): boolean => {
    for (const client of ws.wss.clients) {
      if (client.readyState === 1 && client.sessionId === sessionId) return true
    }
    return false
  }

  const notifyActive = (sessionId: string): void => {
    try {
      onActive?.(sessionId)
    } catch (err) {
      console.error(JSON.stringify({ event: 'broadcast.on-active-failed', sessionId, error: String(err) }))
    }
  }

  /** Waits for an async subscription; on failure forgets it so it is subscribed again. */
  const trackReadiness = (sessionId: string, result: void | Promise<void>, failures: number): void => {
    if (!(result instanceof Promise)) return
    if (onActive == null) {
      // Not tracked (the store logs a failure), but never an unhandled rejection.
      result.catch(() => {})
      return
    }
    result.then(
      () => notifyActive(sessionId),
      (err: unknown) => {
        subscribedSessions.delete(sessionId)
        const delayMs = Math.min(SUBSCRIBE_RETRY_MAX_MS, retryBaseMs * 2 ** failures)
        console.error(JSON.stringify({ event: 'broadcast.subscribe-failed', sessionId, delayMs, error: String(err) }))
        const timer = setTimeout(() => {
          if (!subscribedSessions.has(sessionId) && hasOpenLocalSocket(sessionId)) subscribe(sessionId, failures + 1)
        }, delayMs)
        timer.unref?.()
      },
    )
  }

  const forwarderFor = (sessionId: string): ((message: unknown) => void) => {
    const existing = handlers.get(sessionId)
    if (existing) return existing
    const handler = (message: unknown): void => {
      // `shouldForward` inspects the raw envelope (audience/origin); clients get
      // the transformed shape so local and pub/sub delivery look identical.
      // Broadcast payloads can originate from other instances/builds: treat the
      // transform + serialization as untrusted and fail closed for this one
      // message rather than throwing out of the subscription handler.
      let payload: string
      try {
        payload = JSON.stringify(transformMessage(message))
      } catch (err) {
        console.error(JSON.stringify({ event: 'broadcast.transform-failed', sessionId, error: String(err) }))
        return
      }
      for (const client of ws.wss.clients) {
        if (client.readyState === 1 && client.sessionId === sessionId) {
          try {
            if (!shouldForward(client, message)) continue
            client.send(payload)
          } catch (err) {
            console.error(JSON.stringify({ event: 'broadcast.forward-failed', sessionId, error: String(err) }))
          }
        }
      }
    }
    handlers.set(sessionId, handler)
    return handler
  }

  const subscribe = (sessionId: string, failures: number): void => {
    if (sessions?.subscribeToBroadcast == null) return
    const channel = `session:${sessionId}:broadcast`
    try {
      const result = sessions.subscribeToBroadcast(
        channel,
        forwarderFor(sessionId),
        onActive == null ? undefined : { onResubscribed: () => notifyActive(sessionId) },
      )
      subscribedSessions.add(sessionId)
      trackReadiness(sessionId, result, failures)
    } catch (err) {
      console.error(`Failed to subscribe to broadcast channel ${channel}:`, err)
    }
  }

  return function ensureBroadcastSubscription(sessionId: string | null): void {
    if (sessions?.subscribeToBroadcast == null || sessionId == null || subscribedSessions.has(sessionId)) {
      return
    }
    subscribe(sessionId, 0)
  }
}
