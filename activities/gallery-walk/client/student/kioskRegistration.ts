/**
 * Decides what a kiosk should do with the reviewee (station) id it restored from
 * localStorage, given the server's answer to
 * `GET /api/gallery-walk/:sessionId/feedback/:revieweeId`.
 *
 * Contract: a kiosk forgets its saved station ONLY when the server authoritatively
 * says the session exists but the station does not (200 with `reviewee: null`).
 * Everything else (network failure, 5xx, missing session, malformed body) keeps the
 * id. The kiosk must never clear its station because of a locally cached reviewee
 * list: that list lags behind registrations (HTTP reply vs websocket broadcast race,
 * missed broadcasts while reconnecting), and clearing on it sent registered students
 * back to the registration form, creating duplicate stations.
 */
export type StoredRevieweeDecision = 'keep' | 'clear'

export interface StoredRevieweeCheck {
  /** HTTP status, or null when the request failed before a response arrived. */
  status: number | null
  /** Parsed JSON body, if any. */
  body?: unknown
}

export function resolveStoredRevieweeDecision(check: StoredRevieweeCheck): StoredRevieweeDecision {
  if (check.status !== 200) return 'keep'
  const body = check.body
  if (body == null || typeof body !== 'object' || Array.isArray(body)) return 'keep'
  if (!Object.hasOwn(body, 'reviewee')) return 'keep'
  return (body as { reviewee?: unknown }).reviewee === null ? 'clear' : 'keep'
}
