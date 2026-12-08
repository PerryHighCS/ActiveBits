import { useCallback, useEffect, useMemo, useRef, useState, type FC, type MouseEvent, type PointerEvent } from 'react'
import { useLocation, useParams } from 'react-router'
import { useResilientWebSocket } from '@src/hooks/useResilientWebSocket'
import { useSessionEndedHandler } from '@src/hooks/useSessionEndedHandler'
import {
  buildSessionEntryParticipantStorageKey,
  isEntryParticipantTokenStored,
  persistEntryParticipantToken,
} from '@src/components/common/entryParticipantStorage'
import {
  persistSessionParticipantIdentity,
  resolveInitialEntryParticipantIdentity,
} from '@src/components/common/entryParticipantIdentityUtils'
import {
  buildSessionEntryParticipantSubmitApiUrl,
} from '@src/components/common/entryParticipantStorage'
import { persistWaitingRoomServerBackedHandoff } from '@src/components/common/waitingRoomHandoffUtils'
import { handleReturnedToWaitingRoom } from './returnedToWaitingRoomUtils.js'
import {
  REVEAL_SYNC_PROTOCOL_VERSION,
  assessRevealSyncProtocolCompatibility,
} from '../../shared/revealSyncProtocol.js'
import {
  resolveEmbeddedActivityLocation,
  type SyncDeckEmbeddedActivityLocation,
} from '../../shared/embeddedActivityIdentity.js'
import {
  resolveGroupedActivityIds,
  resolveGroupedPreloadRequestBatchInputs,
} from '../shared/groupedActivityRequests.js'
import { resolveSyncDeckStudentCloseDecision } from './reconnectUtils.js'
import ConnectionStatusDot from '../components/ConnectionStatusDot.js'
import { getStudentPresentationCompatibilityError } from '../shared/presentationUrlCompatibility.js'
import { isSyncDeckDebugEnabled } from '../shared/syncDebug.js'
import { shouldRetryInitialSocket } from '../shared/initialSocketRetry.js'
import {
  buildSyncDeckDocumentTitle,
  extractRevealMetadataTitle,
  isRevealIframeReadySignal,
} from '../shared/presentationMetadata.js'
import {
  consumeEmbeddedOverlayNavigationEvent,
  deriveEmbeddedOverlayVerticalNavigationCapabilities,
  resolveEmbeddedOverlayVerticalMoveAllowed,
  resolveOptimisticEmbeddedOverlayIndices,
  shouldHandleEmbeddedOverlayNavigationPointerDown,
  shouldNavigateEmbeddedOverlayOnPointerDown,
} from '../shared/embeddedOverlayNavigation.js'
import {
  SYNCDECK_EMBEDDED_ACTIVITY_IFRAME_ALLOW,
  SYNCDECK_IFRAME_SANDBOX,
  SYNCDECK_PRESENTATION_IFRAME_SANDBOX_WITH_UNSANDBOXED_POPUPS,
} from '../shared/iframeSandbox.js'
import { useEmbeddedOverlayNavigationInteraction } from '../shared/useEmbeddedOverlayNavigationInteraction.js'
import EmbeddedOverlayNavigationIcon from '../shared/EmbeddedOverlayNavigationIcon.js'
const isDevMode = import.meta.env?.DEV === true

interface SessionResponsePayload {
  session?: {
    data?: {
      presentationUrl?: unknown
      standaloneMode?: unknown
      embeddedActivities?: unknown
    }
  }
}

interface SyncDeckWsMessage {
  type?: unknown
  payload?: unknown
}

interface RevealSyncEnvelope {
  type?: unknown
  version?: unknown
  action?: unknown
  deckId?: unknown
  role?: unknown
  source?: unknown
  payload?: unknown
}

type ChalkboardRelayAction = 'chalkboardStroke' | 'chalkboardState'

interface RevealCommandPayload {
  [key: string]: unknown
}

interface RevealSyncStatePayload {
  capabilities?: unknown
  navigation?: unknown
  overview?: unknown
  storyboardDisplayed?: unknown
  open?: unknown
  isOpen?: unknown
  visible?: unknown
  revealState?: unknown
  studentBoundary?: unknown
}

interface RevealStateIndicesPayload {
  indices?: unknown
  navigation?: unknown
  studentBoundary?: unknown
}

interface RevealActivityRequestPayload {
  activityId?: unknown
  indices?: unknown
  stackRequests?: unknown
  standaloneEntry?: unknown
  activityOptions?: unknown
}

type SyncDeckDrawingToolMode = 'none' | 'chalkboard' | 'pen'

interface SyncDeckEmbeddedActivityRecord {
  childSessionId: string
  activityId: string
  startedAt: number
  owner: string
  location?: SyncDeckEmbeddedActivityLocation
}

type SyncDeckEmbeddedActivitiesMap = Record<string, SyncDeckEmbeddedActivityRecord>

interface SyncDeckEmbeddedInstancePosition {
  h: number
  v: number
}

interface SyncDeckEmbeddedLifecyclePayload {
  type: 'embedded-activity-start' | 'embedded-activity-end'
  instanceKey: string
  activityId?: string
  childSessionId: string
  entryParticipantToken?: string
  location?: SyncDeckEmbeddedActivityLocation
}

interface SyncDeckEmbeddedEntryResponse {
  childSessionId?: unknown
  entryParticipantToken?: unknown
}

export function shouldPersistRecoveredEmbeddedEntryResponse(params: {
  response: SyncDeckEmbeddedEntryResponse
  activeEmbeddedChildSessionId: string
}): { childSessionId: string; entryParticipantToken: string } | null {
  const childSessionId = typeof params.response.childSessionId === 'string' ? params.response.childSessionId.trim() : ''
  const entryParticipantToken = typeof params.response.entryParticipantToken === 'string'
    ? params.response.entryParticipantToken.trim()
    : ''

  if (!childSessionId || !entryParticipantToken) {
    return null
  }

  if (childSessionId !== params.activeEmbeddedChildSessionId) {
    return null
  }

  return {
    childSessionId,
    entryParticipantToken,
  }
}

export type SyncDeckStudentSyncState = 'solo' | 'synchronized' | 'behind' | 'ahead' | 'vertical'

interface NavigationCapabilities {
  canGoBack: boolean
  canGoForward: boolean
  canGoUp: boolean
  canGoDown: boolean
}

interface SyncDeckSoloOverlayRecord {
  activityId: string
  src?: string
  notice?: string
  selectedOptions?: Record<string, unknown>
  selectedOptionsComparisonKey?: string
}

type SyncDeckSoloOverlaysMap = Record<string, SyncDeckSoloOverlayRecord>

interface SyncDeckSoloActivityRequest {
  activityId: string
  indices: {
    h: number
    v: number
    f: number
  }
  standaloneEntry?: {
    enabled: boolean
    supportsDirectPath: boolean
    supportsPermalink: boolean
  }
  selectedOptions?: Record<string, unknown>
}

const CANONICAL_BOUNDARY_FRAGMENT_INDEX = -1
const MAX_PENDING_IFRAME_PAYLOADS = 25
const selectedOptionsComparisonKeyCache = new WeakMap<Record<string, unknown>, string>()

function compareIndices(a: { h: number; v: number; f: number }, b: { h: number; v: number; f: number }): number {
  if (a.h !== b.h) return a.h - b.h
  if (a.v !== b.v) return a.v - b.v
  return a.f - b.f
}

function toSlideEndBoundary(indices: { h: number; v: number; f: number }): { h: number; v: number; f: number } {
  return {
    h: indices.h,
    v: indices.v,
    f: CANONICAL_BOUNDARY_FRAGMENT_INDEX,
  }
}

function isWithinReleasedVerticalStack(
  indices: { h: number; v: number; f: number },
  boundary: { h: number; v: number; f: number },
): boolean {
  return indices.h === boundary.h && indices.v > boundary.v
}

function hasExceededReleasedBoundary(
  indices: { h: number; v: number; f: number },
  boundary: { h: number; v: number; f: number },
): boolean {
  if (isWithinReleasedVerticalStack(indices, boundary)) {
    return false
  }

  if (indices.h !== boundary.h) {
    return indices.h > boundary.h
  }

  if (indices.v !== boundary.v) {
    return indices.v > boundary.v
  }

  if (boundary.f === CANONICAL_BOUNDARY_FRAGMENT_INDEX) {
    return false
  }

  return indices.f > boundary.f
}

function resolveEffectiveBoundary(
  instructorIndices: { h: number; v: number; f: number } | null,
  setBoundary: { h: number; v: number; f: number } | null,
): { h: number; v: number; f: number } | null {
  if (!instructorIndices) {
    return setBoundary
  }
  if (!setBoundary) {
    return instructorIndices
  }

  return hasExceededReleasedBoundary(instructorIndices, setBoundary) ? instructorIndices : setBoundary
}

interface RevealCommandMessage {
  type: 'reveal-sync'
  version: string
  action: 'command'
  deckId: string | null
  role: 'instructor'
  source: 'reveal-iframe-sync'
  ts: number
  payload: {
    name: string
    payload?: Record<string, unknown>
  }
}

const WS_OPEN_READY_STATE = 1
const INITIAL_SOCKET_RETRY_DELAY_MS = 350
const EMBEDDED_ENTRY_RECOVERY_MAX_ATTEMPTS = 3
const EMBEDDED_ENTRY_RECOVERY_RETRY_DELAY_MS = 1_000
const EMBEDDED_ENTRY_RECOVERY_ATTEMPT_TIMEOUT_MS = 8_000
function isPlainObject(value: unknown): value is Record<string, unknown> {
  return value != null && typeof value === 'object' && !Array.isArray(value)
}

function isRevealSyncMessage(value: unknown): value is RevealSyncEnvelope {
  if (!isPlainObject(value)) {
    return false
  }

  return value.type === 'reveal-sync' && typeof value.action === 'string'
}

function normalizeActivityId(value: unknown): string | null {
  if (typeof value !== 'string') {
    return null
  }

  const trimmed = value.trim()
  return trimmed.length > 0 ? trimmed : null
}

function resolveSoloOverlaySlideKey(indices: { h: number; v: number }): string {
  return `${indices.h}:${indices.v}`
}

function normalizeStandaloneEntryContract(value: unknown): {
  enabled: boolean
  supportsDirectPath: boolean
  supportsPermalink: boolean
} | null {
  if (!isPlainObject(value)) {
    return null
  }

  return {
    enabled: value.enabled === true,
    supportsDirectPath: value.supportsDirectPath === true,
    supportsPermalink: value.supportsPermalink === true,
  }
}

function normalizeSelectedOptions(value: unknown): Record<string, unknown> | undefined {
  if (!isPlainObject(value)) {
    return undefined
  }

  const entries = Object.entries(value)
    .filter(([, optionValue]) => optionValue != null)
    .map(([key, optionValue]) => {
      if (typeof optionValue === 'string') {
        const trimmed = optionValue.trim()
        return trimmed.length > 0 ? ([key, trimmed] as const) : null
      }

      return [key, optionValue] as const
    })
    .filter((entry): entry is readonly [string, unknown] => entry !== null)

  if (entries.length === 0) {
    return undefined
  }

  return Object.fromEntries(entries)
}

function getSelectedOptionsComparisonKey(value: Record<string, unknown> | null | undefined): string {
  if (!value) {
    return 'null'
  }

  const cached = selectedOptionsComparisonKeyCache.get(value)
  if (cached) {
    return cached
  }

  const preparedHash = typeof value.h === 'string' ? value.h.trim() : ''
  const nextKey = preparedHash.length > 0 ? `h:${preparedHash}` : JSON.stringify(value)
  selectedOptionsComparisonKeyCache.set(value, nextKey)
  return nextKey
}

export function resolveStudentSoloActivityRequestInputs(
  rawPayload: unknown,
  fallbackStudentIndices: { h: number; v: number; f: number } | null,
): SyncDeckSoloActivityRequest[] {
  if (!isPlainObject(rawPayload)) {
    return []
  }

  const payload = rawPayload as RevealActivityRequestPayload

  const parseRequest = (requestPayload: unknown): SyncDeckSoloActivityRequest | null => {
    if (!isPlainObject(requestPayload)) {
      return null
    }

    const request = requestPayload as RevealActivityRequestPayload
    const activityId = normalizeActivityId(request.activityId)
    if (!activityId) {
      return null
    }

    const indices = normalizeIndices(request.indices) ?? fallbackStudentIndices
    if (!indices) {
      return null
    }

    const standaloneEntry = normalizeStandaloneEntryContract(request.standaloneEntry)
    const selectedOptions = normalizeSelectedOptions(request.activityOptions)

    return {
      activityId,
      indices,
      ...(standaloneEntry ? { standaloneEntry } : {}),
      ...(selectedOptions ? { selectedOptions } : {}),
    }
  }

  const requests: SyncDeckSoloActivityRequest[] = []
  const primary = parseRequest(payload)
  if (primary) {
    requests.push(primary)
  }

  if (Array.isArray(payload.stackRequests)) {
    for (const stackRequest of payload.stackRequests) {
      const parsed = parseRequest(stackRequest)
      if (parsed) {
        requests.push(parsed)
      }
    }
  }

  const dedupedBySlide = new Map<string, SyncDeckSoloActivityRequest>()
  for (const request of requests) {
    dedupedBySlide.set(resolveSoloOverlaySlideKey(request.indices), request)
  }

  return [...dedupedBySlide.values()]
}

export function resolveStudentSoloActivityRequest(
  rawPayload: unknown,
  fallbackStudentIndices: { h: number; v: number; f: number } | null,
): SyncDeckSoloActivityRequest | null {
  const requests = resolveStudentSoloActivityRequestInputs(rawPayload, fallbackStudentIndices)
  if (requests.length === 0) {
    return null
  }

  if (fallbackStudentIndices) {
    const matchingCurrentSlide = requests.find(
      (request) => request.indices.h === fallbackStudentIndices.h && request.indices.v === fallbackStudentIndices.v,
    )
    if (matchingCurrentSlide) {
      return matchingCurrentSlide
    }
  }

  return requests[0] ?? null
}

export function applyResolvedStandaloneEntryToSoloRequest(
  request: SyncDeckSoloActivityRequest,
  resolvedStandaloneEntry: SyncDeckSoloActivityRequest['standaloneEntry'] | null | undefined,
): SyncDeckSoloActivityRequest {
  if (request.standaloneEntry || !resolvedStandaloneEntry) {
    return request
  }

  return {
    ...request,
    standaloneEntry: resolvedStandaloneEntry,
  }
}

export function shouldRenderStudentOverlayNavigation(params: {
  activeEmbeddedActivity: SyncDeckEmbeddedActivityRecord | null
  activeSoloOverlay: SyncDeckSoloOverlayRecord | null
}): boolean {
  return params.activeEmbeddedActivity != null || params.activeSoloOverlay != null
}

export function getStudentOverlayBackdropClass(): string {
  return 'bg-white'
}

function getSoloOverlaySelectedOptionsComparisonKey(overlay: SyncDeckSoloOverlayRecord | null | undefined): string {
  if (!overlay) {
    return ''
  }

  if (typeof overlay.selectedOptionsComparisonKey === 'string' && overlay.selectedOptionsComparisonKey.length > 0) {
    return overlay.selectedOptionsComparisonKey
  }

  return getSelectedOptionsComparisonKey(overlay.selectedOptions)
}

export function buildStudentOverlayNavigationKeys(params: {
  embeddedActivities: SyncDeckEmbeddedActivitiesMap
  soloOverlays: SyncDeckSoloOverlaysMap
}): string[] {
  const embeddedKeys = Object.keys(params.embeddedActivities)
  const soloKeys = Object.entries(params.soloOverlays).flatMap(([slideKey, overlay]) => {
    const activityId = overlay.activityId.trim()
    return activityId.length > 0 ? [`${activityId}:${slideKey}`] : []
  })

  return [...new Set([...embeddedKeys, ...soloKeys])]
}

export function resolveCurrentSlideNavigationCapability(params: {
  iframeCapability: boolean | null
  capabilityIndices: { h: number; v: number; f: number } | null
  currentIndices: { h: number; v: number; f: number } | null
}): boolean | null {
  if (!params.currentIndices || !params.capabilityIndices) {
    return null
  }

  return params.capabilityIndices.h === params.currentIndices.h
    && params.capabilityIndices.v === params.currentIndices.v
    ? params.iframeCapability
    : null
}

export function applyStudentSoloActivityRequest(
  current: SyncDeckSoloOverlaysMap,
  request: SyncDeckSoloActivityRequest,
): SyncDeckSoloOverlaysMap {
  const slideKey = resolveSoloOverlaySlideKey(request.indices)
  const existingOverlay = current[slideKey]
  const standaloneEntry = request.standaloneEntry
  const supportsDirectStandalone = standaloneEntry
    ? standaloneEntry.enabled && standaloneEntry.supportsDirectPath
    : true
  const supportsActivityOwnedStandaloneLaunch = standaloneEntry?.enabled === true && standaloneEntry.supportsPermalink === true
  const selectedOptionsComparisonKey = getSelectedOptionsComparisonKey(request.selectedOptions)

  if (
    supportsActivityOwnedStandaloneLaunch
    && existingOverlay?.src
    && existingOverlay.activityId === request.activityId
    && getSoloOverlaySelectedOptionsComparisonKey(existingOverlay) === selectedOptionsComparisonKey
  ) {
    return current
  }

  const nextOverlay: SyncDeckSoloOverlayRecord = supportsDirectStandalone
    ? {
      activityId: request.activityId,
      src: `/solo/${encodeURIComponent(request.activityId)}`,
    }
    : supportsActivityOwnedStandaloneLaunch
      ? {
        activityId: request.activityId,
        notice: 'Launching solo activity…',
        ...(request.selectedOptions ? { selectedOptions: request.selectedOptions } : {}),
      }
    : {
      activityId: request.activityId,
      notice: 'This activity requires a live session.',
    }

  if (
    existingOverlay
    && existingOverlay.activityId === nextOverlay.activityId
    && existingOverlay.src === nextOverlay.src
    && existingOverlay.notice === nextOverlay.notice
    && getSoloOverlaySelectedOptionsComparisonKey(existingOverlay)
      === getSoloOverlaySelectedOptionsComparisonKey(nextOverlay)
  ) {
    return current
  }

  return {
    ...current,
    [slideKey]: nextOverlay,
  }
}

export function resolveInboundPayloadType(rawPayload: unknown): string {
  if (isPlainObject(rawPayload)) {
    const payloadType = typeof rawPayload.type === 'string' ? rawPayload.type : null
    const payloadAction = typeof rawPayload.action === 'string' ? rawPayload.action : null

    if (payloadType && payloadAction) {
      return `${payloadType}:${payloadAction}`
    }

    if (payloadType) {
      return payloadType
    }

    if (payloadAction) {
      return payloadAction
    }

    return 'object'
  }

  if (Array.isArray(rawPayload)) {
    return 'array'
  }

  if (rawPayload === null) {
    return 'null'
  }

  return typeof rawPayload
}

function isChalkboardRelayAction(action: unknown): action is ChalkboardRelayAction {
  return action === 'chalkboardStroke' || action === 'chalkboardState'
}

function toChalkboardCommandMessage(rawPayload: unknown): RevealCommandMessage | null {
  if (!isPlainObject(rawPayload)) {
    return null
  }

  const message = rawPayload as RevealSyncEnvelope
  const action = message.action
  const topLevelName = (rawPayload as { name?: unknown }).name

  if (message.type === 'reveal-sync' && action === 'command' && isPlainObject(message.payload)) {
    const commandPayload = message.payload as { name?: unknown; payload?: unknown }
    if (isChalkboardRelayAction(commandPayload.name)) {
      return buildBoundaryCommandEnvelope(message, commandPayload.name, isPlainObject(commandPayload.payload) ? commandPayload.payload : {})
    }
  }

  const resolvedAction =
    (isChalkboardRelayAction(action) ? action : null) ??
    (isChalkboardRelayAction(topLevelName) ? topLevelName : null)

  if (!resolvedAction) {
    return null
  }

  return buildBoundaryCommandEnvelope(
    message,
    resolvedAction,
    isPlainObject(message.payload) ? (message.payload as Record<string, unknown>) : {},
  )
}

function normalizeIndices(value: unknown): { h: number; v: number; f: number } | null {
  if (!isPlainObject(value)) {
    return null
  }

  const h = value.h
  const v = value.v
  const f = value.f

  if (typeof h !== 'number' || !Number.isFinite(h)) {
    return null
  }

  if (typeof v !== 'number' || !Number.isFinite(v)) {
    return null
  }

  const fragment = typeof f === 'number' && Number.isFinite(f) ? f : 0

  return {
    h,
    v,
    f: fragment,
  }
}

function extractIndicesFromRevealStateObject(value: unknown): { h: number; v: number; f: number } | null {
  const normalized = normalizeIndices(value)
  if (normalized) {
    return normalized
  }

  if (!isPlainObject(value)) {
    return null
  }

  const indexh = value.indexh
  const indexv = value.indexv
  const indexf = value.indexf

  if (typeof indexh !== 'number' || !Number.isFinite(indexh)) {
    return null
  }

  if (typeof indexv !== 'number' || !Number.isFinite(indexv)) {
    return null
  }

  return {
    h: indexh,
    v: indexv,
    f: typeof indexf === 'number' && Number.isFinite(indexf) ? indexf : 0,
  }
}

function buildBoundaryCommandEnvelope(
  message: RevealSyncEnvelope,
  name: string,
  payload?: Record<string, unknown>,
): RevealCommandMessage {
  return {
    type: 'reveal-sync',
    version: typeof message.version === 'string' ? message.version : REVEAL_SYNC_PROTOCOL_VERSION,
    action: 'command',
    deckId: typeof message.deckId === 'string' ? message.deckId : null,
    role: 'instructor',
    source: 'reveal-iframe-sync',
    ts: Date.now(),
    payload: payload ? { name, payload } : { name },
  }
}

function buildInstructorStatePayload(
  payload: Record<string, unknown>,
  fallbackIndices: { h: number; v: number; f: number } | null = null,
): Record<string, unknown> | null {
  const revealState = isPlainObject(payload.revealState) ? payload.revealState : null
  const navigation = isPlainObject(payload.navigation) ? payload.navigation : null
  const indices = extractIndicesFromRevealStateObject(payload.indices)
    ?? extractIndicesFromRevealStateObject(navigation?.current)
    ?? extractIndicesFromRevealStateObject(revealState)
    ?? extractIndicesFromRevealStateObject(payload)
    ?? fallbackIndices

  if (!indices) {
    return null
  }

  const pausedFromPayload = typeof payload.paused === 'boolean' ? payload.paused : null
  const pausedFromRevealState =
    typeof (revealState as { paused?: unknown } | null)?.paused === 'boolean'
      ? ((revealState as { paused?: unknown }).paused as boolean)
      : null
  const pausedState = pausedFromPayload ?? pausedFromRevealState

  return {
    ...(revealState ?? {}),
    indexh: indices.h,
    indexv: indices.v,
    indexf: indices.f,
    ...(typeof pausedState === 'boolean' ? { paused: pausedState } : {}),
  }
}

function buildClearBoundaryCommand(message: RevealSyncEnvelope): RevealCommandMessage {
  return buildBoundaryCommandEnvelope(message, 'clearBoundary')
}

/**
 * A boundary this host issues itself carries the exact position it allows. The
 * reveal-iframe-sync runtime stores the boundary per horizontal slide but keeps
 * the requested top-level fragment as an exact lock on that slide, so an
 * end-of-slide `f: -1` would hide every fragment the instructor has shown there.
 */
function buildOutboundSetStudentBoundaryCommand(
  indices: { h: number; v: number; f: number },
): Record<string, unknown> {
  return buildRevealCommandMessage('setStudentBoundary', {
    indices: {
      h: indices.h,
      v: indices.v,
      f: indices.f,
    },
  })
}

function buildSetStudentBoundaryCommand(
  message: RevealSyncEnvelope,
  fallbackInstructorIndices: { h: number; v: number; f: number } | null = null,
): RevealCommandMessage | null {
  const role = message.role
  if (typeof role === 'string' && role !== 'instructor') {
    return null
  }

  const payload = isPlainObject(message.payload) ? (message.payload as RevealStateIndicesPayload) : null
  if (!payload) {
    return null
  }

  const rawSetBoundary = normalizeIndices(payload.studentBoundary)
  const setBoundary = rawSetBoundary ? toSlideEndBoundary(rawSetBoundary) : null

  if (!setBoundary) {
    if (message.action === 'studentBoundaryChanged') {
      return buildClearBoundaryCommand(message)
    }

    return null
  }

  const instructorIndices = normalizeIndices(payload.indices) ?? fallbackInstructorIndices
  const effectiveBoundary = resolveEffectiveBoundary(instructorIndices, setBoundary)
  if (!effectiveBoundary) {
    return null
  }

  return buildBoundaryCommandEnvelope(message, 'setStudentBoundary', {
    indices: effectiveBoundary,
  })
}

export function toRevealBoundaryCommandMessage(
  rawPayload: unknown,
  fallbackInstructorIndices: { h: number; v: number; f: number } | null = null,
): RevealCommandMessage | null {
  if (!isPlainObject(rawPayload)) {
    return null
  }

  const message = rawPayload as RevealSyncEnvelope
  if (message.type !== 'reveal-sync') {
    return null
  }

  if (message.action === 'state') {
    return buildSetStudentBoundaryCommand(message, fallbackInstructorIndices)
  }

  if (message.action === 'studentBoundaryChanged') {
    if (!isPlainObject(message.payload)) {
      return null
    }

    return buildSetStudentBoundaryCommand(message, fallbackInstructorIndices)
  }

  return null
}

export function extractIndicesFromRevealStateMessage(rawPayload: unknown): { h: number; v: number; f: number } | null {
  if (!isPlainObject(rawPayload)) {
    return null
  }

  const legacyMessage = rawPayload as { type?: unknown; payload?: unknown }
  if (legacyMessage.type === 'slidechanged' && isPlainObject(legacyMessage.payload)) {
    const legacyPayload = legacyMessage.payload as { h?: unknown; v?: unknown; f?: unknown }
    return normalizeIndices({
      h: legacyPayload.h,
      v: legacyPayload.v,
      f: legacyPayload.f,
    })
  }

  const message = rawPayload as RevealSyncEnvelope
  if (message.type !== 'reveal-sync') {
    return null
  }

  if (!isPlainObject(message.payload)) {
    return null
  }

  if (message.action === 'command') {
    const commandPayload = message.payload as { name?: unknown; payload?: unknown }
    if (commandPayload.name === 'setState' && isPlainObject(commandPayload.payload)) {
      const statePayload = commandPayload.payload as { state?: unknown }
      // Read as the runtime will apply it, so an omitted fragment is -1 here too,
      // including in the syncInstructorPosition sent in place of a suppressed setState.
      return resolveRuntimeStateIndices(statePayload.state)
    }
  }

  if (message.action !== 'state' && message.action !== 'ready') {
    return null
  }

  const payload = message.payload as RevealStateIndicesPayload & {
    revealState?: unknown
  }
  return normalizeIndices(payload.indices)
    ?? (isPlainObject(payload.navigation)
      ? normalizeIndices((payload.navigation as { current?: unknown }).current)
      : null)
    ?? extractIndicesFromRevealStateObject(payload.revealState)
    ?? extractIndicesFromRevealStateObject(payload)
}

/**
 * Instructor position to use for boundary decisions after an inbound payload.
 * Besides the position-bearing messages `extractIndicesFromRevealStateMessage`
 * understands, an instructor `studentBoundaryChanged` envelope carries the
 * instructor's current `indices`; it must update the position before the grant is
 * evaluated, or a grant can be judged against a stale position. Anything else keeps
 * the previous position. This only feeds the boundary record; it does not make
 * students follow the instructor.
 */
export function resolveInboundInstructorIndices(
  rawPayload: unknown,
  previousIndices: { h: number; v: number; f: number } | null,
): { h: number; v: number; f: number } | null {
  const positionIndices = extractIndicesFromRevealStateMessage(rawPayload)
  if (positionIndices) {
    return positionIndices
  }
  if (isPlainObject(rawPayload)) {
    const message = rawPayload as RevealSyncEnvelope
    if (
      message.type === 'reveal-sync'
      && message.action === 'studentBoundaryChanged'
      && (typeof message.role !== 'string' || message.role === 'instructor')
      && isPlainObject(message.payload)
    ) {
      return normalizeIndices((message.payload as RevealStateIndicesPayload).indices) ?? previousIndices
    }
  }
  return previousIndices
}

const INSTRUCTOR_BOUNDARY_GRANT_COMMAND_NAMES = new Set(['setStudentBoundary', 'allowStudentForwardTo'])
const INSTRUCTOR_BOUNDARY_RESET_COMMAND_NAMES = new Set(['clearBoundary', 'syncToInstructor'])

/**
 * True for an instructor command that sets or clears the iframe's explicit
 * boundary directly (forwarded as-is, not converted from a state payload).
 * `syncToInstructor` is excluded: it is a position command that can be
 * suppressed for backtracked students, so callers check it after forwarding.
 */
export function isInstructorBoundaryMutationCommand(rawPayload: unknown): boolean {
  const name = extractRevealCommandName(rawPayload)
  return name != null && (INSTRUCTOR_BOUNDARY_GRANT_COMMAND_NAMES.has(name) || name === 'clearBoundary')
}

type BoundaryIndices = { h: number; v: number; f: number }

/**
 * Boundary state the student host owns for one presentation iframe.
 *
 * Owner: SyncDeckStudent. The instructor's explicit release and the host's own
 * issued boundary live in one record so neither is re-derived from whichever
 * message arrived last. The student's effective forward max is always derived
 * from the instructor position plus `instructorGrant`
 * (`resolveStudentEffectiveMaxPosition`), never stored separately.
 */
export interface StudentBoundaryState {
  /** Instructor-owned explicit release (end-of-slide form), or null when none is in effect. */
  instructorGrant: BoundaryIndices | null
  /**
   * Position of the boundary this host owns in the deck (one it sent, or one a
   * same-slide backtrack left in place), or null when the host owns none.
   */
  hostBoundary: BoundaryIndices | null
}

export const INITIAL_STUDENT_BOUNDARY_STATE: StudentBoundaryState = {
  instructorGrant: null,
  hostBoundary: null,
}

function isSameBoundaryPosition(a: BoundaryIndices | null, b: BoundaryIndices | null): boolean {
  if (a == null || b == null) {
    return a === b
  }
  return a.h === b.h && a.v === b.v && a.f === b.f
}


/**
 * The instructor's explicit release after an inbound instructor payload.
 *
 * Only payloads that state the instructor's boundary may change it: `state`,
 * `ready` and `studentBoundaryChanged` envelopes that include a `studentBoundary`
 * field (null clears it), and direct grant or clear commands. Everything else,
 * including boundary-free `setState` relays and chalkboard messages, keeps the
 * previous grant. A grant the instructor has moved past no longer applies.
 */
export function resolveInboundInstructorGrant(params: {
  rawPayload: unknown
  instructorIndices: BoundaryIndices | null
  previousGrant: BoundaryIndices | null
}): BoundaryIndices | null {
  const { rawPayload, instructorIndices, previousGrant } = params
  let grant = previousGrant

  if (isRevealSyncMessage(rawPayload) && isPlainObject(rawPayload.payload)) {
    const action = rawPayload.action
    const payload = rawPayload.payload as Record<string, unknown>
    if (action === 'state' || action === 'ready' || action === 'studentBoundaryChanged') {
      if (Object.hasOwn(payload, 'studentBoundary')) {
        const stated = normalizeIndices(payload.studentBoundary)
        grant = stated ? toSlideEndBoundary(stated) : null
      }
    } else if (action === 'command') {
      const name = typeof payload.name === 'string' ? payload.name : null
      if (name != null && INSTRUCTOR_BOUNDARY_GRANT_COMMAND_NAMES.has(name)) {
        const grantPayload = isPlainObject(payload.payload) ? payload.payload as { indices?: unknown } : null
        const stated = normalizeIndices(grantPayload?.indices ?? grantPayload)
        if (stated) {
          grant = toSlideEndBoundary(stated)
        }
      } else if (name != null && INSTRUCTOR_BOUNDARY_RESET_COMMAND_NAMES.has(name)) {
        grant = null
      }
    }
  }

  if (grant && instructorIndices && hasExceededReleasedBoundary(instructorIndices, grant)) {
    return null
  }
  return grant
}

/** The student's effective forward max: the instructor position, or a release ahead of it. */
export function resolveStudentEffectiveMaxPosition(
  instructorIndices: BoundaryIndices | null,
  instructorGrant: BoundaryIndices | null,
): BoundaryIndices | null {
  return resolveEffectiveBoundary(instructorIndices, instructorGrant)
}

export function toRevealCommandMessage(rawPayload: unknown): Record<string, unknown> | RevealCommandMessage | null {
  const chalkboardCommand = toChalkboardCommandMessage(rawPayload)
  if (chalkboardCommand != null) {
    return chalkboardCommand
  }

  if (!isPlainObject(rawPayload)) {
    return null
  }

  const legacyMessage = rawPayload as { type?: unknown; payload?: unknown }
  if (legacyMessage.type === 'slidechanged') {
    const indices = extractIndicesFromRevealStateMessage(rawPayload)
    if (!indices) {
      return null
    }

    return {
      type: 'reveal-sync',
      version: REVEAL_SYNC_PROTOCOL_VERSION,
      action: 'command',
      source: 'activebits-syncdeck-host',
      role: 'instructor',
      ts: Date.now(),
      payload: {
        name: 'setState',
        payload: {
          state: {
            indexh: indices.h,
            indexv: indices.v,
            indexf: indices.f,
          },
        },
      },
    }
  }

  const message = rawPayload as RevealSyncEnvelope
  if (message.type !== 'reveal-sync') {
    return null
  }

  if (message.action === 'command') {
    return rawPayload
  }

  if (message.action === 'paused') {
    return buildBoundaryCommandEnvelope(message, 'setState', {
      state: {
        paused: true,
      },
    })
  }

  if (message.action === 'resumed') {
    return buildBoundaryCommandEnvelope(message, 'setState', {
      state: {
        paused: false,
      },
    })
  }

  if (message.action !== 'state' || !isPlainObject(message.payload)) {
    return null
  }

  const statePayload = message.payload as Record<string, unknown>

  const mergedState = buildInstructorStatePayload(statePayload)
  if (!mergedState) {
    return null
  }

  return {
    type: 'reveal-sync',
    version: typeof message.version === 'string' ? message.version : REVEAL_SYNC_PROTOCOL_VERSION,
    action: 'command',
    deckId: typeof message.deckId === 'string' ? message.deckId : null,
    role: 'instructor',
    source: 'reveal-iframe-sync',
    ts: Date.now(),
    payload: {
      name: 'setState',
      payload: {
        state: mergedState,
      },
    },
  }
}

function buildRevealCommandMessage(name: string, payload: RevealCommandPayload): Record<string, unknown> {
  return {
    type: 'reveal-sync',
    version: REVEAL_SYNC_PROTOCOL_VERSION,
    action: 'command',
    source: 'activebits-syncdeck-host',
    role: 'student',
    ts: Date.now(),
    payload: {
      name,
      payload,
    },
  }
}

export function buildStudentRoleCommandMessage(
  role: 'student' | 'standalone' = 'student',
): Record<string, unknown> {
  return buildRevealCommandMessage('setRole', {
    role,
  })
}

export function buildStandaloneBootstrapCommandMessages(): Record<string, unknown>[] {
  return [
    buildStudentRoleCommandMessage('standalone'),
    buildRevealCommandMessage('clearBoundary', {}),
  ]
}

export function shouldQueuePayloadUntilIframeReady(rawPayload: unknown): boolean {
  if (!isRevealSyncMessage(rawPayload) || rawPayload.action !== 'command' || !isPlainObject(rawPayload.payload)) {
    return false
  }

  return rawPayload.payload.name !== 'setRole'
}

function resolvePendingIframePayloadCoalesceKey(rawPayload: unknown): string | null {
  if (!isRevealSyncMessage(rawPayload) || rawPayload.action !== 'command' || !isPlainObject(rawPayload.payload)) {
    return null
  }

  const name = rawPayload.payload.name
  if (name === 'setState') {
    return 'setState'
  }

  if (name === 'setStudentBoundary' || name === 'clearBoundary') {
    return 'boundary'
  }

  // Only the latest recorded instructor position matters; without a key, repeated
  // updates for a backtracked student would push earlier commands (a queued
  // boundary) out of the capped queue.
  if (name === 'syncInstructorPosition') {
    return 'syncInstructorPosition'
  }

  return null
}

export function enqueuePendingIframePayload(
  queue: unknown[],
  payload: unknown,
  maxQueueLength = MAX_PENDING_IFRAME_PAYLOADS,
): {
  queue: unknown[]
  coalesced: boolean
  droppedCount: number
} {
  const coalesceKey = resolvePendingIframePayloadCoalesceKey(payload)
  let coalesced = false
  let nextQueue = queue

  if (coalesceKey != null) {
    const existingIndex = nextQueue.findIndex((entry) => resolvePendingIframePayloadCoalesceKey(entry) === coalesceKey)
    if (existingIndex >= 0) {
      nextQueue = nextQueue.filter((_, index) => index !== existingIndex)
      coalesced = true
    }
  }

  nextQueue = [...nextQueue, payload]

  const safeMaxQueueLength = Number.isFinite(maxQueueLength) && maxQueueLength > 0
    ? Math.floor(maxQueueLength)
    : MAX_PENDING_IFRAME_PAYLOADS
  const droppedCount = Math.max(0, nextQueue.length - safeMaxQueueLength)
  if (droppedCount > 0) {
    nextQueue = nextQueue.slice(-safeMaxQueueLength)
  }

  return {
    queue: nextQueue,
    coalesced,
    droppedCount,
  }
}

function extractStoryboardDisplayed(data: unknown): boolean | null {
  const fromPayload = (payload: unknown): boolean | null => {
    if (payload == null || typeof payload !== 'object') {
      return null
    }

    const statePayload = payload as RevealSyncStatePayload
    if (typeof statePayload.overview === 'boolean') {
      return statePayload.overview
    }
    if (typeof statePayload.open === 'boolean') {
      return statePayload.open
    }
    if (typeof statePayload.isOpen === 'boolean') {
      return statePayload.isOpen
    }
    if (typeof statePayload.visible === 'boolean') {
      return statePayload.visible
    }
    if (typeof statePayload.storyboardDisplayed === 'boolean') {
      return statePayload.storyboardDisplayed
    }

    if (statePayload.revealState != null && typeof statePayload.revealState === 'object') {
      const revealState = statePayload.revealState as { storyboardDisplayed?: unknown }
      if (typeof revealState.storyboardDisplayed === 'boolean') {
        return revealState.storyboardDisplayed
      }
    }

    return null
  }

  const parseValue = (value: unknown): boolean | null => {
    if (value == null || typeof value !== 'object') {
      return null
    }

    const envelope = value as RevealSyncEnvelope
    if (envelope.type !== 'reveal-sync') {
      return null
    }

    if (envelope.action === 'storyboard-shown') {
      return true
    }
    if (envelope.action === 'storyboard-hidden') {
      return false
    }
    if (envelope.action === 'overview-shown') {
      return true
    }
    if (envelope.action === 'overview-hidden') {
      return false
    }

    if (envelope.action === 'state' || envelope.action === 'storyboard' || envelope.action === 'overview') {
      return fromPayload(envelope.payload)
    }

    return null
  }

  if (typeof data === 'string') {
    try {
      return parseValue(JSON.parse(data) as unknown)
    } catch {
      return null
    }
  }

  return parseValue(data)
}

function validatePresentationUrl(value: string): boolean {
  try {
    const parsed = new URL(value)
    return (parsed.protocol === 'http:' || parsed.protocol === 'https:') && parsed.hostname.length > 0
  } catch {
    return false
  }
}

function parseDrawingToolModePayload(payload: unknown): SyncDeckDrawingToolMode | null {
  if (!isPlainObject(payload) || payload.type !== 'syncdeck-tool-mode') {
    return null
  }

  if (payload.mode === 'chalkboard' || payload.mode === 'pen' || payload.mode === 'none') {
    return payload.mode
  }

  return null
}

export function buildStudentWebSocketUrl(params: {
  sessionId?: string | null
  presentationUrl?: string | null
  studentId?: string | null
  protocol?: string | null
  host?: string | null
}): string | null {
  const sessionId = typeof params.sessionId === 'string' ? params.sessionId.trim() : ''
  const presentationUrl = typeof params.presentationUrl === 'string' ? params.presentationUrl.trim() : ''
  const studentId = typeof params.studentId === 'string' ? params.studentId.trim() : ''
  const protocol = typeof params.protocol === 'string' ? params.protocol : ''
  const host = typeof params.host === 'string' ? params.host.trim() : ''

  if (!sessionId || !presentationUrl || !studentId || !host) {
    return null
  }

  const wsProtocol = protocol === 'https:' ? 'wss:' : 'ws:'
  const queryParams = new URLSearchParams({
    sessionId,
    studentId,
  })

  return `${wsProtocol}//${host}/ws/syncdeck?${queryParams.toString()}`
}

export function resolveIframePostMessageTargetOrigin(params: {
  observedOrigin?: string | null
  configuredOrigin?: string | null
  iframeRuntimeOrigin?: string | null
}): string | null {
  const observedOrigin = typeof params.observedOrigin === 'string' ? params.observedOrigin.trim() : ''
  const configuredOrigin = typeof params.configuredOrigin === 'string' ? params.configuredOrigin.trim() : ''
  const iframeRuntimeOrigin = typeof params.iframeRuntimeOrigin === 'string' ? params.iframeRuntimeOrigin.trim() : ''

  if (observedOrigin && observedOrigin !== 'null') {
    return observedOrigin
  }

  if (iframeRuntimeOrigin && iframeRuntimeOrigin !== 'null') {
    return iframeRuntimeOrigin
  }

  return configuredOrigin || null
}

export function resolveConfiguredPresentationOrigin(params: {
  presentationUrl?: string | null
  presentationUrlError?: string | null
}): string | null {
  const presentationUrl = typeof params.presentationUrl === 'string' ? params.presentationUrl.trim() : ''
  if (!presentationUrl || params.presentationUrlError != null || !validatePresentationUrl(presentationUrl)) {
    return null
  }

  try {
    return new URL(presentationUrl).origin
  } catch {
    return null
  }
}

function isSyncToInstructorCommand(rawPayload: unknown): boolean {
  if (!isPlainObject(rawPayload)) {
    return false
  }

  const message = rawPayload as RevealSyncEnvelope
  if (message.type !== 'reveal-sync' || message.action !== 'command' || !isPlainObject(message.payload)) {
    return false
  }

  return (message.payload as { name?: unknown }).name === 'syncToInstructor'
}

function extractRevealCommandName(rawPayload: unknown): string | null {
  if (!isPlainObject(rawPayload)) {
    return null
  }

  const message = rawPayload as RevealSyncEnvelope
  if (message.type !== 'reveal-sync' || message.action !== 'command' || !isPlainObject(message.payload)) {
    return null
  }

  const name = (message.payload as { name?: unknown }).name
  return typeof name === 'string' ? name : null
}

export function resolveSemanticInstructorCommandName(rawPayload: unknown): string | null {
  const inboundCommandName = extractRevealCommandName(rawPayload)
  if (inboundCommandName != null) {
    return inboundCommandName
  }

  if (!isPlainObject(rawPayload)) {
    return null
  }

  const legacyMessage = rawPayload as { type?: unknown }
  if (legacyMessage.type === 'slidechanged') {
    return 'setState'
  }

  const message = rawPayload as RevealSyncEnvelope
  return isRevealSyncMessage(message) && message.action === 'state' ? 'setState' : null
}

export function shouldSuppressForwardInstructorSync(
  studentHasBacktrackOptOut: boolean,
  studentPosition: { h: number; v: number; f: number } | null,
  instructorPosition: { h: number; v: number; f: number } | null,
): boolean {
  if (!studentHasBacktrackOptOut || !studentPosition || !instructorPosition) {
    return false
  }

  return compareIndices(instructorPosition, studentPosition) > 0
}

export function shouldResetBacktrackOptOutByMaxPosition(
  studentHasBacktrackOptOut: boolean,
  studentPosition: { h: number; v: number; f: number } | null,
  maxPosition: { h: number; v: number; f: number } | null,
): boolean {
  if (!studentHasBacktrackOptOut || !studentPosition || !maxPosition) {
    return false
  }

  return compareIndices(studentPosition, maxPosition) >= 0
}

export function shouldEnableBacktrackOptOutOnLocalMove(params: {
  studentHasBacktrackOptOut: boolean
  previousLocalPosition: { h: number; v: number; f: number } | null
  nextLocalPosition: { h: number; v: number; f: number } | null
  maxPosition: { h: number; v: number; f: number } | null
  instructorPosition: { h: number; v: number; f: number } | null
}): boolean {
  const {
    studentHasBacktrackOptOut,
    previousLocalPosition,
    nextLocalPosition,
    maxPosition,
    instructorPosition,
  } = params

  if (studentHasBacktrackOptOut || !previousLocalPosition || !nextLocalPosition || !maxPosition) {
    return false
  }

  // Only mark local backtrack when the student moved backward away from the effective instructor position.
  if (compareIndices(nextLocalPosition, previousLocalPosition) >= 0) {
    return false
  }

  if (compareIndices(nextLocalPosition, maxPosition) >= 0) {
    return false
  }

  if (instructorPosition && compareIndices(nextLocalPosition, instructorPosition) >= 0) {
    return false
  }

  return true
}

export function isExpectedInstructorDrivenLocalMove(
  expectedInstructorTarget: { h: number; v: number; f: number } | null,
  localPosition: { h: number; v: number; f: number } | null,
): boolean {
  if (!expectedInstructorTarget || !localPosition) {
    return false
  }

  return compareIndices(expectedInstructorTarget, localPosition) === 0
}

export function shouldSuppressInstructorVerticalSetStateSync(
  inboundCommandName: string | null,
  studentPosition: { h: number; v: number; f: number } | null,
  instructorPosition: { h: number; v: number; f: number } | null,
): boolean {
  if (inboundCommandName === 'up' || inboundCommandName === 'down') {
    return true
  }

  if (inboundCommandName !== 'setState' || !studentPosition || !instructorPosition) {
    return false
  }

  return instructorPosition.h === studentPosition.h && instructorPosition.v !== studentPosition.v
}

export function shouldSuppressInstructorRevealCommandForwarding(params: {
  semanticInstructorCommandName: string | null
  studentHasBacktrackOptOut: boolean
  localStudentPosition: { h: number; v: number; f: number } | null
  incomingInstructorIndices: { h: number; v: number; f: number } | null
}): {
  suppressForwardSync: boolean
  suppressForwardSyncByBacktrack: boolean
  suppressForwardSyncByVerticalIndependence: boolean
} {
  const suppressForwardSyncByBacktrack = shouldSuppressForwardInstructorSync(
    params.studentHasBacktrackOptOut,
    params.localStudentPosition,
    params.incomingInstructorIndices,
  )
  const suppressForwardSyncByVerticalIndependence = shouldSuppressInstructorVerticalSetStateSync(
    params.semanticInstructorCommandName,
    params.localStudentPosition,
    params.incomingInstructorIndices,
  )

  return {
    suppressForwardSync: suppressForwardSyncByBacktrack || suppressForwardSyncByVerticalIndependence,
    suppressForwardSyncByBacktrack,
    suppressForwardSyncByVerticalIndependence,
  }
}

export function shouldForceFollowInstructorSetState(params: {
  semanticInstructorCommandName: string | null
  studentHasBacktrackOptOut: boolean
  localStudentPosition: { h: number; v: number; f: number } | null
  previousInstructorPosition: { h: number; v: number; f: number } | null
  instructorPosition: { h: number; v: number; f: number } | null
  embeddedActivities: SyncDeckEmbeddedActivitiesMap
}): boolean {
  const {
    semanticInstructorCommandName,
    studentHasBacktrackOptOut,
    localStudentPosition,
    previousInstructorPosition,
    instructorPosition,
    embeddedActivities,
  } = params

  if (semanticInstructorCommandName !== 'setState' && semanticInstructorCommandName !== 'syncToInstructor') {
    return false
  }

  if (!instructorPosition) {
    return false
  }

  const isVerticalInstructorMoveWithinSameStack =
    previousInstructorPosition != null
    && previousInstructorPosition.h === instructorPosition.h
    && previousInstructorPosition.v !== instructorPosition.v

  if (isVerticalInstructorMoveWithinSameStack) {
    return false
  }

  if (shouldSuppressInstructorVerticalSetStateSync(semanticInstructorCommandName, localStudentPosition, instructorPosition)) {
    return false
  }

  if (!studentHasBacktrackOptOut) {
    return true
  }

  if (semanticInstructorCommandName === 'syncToInstructor') {
    return true
  }

  // Rejoin authoritative setState when it lands on an anchored embedded activity.
  if (resolveStudentActiveEmbeddedInstanceKey(embeddedActivities, instructorPosition) != null) {
    return true
  }

  if (!localStudentPosition) {
    return true
  }

  // Allow follow for non-forward corrections while opted out.
  return compareIndices(instructorPosition, localStudentPosition) <= 0
}

function normalizeEmbeddedActivityRecord(value: unknown): SyncDeckEmbeddedActivityRecord | null {
  if (value == null || typeof value !== 'object' || Array.isArray(value)) {
    return null
  }

  const candidate = value as Record<string, unknown>
  const childSessionId = typeof candidate.childSessionId === 'string' ? candidate.childSessionId.trim() : ''
  const activityId = typeof candidate.activityId === 'string' ? candidate.activityId.trim() : ''
  if (!childSessionId || !activityId) {
    return null
  }

  const location = resolveEmbeddedActivityLocation({ location: candidate.location })
  return {
    childSessionId,
    activityId,
    startedAt: typeof candidate.startedAt === 'number' && Number.isFinite(candidate.startedAt) ? candidate.startedAt : Date.now(),
    owner: typeof candidate.owner === 'string' ? candidate.owner : 'syncdeck-instructor',
    ...(location ? { location } : {}),
  }
}

export function normalizeSyncDeckEmbeddedActivities(value: unknown): SyncDeckEmbeddedActivitiesMap {
  if (value == null || typeof value !== 'object' || Array.isArray(value)) {
    return {}
  }

  const normalized: SyncDeckEmbeddedActivitiesMap = {}
  for (const [instanceKey, record] of Object.entries(value as Record<string, unknown>)) {
    if (typeof instanceKey !== 'string' || instanceKey.trim().length === 0) {
      continue
    }

    const normalizedRecord = normalizeEmbeddedActivityRecord(record)
    if (!normalizedRecord) {
      continue
    }

    normalized[instanceKey] = normalizedRecord
  }

  return normalized
}

function parseSyncDeckEmbeddedInstancePosition(instanceKey: string): SyncDeckEmbeddedInstancePosition | null {
  return resolveEmbeddedActivityLocation({ instanceKey })
}

function parseEmbeddedLifecyclePayload(payload: unknown): SyncDeckEmbeddedLifecyclePayload | null {
  if (payload == null || typeof payload !== 'object' || Array.isArray(payload)) {
    return null
  }

  const candidate = payload as Record<string, unknown>
  const payloadType = candidate.type
  if (payloadType !== 'embedded-activity-start' && payloadType !== 'embedded-activity-end') {
    return null
  }

  const instanceKey = typeof candidate.instanceKey === 'string' ? candidate.instanceKey.trim() : ''
  const childSessionId = typeof candidate.childSessionId === 'string' ? candidate.childSessionId.trim() : ''
  if (!instanceKey || !childSessionId) {
    return null
  }

  const activityId = typeof candidate.activityId === 'string' ? candidate.activityId.trim() : undefined
  const entryParticipantToken = typeof candidate.entryParticipantToken === 'string' ? candidate.entryParticipantToken.trim() : undefined
  const location = resolveEmbeddedActivityLocation({
    location: candidate.location,
    instanceKey,
  })

  return {
    type: payloadType,
    instanceKey,
    activityId,
    childSessionId,
    ...(entryParticipantToken ? { entryParticipantToken } : {}),
    ...(location ? { location } : {}),
  }
}

export function applySyncDeckEmbeddedLifecyclePayload(
  current: SyncDeckEmbeddedActivitiesMap,
  payload: SyncDeckEmbeddedLifecyclePayload,
): SyncDeckEmbeddedActivitiesMap {
  if (payload.type === 'embedded-activity-end') {
    const next = { ...current }
    delete next[payload.instanceKey]
    return next
  }

  if (!payload.activityId) {
    return current
  }

  return {
    ...current,
    [payload.instanceKey]: {
      childSessionId: payload.childSessionId,
      activityId: payload.activityId,
      startedAt: Date.now(),
      owner: 'syncdeck-instructor',
      ...(payload.location ? { location: payload.location } : {}),
    },
  }
}

export function resolveStudentActiveEmbeddedInstanceKey(
  embeddedActivities: SyncDeckEmbeddedActivitiesMap,
  studentIndices: { h: number; v: number; f: number } | null,
): string | null {
  if (!studentIndices) {
    return null
  }

  let selected: string | null = null
  for (const [instanceKey, record] of Object.entries(embeddedActivities)) {
    const position = resolveEmbeddedActivityLocation({
      location: record.location,
      instanceKey,
    })
    if (!position) {
      continue
    }
    if (position.h !== studentIndices.h || position.v !== studentIndices.v) {
      continue
    }

    const selectedRecord = selected ? embeddedActivities[selected] : null
    if (!selectedRecord || record.startedAt > selectedRecord.startedAt) {
      selected = instanceKey
    }
  }

  return selected
}

export function resolveStudentActiveEmbeddedInstanceKeyWithFallback(
  embeddedActivities: SyncDeckEmbeddedActivitiesMap,
  studentIndices: { h: number; v: number; f: number } | null,
  fallbackIndices: { h: number; v: number; f: number } | null,
  fallbackOnMismatch = true,
): string | null {
  const primary = resolveStudentActiveEmbeddedInstanceKey(embeddedActivities, studentIndices)
  if (primary) {
    return primary
  }

  if (studentIndices && !fallbackOnMismatch) {
    return null
  }

  if (!fallbackIndices) {
    return null
  }

  return resolveStudentActiveEmbeddedInstanceKey(embeddedActivities, fallbackIndices)
}

export function resolveStudentOverlayEmbeddedInstanceKey(
  embeddedActivities: SyncDeckEmbeddedActivitiesMap,
  studentIndices: { h: number; v: number; f: number } | null,
  instructorIndices: { h: number; v: number; f: number } | null,
  options: {
    preferInstructor: boolean
    fallbackOnMismatch: boolean
  },
): string | null {
  const primaryIndices = options.preferInstructor ? instructorIndices : studentIndices
  const secondaryIndices = options.preferInstructor ? studentIndices : instructorIndices

  const primary = resolveStudentActiveEmbeddedInstanceKey(embeddedActivities, primaryIndices)
  if (primary) {
    return primary
  }

  const shouldReuseSameStackFallback =
    primaryIndices != null
    && secondaryIndices != null
    && primaryIndices.h === secondaryIndices.h

  if (shouldReuseSameStackFallback) {
    const sameStackFallback = resolveStudentActiveEmbeddedInstanceKey(embeddedActivities, secondaryIndices)
    if (sameStackFallback) {
      return sameStackFallback
    }
  }

  return resolveStudentActiveEmbeddedInstanceKeyWithFallback(
    embeddedActivities,
    primaryIndices,
    secondaryIndices,
    options.fallbackOnMismatch,
  )
}

export function resolveStudentOverlayNavigationBaseIndices(params: {
  studentIndices: { h: number; v: number; f: number } | null
  studentAnchoredInstanceKey: string | null
  activeEmbeddedInstanceKey: string | null
}): { h: number; v: number; f: number } | null {
  if (
    params.studentIndices
    && (
      params.studentAnchoredInstanceKey != null
      || params.activeEmbeddedInstanceKey == null
    )
  ) {
    return params.studentIndices
  }

  if (!params.activeEmbeddedInstanceKey) {
    return params.studentIndices
  }

  const activePosition = parseSyncDeckEmbeddedInstancePosition(params.activeEmbeddedInstanceKey)
  if (!activePosition) {
    return params.studentIndices
  }

  return {
    h: activePosition.h,
    v: activePosition.v,
    f: 0,
  }
}

export type EmbeddedChildEntryState = 'unavailable' | 'awaiting-handoff' | 'ready' | 'failed'

/**
 * Entry progress for the child that is active now, keyed by student and
 * child. One record, because readiness and recovery failure both belong to a
 * single activation and are dropped together when it ends.
 */
export interface EmbeddedChildEntryRecord {
  key: string
  status: 'ready' | 'failed'
}

export function buildEmbeddedChildEntryReadyKey(studentId: string, childSessionId: string): string {
  return JSON.stringify([studentId, childSessionId])
}

/**
 * Whether this student page may mount the active embedded child's iframe.
 *
 * The child page decides once, when it loads, whether to show its join
 * preflight (the waiting room): it skips it only for a stored entry handoff
 * token or a participant cookie the server already accepts. The parent
 * learns of a child from the socket start message, which carries the token,
 * but also from session snapshots, which do not and can arrive first: the
 * server persists the new child on the parent before it stores and sends the
 * students' tokens. So a child is ready only after this page has stored a
 * handoff token for it during the current activation (a start message or
 * replay received while it is active, or entry recovery); until then the page
 * recovers one and does not mount the iframe.
 *
 * Readiness lasts for one activation (see acceptEmbeddedChildEntryDelivery
 * and endEmbeddedChildEntryActivation). A token delivered earlier may since
 * have been pruned by the server, which keeps only the newest entry tokens
 * per child, or rejected when consumed, so a later activation asks for a
 * fresh one rather than trusting it.
 */
export function resolveEmbeddedChildEntryState(params: {
  childSessionId: string | null | undefined
  studentId: string | null | undefined
  entryRecord: EmbeddedChildEntryRecord | null
}): EmbeddedChildEntryState {
  const childSessionId = params.childSessionId?.trim() ?? ''
  const studentId = params.studentId?.trim() ?? ''
  if (!childSessionId || !studentId) {
    return 'unavailable'
  }

  const record = params.entryRecord
  if (!record || record.key !== buildEmbeddedChildEntryReadyKey(studentId, childSessionId)) {
    return 'awaiting-handoff'
  }
  return record.status
}

/**
 * The record after a handoff for `deliveredKey` was stored. Only a delivery
 * for the child that is active now makes it ready; one for another child
 * leaves the record alone, and that child recovers a fresh handoff when it
 * becomes active.
 */
export function acceptEmbeddedChildEntryDelivery(
  current: EmbeddedChildEntryRecord | null,
  deliveredKey: string,
  activeKey: string | null,
): EmbeddedChildEntryRecord | null {
  if (activeKey == null || deliveredKey !== activeKey) {
    return current
  }
  if (current?.key === deliveredKey && current.status === 'ready') {
    return current
  }
  return { key: deliveredKey, status: 'ready' }
}

/**
 * The record after a recovery series for `failedKey` gave up. A handoff the
 * socket stored for the same activation while the series was finishing keeps
 * the child ready: the failure only applies while that child is still waiting.
 */
export function failEmbeddedChildEntryRecovery(
  current: EmbeddedChildEntryRecord | null,
  failedKey: string,
): EmbeddedChildEntryRecord | null {
  // Same activation: already ready (a late socket handoff) or already failed.
  if (current?.key === failedKey) {
    return current
  }
  return { key: failedKey, status: 'failed' }
}

/** The record after the activation of `endedKey` ends: its readiness or failure is dropped. */
export function endEmbeddedChildEntryActivation(
  current: EmbeddedChildEntryRecord | null,
  endedKey: string,
): EmbeddedChildEntryRecord | null {
  return current?.key === endedKey ? null : current
}

export function persistEmbeddedEntryParticipantToken(params: {
  sessionStorage: Pick<Storage, 'getItem' | 'setItem' | 'removeItem'>
  activityId: string
  childSessionId: string
  entryParticipantToken: string
}): boolean {
  const storageKey = buildSessionEntryParticipantStorageKey(params.activityId, params.childSessionId)
  persistEntryParticipantToken(
    params.sessionStorage,
    storageKey,
    params.entryParticipantToken,
  )
  return isEntryParticipantTokenStored(params.sessionStorage, storageKey, params.entryParticipantToken)
}

export function extractNavigationCapabilitiesFromStateMessage(rawPayload: unknown): NavigationCapabilities | null {
  if (rawPayload == null || typeof rawPayload !== 'object' || Array.isArray(rawPayload)) {
    return null
  }

  const message = rawPayload as RevealSyncEnvelope
  if (message.type !== 'reveal-sync') {
    return null
  }

  if (message.action !== 'state' && message.action !== 'ready') {
    return null
  }

  const payload = message.payload != null && typeof message.payload === 'object' && !Array.isArray(message.payload)
    ? message.payload as Record<string, unknown>
    : null
  if (!payload) {
    return null
  }

  const navigation = payload.navigation != null && typeof payload.navigation === 'object' && !Array.isArray(payload.navigation)
    ? payload.navigation as Record<string, unknown>
    : null
  const capabilities = payload.capabilities != null && typeof payload.capabilities === 'object' && !Array.isArray(payload.capabilities)
    ? payload.capabilities as Record<string, unknown>
    : null

  const source = navigation ?? capabilities
  if (!source) {
    return null
  }

  const canGoBack = typeof source.canGoLeft === 'boolean' ? source.canGoLeft
    : typeof source.canGoBack === 'boolean' ? source.canGoBack : null
  const canGoForward = typeof source.canGoForward === 'boolean' ? source.canGoForward
    : typeof source.canGoRight === 'boolean' ? source.canGoRight : null
  const canGoUp = typeof source.canGoUp === 'boolean' ? source.canGoUp : null
  const canGoDown = typeof source.canGoDown === 'boolean' ? source.canGoDown : null

  if (canGoBack === null && canGoForward === null && canGoUp === null && canGoDown === null) {
    return null
  }

  return {
    canGoBack: canGoBack ?? true,
    canGoForward: canGoForward ?? true,
    canGoUp: canGoUp ?? true,
    canGoDown: canGoDown ?? true,
  }
}

export function shouldUseStudentFragmentCatchupForwardNavigation(params: {
  studentIndices: { h: number; v: number; f: number } | null
  instructorIndices: { h: number; v: number; f: number } | null
}): boolean {
  if (!params.studentIndices || !params.instructorIndices) {
    return false
  }

  return params.studentIndices.h === params.instructorIndices.h
    && params.studentIndices.v === params.instructorIndices.v
    && params.studentIndices.f < params.instructorIndices.f
}

export function computeStudentEmbeddedSyncState(
  studentIndices: { h: number; v: number } | null,
  instructorIndices: { h: number; v: number } | null,
): SyncDeckStudentSyncState {
  if (!instructorIndices || !studentIndices) {
    return 'solo'
  }

  if (studentIndices.h === instructorIndices.h) {
    return studentIndices.v === instructorIndices.v ? 'synchronized' : 'vertical'
  }

  return studentIndices.h < instructorIndices.h ? 'behind' : 'ahead'
}

export function shouldShowInstructorPendingActivityNotice(params: {
  hasActiveEmbeddedActivity: boolean
  hasActiveSoloOverlay: boolean
  instructorAnchoredInstanceKey: string | null
  hasPendingSynchronizedActivityRequest: boolean
  studentIndices: { h: number; v: number; f: number } | null
  instructorIndices: { h: number; v: number; f: number } | null
  isBacktrackOptOut: boolean
}): boolean {
  if (params.hasActiveEmbeddedActivity || params.hasActiveSoloOverlay || params.isBacktrackOptOut) {
    return false
  }

  if (!params.studentIndices || !params.instructorIndices) {
    return false
  }

  return (
    (params.instructorAnchoredInstanceKey != null || params.hasPendingSynchronizedActivityRequest)
    && params.studentIndices.h === params.instructorIndices.h
  )
}

export function shouldAutoActivateReleasedResonanceQuestions(params: {
  activeEmbeddedActivityId: string | null
  activeEmbeddedInstanceKey: string | null
  studentAnchoredInstanceKey: string | null
  instructorAnchoredInstanceKey: string | null
  instructorIndices: { h: number; v: number; f: number } | null
  syncState: SyncDeckStudentSyncState
  isBacktrackOptOut: boolean
}): boolean {
  if (params.activeEmbeddedActivityId !== 'resonance' || !params.activeEmbeddedInstanceKey) {
    return false
  }

  const activePosition = parseSyncDeckEmbeddedInstancePosition(params.activeEmbeddedInstanceKey)
  if (!activePosition) {
    return false
  }

  if (activePosition.v > 0) {
    return (
      params.studentAnchoredInstanceKey === params.activeEmbeddedInstanceKey
      && params.instructorIndices !== null
      && activePosition.h <= params.instructorIndices.h
    )
  }

  if (
    params.syncState === 'vertical'
    || params.syncState === 'solo'
    || params.syncState === 'ahead'
    || params.isBacktrackOptOut
    || params.instructorIndices === null
    || activePosition.h >= params.instructorIndices.h
  ) {
    return false
  }

  if (params.studentAnchoredInstanceKey !== params.activeEmbeddedInstanceKey) {
    return false
  }

  return params.instructorAnchoredInstanceKey !== params.activeEmbeddedInstanceKey
}

export function tryClaimReleasedResonanceAutoActivation(
  activationKeys: Set<string>,
  activationKey: string,
): boolean {
  if (activationKeys.has(activationKey)) {
    return false
  }

  activationKeys.add(activationKey)
  return true
}

export function releaseResonanceAutoActivationClaim(
  activationKeys: Set<string>,
  activationKey: string,
): void {
  activationKeys.delete(activationKey)
}

interface PendingSynchronizedActivityRequest {
  observedAt: number
  slideKey: string
}

export function buildSyncDeckSlideKey(indices: { h: number; v: number; f: number } | null): string | null {
  if (!indices) {
    return null
  }

  return `${indices.h}:${indices.v}`
}

export function hasPendingSynchronizedActivityRequestForCurrentSlide(params: {
  pendingRequest: PendingSynchronizedActivityRequest | null
  studentIndices: { h: number; v: number; f: number } | null
  now: number
  maxAgeMs?: number
}): boolean {
  const currentSlideKey = buildSyncDeckSlideKey(params.studentIndices)
  if (!currentSlideKey || !params.pendingRequest) {
    return false
  }

  const maxAgeMs = typeof params.maxAgeMs === 'number' && params.maxAgeMs > 0 ? params.maxAgeMs : 8000
  if (params.now - params.pendingRequest.observedAt > maxAgeMs) {
    return false
  }

  return params.pendingRequest.slideKey === currentSlideKey
}

export function buildStudentLocalNavigationPayloads(params: {
  optimisticIndices: { h: number; v: number; f: number }
  maxPosition: { h: number; v: number; f: number } | null
}): Record<string, unknown>[] {
  const payloads: Record<string, unknown>[] = [
    buildRevealCommandMessage('setState', {
      state: {
        indexh: params.optimisticIndices.h,
        indexv: params.optimisticIndices.v,
        indexf: params.optimisticIndices.f,
      },
    }),
  ]

  if (params.maxPosition) {
    payloads.push(buildOutboundSetStudentBoundaryCommand(params.maxPosition))
  }

  return payloads
}

/**
 * Keeps a host-issued student boundary in step with instructor progress.
 *
 * Local overlay navigation sends \`setStudentBoundary(maxPosition)\` after its
 * \`setState\` so the iframe does not auto-capture the backtracked slide as the
 * follow-mode boundary. The reveal-iframe-sync runtime treats that boundary as
 * explicit, and explicit boundaries are never advanced by later instructor
 * position syncs (\`setState\`, \`syncInstructorPosition\`). Without a refresh the
 * iframe keeps the old max while instructor syncs pull the student past it; the
 * student's next local move then trips the runtime's boundary enforcement,
 * which snaps them back to the stale boundary slide and hides the forward
 * control. The refresh also follows fragment moves on the boundary's top
 * slide: the runtime keeps the requested fragment as the exact lock there.
 *
 * It does not follow the instructor down the boundary slide's vertical stack.
 * The 2.2.0 runtime never limits vertical children of the boundary slide, so
 * the deck already allows that position. A boundary requested on a vertical
 * child would also clear the top-slide fragment lock, and a later vertical
 * position sync cannot restore it, so fragments the instructor has not shown
 * would open. The host keeps tracking the boundary the deck still holds; the
 * instructor's next top-slide or other-slide position refreshes it.
 *
 * Call it on every inbound instructor payload, before forwarding its position
 * sync.
 *
 * Owner: SyncDeck student host. Invariant: while \`hostLocalBoundary\` is set, the
 * iframe holds a host-owned explicit boundary at that position. An
 * instructor-owned boundary command (set or clear) takes the boundary over, so
 * the host stops tracking it.
 */
export function resolveHostLocalBoundaryRefresh(params: {
  hostLocalBoundary: BoundaryIndices | null
  instructorBoundaryCommandForwarded: boolean
  maxPosition: BoundaryIndices | null
}): {
  nextHostLocalBoundary: BoundaryIndices | null
  refreshBoundary: BoundaryIndices | null
} {
  const { hostLocalBoundary, instructorBoundaryCommandForwarded, maxPosition } = params
  if (hostLocalBoundary == null || instructorBoundaryCommandForwarded) {
    return { nextHostLocalBoundary: null, refreshBoundary: null }
  }

  if (!maxPosition || isSameBoundaryPosition(maxPosition, hostLocalBoundary)) {
    return { nextHostLocalBoundary: hostLocalBoundary, refreshBoundary: null }
  }

  if (maxPosition.h === hostLocalBoundary.h && maxPosition.v > 0) {
    return { nextHostLocalBoundary: hostLocalBoundary, refreshBoundary: null }
  }

  return { nextHostLocalBoundary: maxPosition, refreshBoundary: maxPosition }
}




/**
 * The command to send in place of an instructor sync the host suppresses, or
 * null to drop it.
 *
 * The host holds back an instructor \`setState\` that would move the student:
 * when the student stepped back (backtrack opt-out), and when the student is on
 * another child of the instructor's vertical stack (vertical independence).
 * Either way the deck still needs the instructor position, or its follow-mode
 * boundary, exact fragment lock and remembered top-slide fragment go stale (a
 * student who returns up the stack would find the instructor's newer
 * fragments locked). \`syncInstructorPosition\` (reveal-iframe-sync 2.2.0+)
 * records the position, including the base for relative \`next\`/\`prev\`,
 * without moving the student. Suppressed commands without an instructor
 * position (relative \`up\`/\`down\`) are dropped.
 *
 * Owner: SyncDeck student host.
 */
export function resolveSuppressedInstructorPositionSync(params: {
  suppressForwardSync: boolean
  instructorIndices: BoundaryIndices | null
}): Record<string, unknown> | null {
  const { suppressForwardSync, instructorIndices } = params
  if (!suppressForwardSync || instructorIndices == null) {
    return null
  }
  return buildRevealCommandMessage('syncInstructorPosition', {
    state: {
      indexh: instructorIndices.h,
      indexv: instructorIndices.v,
      indexf: instructorIndices.f,
    },
  })
}

/**
 * How the host retires an instructor release that expired without an
 * instructor boundary command reaching the deck.
 *
 * The host drops an instructor grant once the instructor passes it
 * (\`resolveInboundInstructorGrant\`), but on a boundary-free payload (a relayed
 * \`setState\`) the deck still holds that grant as an explicit boundary, and
 * position syncs, \`syncInstructorPosition\` included, never move an explicit
 * boundary: left alone, it would cap the student at the expired release.
 * Rules:
 * - A position sync for this payload follows (\`positionSyncFollows\`: a
 *   forwarded \`setState\`, or \`syncInstructorPosition\` for a backtracked
 *   student): send \`clearBoundary\`; the sync captures the follow-mode boundary
 *   at the instructor.
 * - No position sync follows: clearing would leave the deck with no boundary,
 *   so send the effective max as a host boundary and track it.
 * - No effective max: send nothing and track the expired release as the host's
 *   stale boundary, so the refresh replaces it once there is a max.
 *
 * Owner: SyncDeck student host. Nothing to retire when the grant did not expire
 * on this payload, when the payload's own boundary command reached the deck,
 * or when the host already owns the deck's boundary (the refresh keeps it in
 * step).
 */
export function resolveExpiredInstructorGrantRetirement(params: {
  previousGrant: BoundaryIndices | null
  nextGrant: BoundaryIndices | null
  instructorBoundaryCommandForwarded: boolean
  hostBoundary: BoundaryIndices | null
  positionSyncFollows: boolean
  maxPosition: BoundaryIndices | null
}): {
  action: 'none' | 'clearBoundary' | 'sendHostBoundary'
  nextHostBoundary: BoundaryIndices | null
} {
  const { previousGrant, nextGrant, instructorBoundaryCommandForwarded, hostBoundary, positionSyncFollows, maxPosition } = params
  if (previousGrant == null || nextGrant != null || instructorBoundaryCommandForwarded || hostBoundary != null) {
    return { action: 'none', nextHostBoundary: hostBoundary }
  }
  if (positionSyncFollows) {
    return { action: 'clearBoundary', nextHostBoundary: null }
  }
  if (!maxPosition) {
    return { action: 'none', nextHostBoundary: previousGrant }
  }
  return { action: 'sendHostBoundary', nextHostBoundary: maxPosition }
}

const REVEAL_POSITION_SYNC_COMMAND_NAMES = new Set(['setState', 'slide', 'syncToInstructor'])

/** True for a reveal command that moves the deck to the instructor and captures its follow-mode boundary. */
export function isRevealPositionSyncCommand(command: unknown): boolean {
  const name = extractRevealCommandName(command)
  return name != null && REVEAL_POSITION_SYNC_COMMAND_NAMES.has(name)
}


/**
 * Position of the host-issued boundary the iframe will hold once the pending
 * payload queue is flushed, or null when it will hold none.
 *
 * Payloads sent before the presentation signals ready are queued and survive
 * the iframe load event, so the load-time tracker reset must read this queue
 * instead of assuming the fresh deck holds no host boundary. Payloads are
 * applied in order: a later instructor-owned boundary command (setStudentBoundary
 * or allowStudentForwardTo from the instructor, clearBoundary, syncToInstructor)
 * replaces an earlier host boundary.
 */
export function resolveQueuedHostLocalBoundary(queue: readonly unknown[]): BoundaryIndices | null {
  let hostBoundary: BoundaryIndices | null = null
  for (const entry of queue) {
    if (!isRevealSyncMessage(entry) || entry.action !== 'command' || !isPlainObject(entry.payload)) {
      continue
    }
    const command = entry.payload as { name?: unknown; payload?: unknown }
    const name = command.name
    // Only this student host builds commands with role 'student'; relayed
    // instructor commands carry role 'instructor'.
    if (name === 'setStudentBoundary' && entry.source === 'activebits-syncdeck-host' && entry.role === 'student') {
      const indices = isPlainObject(command.payload)
        ? normalizeIndices((command.payload as { indices?: unknown }).indices)
        : null
      hostBoundary = indices
      continue
    }
    if (
      name === 'setStudentBoundary'
      || name === 'allowStudentForwardTo'
      || name === 'clearBoundary'
      || name === 'syncToInstructor'
    ) {
      hostBoundary = null
    }
  }
  return hostBoundary
}

/**
 * The position a runtime `setState`-style payload names, read as the 2.2.0
 * runtime reads it (`stateIndicesFromPayload`): `indexh`/`indexv`/`indexf`
 * or `indices`, with `v` defaulting to 0 and an omitted fragment to -1
 * (before the first fragment). Unlike the runtime, which moves to slide 0, a
 * state naming no slide gives null: the host does not read it as an
 * instructor position, and every state the host builds names its slide.
 *
 * Owner: SyncDeck student host. Shared by the instructor-position extractor
 * (`extractIndicesFromRevealStateMessage`) and the deck boundary model
 * (`reduceDeckExplicitBoundary`), so both read a state as the deck applies it.
 */
export function resolveRuntimeStateIndices(state: unknown): BoundaryIndices | null {
  if (!isPlainObject(state)) {
    return null
  }
  const indices = isPlainObject(state.indices) ? state.indices : null
  const h = state.indexh ?? indices?.h
  if (h == null) {
    return null
  }
  return normalizeIndices({
    h,
    v: state.indexv ?? indices?.v ?? 0,
    f: state.indexf ?? indices?.f ?? -1,
  })
}

/**
 * The explicit boundary the presentation should hold, as the commands this
 * host has sent it set it, or null when it should hold none (follow mode).
 *
 * Owner: SyncDeck student host. `sendPayloadToIframe` feeds every payload
 * through this reducer when the host sends it, before the pre-ready queue can
 * coalesce it away, so the model is the boundary the deck should hold. It
 * mirrors reveal-iframe-sync 2.2.0 for a student deck, including its defaults
 * (an omitted fragment is -1, before the first fragment):
 * - `setStudentBoundary`/`allowStudentForwardTo` set the boundary at the
 *   requested position. On a top slide (`v: 0`) that position is an exact
 *   fragment lock; a request on a vertical child sets no top-slide lock.
 * - A position sync (`setState`, `slide`, `syncInstructorPosition`) on the
 *   boundary's top slide moves the lock to that position. A sync on a
 *   vertical child or another slide leaves it, so the lock keeps the
 *   instructor's last top-slide fragment while the instructor is down the stack.
 * - `clearBoundary` and `syncToInstructor` return the deck to follow mode.
 * - Relative `next`/`prev` move the lock to a position the host cannot see.
 *   They are left out; the instructor's next absolute sync corrects the model.
 *
 * It is deliberately not reset when the iframe reloads: it then records the
 * boundary the deck held before the reload, updated by the payloads sent while
 * it loads, which the replay restores
 * (`resolveReplayBoundaryRestore`).
 */
export function reduceDeckExplicitBoundary(
  previous: BoundaryIndices | null,
  postedPayload: unknown,
): BoundaryIndices | null {
  if (!isRevealSyncMessage(postedPayload) || postedPayload.action !== 'command' || !isPlainObject(postedPayload.payload)) {
    return previous
  }
  const command = postedPayload.payload as { name?: unknown; payload?: unknown }
  const commandPayload = isPlainObject(command.payload) ? command.payload as Record<string, unknown> : null
  switch (command.name) {
    case 'setStudentBoundary':
    case 'allowStudentForwardTo': {
      const rawRequested = commandPayload?.indices ?? commandPayload
      const requested = isPlainObject(rawRequested)
        ? normalizeIndices({ h: rawRequested.h, v: rawRequested.v ?? 0, f: rawRequested.f ?? -1 })
        : null
      return requested ?? previous
    }
    case 'clearBoundary':
    case 'syncToInstructor':
      return null
    case 'setState':
    case 'syncInstructorPosition':
    case 'slide': {
      if (previous == null) {
        return null
      }
      const synced = command.name === 'slide'
        ? normalizeIndices({ h: commandPayload?.h ?? 0, v: commandPayload?.v ?? 0, f: commandPayload?.f ?? -1 })
        : resolveRuntimeStateIndices(commandPayload?.state ?? commandPayload)
      if (synced == null || synced.h !== previous.h || synced.v !== 0) {
        return previous
      }
      return synced
    }
    default:
      return previous
  }
}

/**
 * The explicit boundary to restore when the latest instructor sync is replayed
 * to a deck that has just signalled ready, and the boundary record afterwards.
 *
 * Owner: SyncDeck student host. Invariant: after the replay the deck holds the
 * instructor's release whenever one is in effect, with the same top-slide
 * fragment lock it held before a reload. A freshly loaded deck holds no
 * boundary except a host boundary flushed from the pre-ready queue, and the
 * latest instructor payload is not a reliable source: a boundary-free relay
 * keeps the release (`resolveInboundInstructorGrant`) without carrying it. So
 * whether to restore comes from `instructorGrant`, which is cleared once the
 * instructor passes it.
 *
 * What to restore comes from `deckBoundary` (`reduceDeckExplicitBoundary`)
 * when it is on the released slide. The grant is stored in end-of-slide form
 * (`f: -1`), but the runtime treats a student boundary on a top slide as an
 * exact fragment lock and snaps back a student past it, which no later
 * position sync undoes. Before the reload, the instructor's syncs had moved
 * that lock to the instructor's last top-slide fragment, and an instructor
 * down the stack had left it there. Restoring the deck's own boundary keeps
 * both the student's position and the fragments still hidden. A release on
 * another slide than the deck's boundary is restored as stated.
 *
 * Restoring it is an instructor-owned boundary change, as on live forwarding,
 * so the host stops tracking its own boundary. With no release nothing is
 * sent: a flushed host boundary stays tracked, and otherwise the replayed
 * position sync sets the follow-mode boundary.
 */
export function resolveReplayBoundaryRestore(
  boundaryState: StudentBoundaryState,
  deckBoundary: BoundaryIndices | null,
): {
  restoreBoundary: BoundaryIndices | null
  nextBoundaryState: StudentBoundaryState
} {
  const grant = boundaryState.instructorGrant
  if (grant == null) {
    return { restoreBoundary: null, nextBoundaryState: boundaryState }
  }
  return {
    restoreBoundary: deckBoundary != null && deckBoundary.h === grant.h ? { ...deckBoundary } : grant,
    nextBoundaryState: { ...boundaryState, hostBoundary: null },
  }
}

export function buildStudentLocalBoundaryRefreshPayload(
  maxPosition: { h: number; v: number; f: number },
): Record<string, unknown> {
  return buildOutboundSetStudentBoundaryCommand(maxPosition)
}

export function buildStudentEmbeddedSyncContextMessage(
  syncState: SyncDeckStudentSyncState,
  studentIndices: { h: number; v: number; f: number } | null,
  instructorIndices: { h: number; v: number; f: number } | null,
): Record<string, unknown> {
  return {
    type: 'activebits-embedded',
    action: 'syncContext',
    payload: {
      syncState,
      studentIndices: studentIndices
        ? { h: studentIndices.h, v: studentIndices.v, f: studentIndices.f }
        : null,
      instructorIndices: instructorIndices
        ? { h: instructorIndices.h, v: instructorIndices.v, f: instructorIndices.f }
        : null,
      role: 'student',
    },
  }
}

export function shouldPreferInstructorOverlaySelection(params: {
  syncState: SyncDeckStudentSyncState
  isBacktrackOptOut: boolean
  suppressFallbackToInstructor: boolean
}): boolean {
  if (params.syncState === 'vertical') {
    return false
  }

  return !params.isBacktrackOptOut && !params.suppressFallbackToInstructor
}

const SyncDeckStudent: FC = () => {
  const { sessionId } = useParams<{ sessionId?: string }>()
  const location = useLocation()
  const [isLoading, setIsLoading] = useState(true)
  const [error, setError] = useState<string | null>(null)
  const [presentationUrl, setPresentationUrl] = useState<string | null>(null)
  const [isStandaloneSession, setIsStandaloneSession] = useState(false)
  const [isWaitingForConfiguration, setIsWaitingForConfiguration] = useState(false)
  const [statusMessage, setStatusMessage] = useState('Waiting for instructor sync…')
  const [connectionState, setConnectionState] = useState<'connected' | 'disconnected'>('disconnected')
  const [isStoryboardOpen, setIsStoryboardOpen] = useState(false)
  const [isBacktrackOptOut, setIsBacktrackOptOut] = useState(false)
  const [registeredStudentName, setRegisteredStudentName] = useState('')
  const [registeredStudentId, setRegisteredStudentId] = useState('')
  const [joinError, setJoinError] = useState<string | null>(null)
  const iframeRef = useRef<HTMLIFrameElement | null>(null)
  const {
    overlayNavClickShieldRef,
    activateOverlayNavClickShield,
    beginOverlayNavPointerDownHandling,
    consumeOverlayNavClick,
    handleOverlayNavPointerCancel,
  } = useEmbeddedOverlayNavigationInteraction()
  const pendingPayloadQueueRef = useRef<unknown[]>([])
  const localStudentIndicesRef = useRef<{ h: number; v: number; f: number } | null>(null)
  const lastInstructorIndicesRef = useRef<{ h: number; v: number; f: number } | null>(null)
  // Instructor release plus the host's own issued boundary; see StudentBoundaryState.
  const studentBoundaryStateRef = useRef<StudentBoundaryState>(INITIAL_STUDENT_BOUNDARY_STATE)
  // The deck's explicit boundary as posted commands set it (reduceDeckExplicitBoundary).
  const deckExplicitBoundaryRef = useRef<BoundaryIndices | null>(null)
  const latestInstructorPayloadRef = useRef<unknown>(null)
  const activeDrawingToolModeRef = useRef<SyncDeckDrawingToolMode>('none')
  const pendingDrawingToolModeRef = useRef<SyncDeckDrawingToolMode | null>(null)
  const hasSeenIframeReadySignalRef = useRef(false)
  const lastObservedIframeOriginRef = useRef<string | null>(null)
  const suppressFallbackToInstructorRef = useRef(false)
  const studentBacktrackOptOutRef = useRef(false)
  const syncDebugEnabledRef = useRef(isSyncDeckDebugEnabled())
  const expectedInstructorLocalTargetRef = useRef<{ h: number; v: number; f: number } | null>(null)
  const autoActivatedReleasedResonanceKeysRef = useRef<Set<string>>(new Set())
  const attachSessionEndedHandler = useSessionEndedHandler()
  const [embeddedActivities, setEmbeddedActivities] = useState<SyncDeckEmbeddedActivitiesMap>({})
  // Children this page holds an entry handoff for; see resolveEmbeddedChildEntryState.
  // Entry progress for the active child; see resolveEmbeddedChildEntryState.
  const [embeddedEntryRecord, setEmbeddedEntryRecord] = useState<EmbeddedChildEntryRecord | null>(null)
  // The active child's entry key as of the last render, for socket handlers.
  const activeEmbeddedEntryKeyRef = useRef<string | null>(null)
  const [pendingSynchronizedActivityRequest, setPendingSynchronizedActivityRequest] =
    useState<PendingSynchronizedActivityRequest | null>(null)
  const [studentIndicesState, setStudentIndicesState] = useState<{ h: number; v: number; f: number } | null>(null)
  const [navigationCapabilities, setNavigationCapabilities] = useState<NavigationCapabilities | null>(null)
  const [navigationCapabilityIndices, setNavigationCapabilityIndices] = useState<{ h: number; v: number; f: number } | null>(null)
  const [soloOverlays, setSoloOverlays] = useState<SyncDeckSoloOverlaysMap>({})
  const [presentationTitle, setPresentationTitle] = useState<string | null>(null)
  const embeddedActivityIframeRef = useRef<HTMLIFrameElement | null>(null)
  const restoreDocumentTitleRef = useRef<string | null>(null)

  useEffect(() => {
    syncDebugEnabledRef.current = isSyncDeckDebugEnabled()
  }, [location.search])

  const traceSync = useCallback((event: string, details: Record<string, unknown>): void => {
    if (!syncDebugEnabledRef.current) {
      return
    }

    console.info('[SyncDeck][Student]', {
      event,
      ...details,
    })
  }, [])

  const sendSyncContextToEmbeddedIframe = useCallback((): void => {
    const target = embeddedActivityIframeRef.current?.contentWindow
    if (!target) {
      return
    }

    const syncState = computeStudentEmbeddedSyncState(
      localStudentIndicesRef.current,
      lastInstructorIndicesRef.current,
    )
    const msg = buildStudentEmbeddedSyncContextMessage(
      syncState,
      localStudentIndicesRef.current,
      lastInstructorIndicesRef.current,
    )

    try {
      target.postMessage(msg, window.location.origin)
    } catch {
      // ignore postMessage errors
    }
  }, [])

  const preloadActivityBundlesFromGroupedRequestPayload = useCallback(async (rawPayload: unknown): Promise<void> => {
    const preloadRequests = resolveGroupedPreloadRequestBatchInputs(rawPayload, localStudentIndicesRef.current)
    const activityIds = resolveGroupedActivityIds(preloadRequests)
    if (isDevMode) {
      console.info('[SyncDeck][StudentBundlePreloadInbound]', {
        rawPayload,
        resolvedPreloadRequests: preloadRequests,
        activityIds,
      })
    }
    if (activityIds.length === 0) {
      return
    }

    const { preloadActivityClientBundle } = await import('@src/activities')
    await Promise.all(activityIds.map(async (activityId) => {
      try {
        const loaded = await preloadActivityClientBundle(activityId)
        if (isDevMode) {
          console.info('[SyncDeck][StudentBundlePreloadResult]', { activityId, loaded })
        }
      } catch {
        if (isDevMode) {
          console.info('[SyncDeck][StudentBundlePreloadException]', { activityId })
        }
        // Best-effort only; the normal lazy-load path remains the fallback.
      }
    }))
  }, [])

  useEffect(() => {
    if (!sessionId || typeof window === 'undefined') {
      return
    }

    let isCancelled = false

    void (async () => {
      const resolvedIdentity = await resolveInitialEntryParticipantIdentity({
        activityName: 'syncdeck',
        sessionId,
        isSoloSession: false,
        localStorage: window.localStorage,
        sessionStorage: window.sessionStorage,
      })

      if (isCancelled) {
        return
      }

      const resolvedStudentName = resolvedIdentity.studentName.trim()
      const resolvedStudentId = (resolvedIdentity.studentId ?? '').trim()

      setRegisteredStudentName(resolvedStudentName)
      setRegisteredStudentId(resolvedStudentId)
      setJoinError(
        resolvedStudentName.length === 0 || resolvedStudentId.length === 0
          ? 'This presentation now requires entry through the waiting room.'
          : null,
      )

      if (resolvedStudentName.length > 0 && resolvedStudentId.length > 0) {
        persistSessionParticipantIdentity(
          window.localStorage,
          sessionId,
          resolvedStudentName,
          resolvedStudentId,
        )

        window.sessionStorage.setItem(`syncdeck_student_name_${sessionId}`, resolvedStudentName)
        window.sessionStorage.setItem(`syncdeck_student_id_${sessionId}`, resolvedStudentId)
      }
    })()

    return () => {
      isCancelled = true
    }
  }, [sessionId])

  const presentationUrlError = useMemo(
    () => (presentationUrl
      ? getStudentPresentationCompatibilityError({
        value: presentationUrl,
        hostProtocol: typeof window !== 'undefined' ? window.location.protocol : null,
        userAgent: typeof navigator !== 'undefined' ? navigator.userAgent : null,
      })
      : null),
    [presentationUrl],
  )
  const presentationOrigin = useMemo(
    () => resolveConfiguredPresentationOrigin({
      presentationUrl,
      presentationUrlError,
    }),
    [presentationUrl, presentationUrlError],
  )

  useEffect(() => {
    setPresentationTitle(null)
  }, [presentationUrl])

  useEffect(() => {
    if (typeof document === 'undefined') {
      return
    }

    if (restoreDocumentTitleRef.current == null) {
      restoreDocumentTitleRef.current = document.title
    }

    document.title = buildSyncDeckDocumentTitle(presentationTitle)
  }, [presentationTitle])

  useEffect(
    () => () => {
      if (typeof document !== 'undefined' && restoreDocumentTitleRef.current != null) {
        document.title = restoreDocumentTitleRef.current
      }
    },
    [],
  )

  const getIframeRuntimeOrigin = useCallback((): string | null => {
    try {
      const runtimeOrigin = iframeRef.current?.contentWindow?.location.origin
      return typeof runtimeOrigin === 'string' ? runtimeOrigin : null
    } catch {
      return null
    }
  }, [])

  const queuePendingIframePayload = useCallback((payload: unknown, reason: string) => {
    const result = enqueuePendingIframePayload(pendingPayloadQueueRef.current, payload)
    pendingPayloadQueueRef.current = result.queue

    if (result.coalesced) {
      traceSync('coalesce_pending_iframe_payload', {
        reason,
        queueDepth: result.queue.length,
      })
    }

    if (result.droppedCount > 0) {
      traceSync('drop_pending_iframe_payloads_due_to_cap', {
        reason,
        droppedCount: result.droppedCount,
        queueDepth: result.queue.length,
      })
    }

    return result.queue.length
  }, [traceSync])

  // Posts a payload, or queues it until the deck can take it. Queued payloads
  // are flushed through here, so they are modelled once, when first sent.
  const postOrQueuePayloadToIframe = useCallback((payload: unknown) => {
    if (!presentationOrigin) {
      const queueDepth = queuePendingIframePayload(payload, 'missing-presentation-origin')
      traceSync('queue_payload_missing_presentation_origin', {
        queueDepth,
      })
      return
    }

    const target = iframeRef.current?.contentWindow
    if (!target) {
      const queueDepth = queuePendingIframePayload(payload, 'missing-iframe-window')
      traceSync('queue_payload_missing_iframe_window', {
        queueDepth,
      })
      return
    }

    const targetOrigin = resolveIframePostMessageTargetOrigin({
      observedOrigin: lastObservedIframeOriginRef.current,
      configuredOrigin: presentationOrigin,
      iframeRuntimeOrigin: getIframeRuntimeOrigin(),
    })
    if (!targetOrigin) {
      const queueDepth = queuePendingIframePayload(payload, 'missing-target-origin')
      traceSync('queue_payload_missing_target_origin', {
        queueDepth,
      })
      return
    }

    if (!hasSeenIframeReadySignalRef.current && shouldQueuePayloadUntilIframeReady(payload)) {
      const queueDepth = queuePendingIframePayload(payload, 'waiting-for-iframe-ready')
      traceSync('queue_payload_waiting_for_iframe_ready', {
        queueDepth,
      })
      return
    }

    try {
      target.postMessage(payload, targetOrigin)
      traceSync('post_message_to_iframe', {
        targetOrigin,
      })
    } catch {
      const queueDepth = queuePendingIframePayload(payload, 'post-message-error')
      traceSync('queue_payload_post_message_error', {
        queueDepth,
      })
    }
  }, [getIframeRuntimeOrigin, presentationOrigin, queuePendingIframePayload, traceSync])

  // Every payload the host sends to the deck. The deck boundary model is fed
  // here, when the host sends it, not when it is posted: the pre-ready queue
  // coalesces payloads, and a dropped top-slide sync still moved the lock the
  // deck should hold (reduceDeckExplicitBoundary).
  const sendPayloadToIframe = useCallback((payload: unknown) => {
    deckExplicitBoundaryRef.current = reduceDeckExplicitBoundary(deckExplicitBoundaryRef.current, payload)
    postOrQueuePayloadToIframe(payload)
  }, [postOrQueuePayloadToIframe])

  const setBacktrackOptOut = useCallback((value: boolean) => {
    studentBacktrackOptOutRef.current = value
    setIsBacktrackOptOut(value)
  }, [])

  const reconcileEmbeddedActivitiesSnapshot = useCallback(async (): Promise<void> => {
    if (!sessionId) {
      return
    }

    try {
      const response = await fetch(`/api/session/${sessionId}`)
      if (!response.ok) {
        return
      }

      const payload = (await response.json()) as SessionResponsePayload
      const snapshotEmbeddedActivities = normalizeSyncDeckEmbeddedActivities(
        payload.session?.data?.embeddedActivities,
      )
      setEmbeddedActivities(snapshotEmbeddedActivities)
      console.info('[SyncDeck][StudentEmbeddedActivitiesReconcile]', {
        slideKey: `${studentIndicesState?.h ?? 'na'}:${studentIndicesState?.v ?? 'na'}`,
        embeddedActivityKeys: Object.keys(snapshotEmbeddedActivities),
      })
    } catch {
      // Ignore snapshot refresh failures; realtime WS events remain primary source.
    }
  }, [sessionId, studentIndicesState?.h, studentIndicesState?.v])

  const applyDrawingToolModeToIframe = useCallback(
    (nextMode: SyncDeckDrawingToolMode): void => {
      const target = iframeRef.current?.contentWindow
      if (!target || !presentationOrigin || !hasSeenIframeReadySignalRef.current) {
        pendingDrawingToolModeRef.current = nextMode
        return
      }

      const currentMode = activeDrawingToolModeRef.current
      if (currentMode === nextMode) {
        pendingDrawingToolModeRef.current = null
        return
      }

      const postToolToggle = (method: 'toggleChalkboard' | 'toggleNotesCanvas') => {
        const targetOrigin = resolveIframePostMessageTargetOrigin({
          observedOrigin: lastObservedIframeOriginRef.current,
          configuredOrigin: presentationOrigin,
          iframeRuntimeOrigin: getIframeRuntimeOrigin(),
        })
        if (!targetOrigin) {
          return
        }

        try {
          target.postMessage(
            buildRevealCommandMessage('chalkboardCall', {
              method,
              args: [],
            }),
            targetOrigin,
          )
        } catch {
          pendingDrawingToolModeRef.current = nextMode
        }
      }

      if (currentMode === 'chalkboard') {
        postToolToggle('toggleChalkboard')
      } else if (currentMode === 'pen') {
        postToolToggle('toggleNotesCanvas')
      }

      if (nextMode === 'chalkboard') {
        postToolToggle('toggleChalkboard')
      } else if (nextMode === 'pen') {
        postToolToggle('toggleNotesCanvas')
      }

      activeDrawingToolModeRef.current = nextMode
      pendingDrawingToolModeRef.current = null
    },
    [getIframeRuntimeOrigin, presentationOrigin],
  )

  const handleWsMessage = useCallback(
    (event: MessageEvent<string>) => {
      try {
        const parsed = JSON.parse(event.data) as SyncDeckWsMessage
        if (
          parsed.type === 'participant-returned-to-waiting-room'
          && isPlainObject(parsed)
          && parsed.participantId === registeredStudentId
          && sessionId
        ) {
          if (typeof window !== 'undefined') handleReturnedToWaitingRoom({ participantId: parsed.participantId, registeredStudentId, sessionId, storage: window.localStorage, sessionStorage: window.sessionStorage, redirect: window.location.assign.bind(window.location) })
          return
        }
        if (parsed.type !== 'syncdeck-state') {
          return
        }

        const embeddedLifecyclePayload = parseEmbeddedLifecyclePayload(parsed.payload)
        if (embeddedLifecyclePayload) {
          if (
            embeddedLifecyclePayload.type === 'embedded-activity-start' &&
            embeddedLifecyclePayload.activityId &&
            embeddedLifecyclePayload.entryParticipantToken &&
            registeredStudentId.trim().length > 0 &&
            typeof window !== 'undefined' &&
            window.sessionStorage != null
          ) {
            const persisted = persistEmbeddedEntryParticipantToken({
              sessionStorage: window.sessionStorage,
              activityId: embeddedLifecyclePayload.activityId,
              childSessionId: embeddedLifecyclePayload.childSessionId,
              entryParticipantToken: embeddedLifecyclePayload.entryParticipantToken,
            })
            if (persisted) {
              // A start that also activates the child arrives before the
              // render that makes it active, so it is not accepted here and
              // the child recovers a fresh handoff instead.
              const deliveredKey = buildEmbeddedChildEntryReadyKey(
                registeredStudentId.trim(),
                embeddedLifecyclePayload.childSessionId.trim(),
              )
              const activeKey = activeEmbeddedEntryKeyRef.current
              setEmbeddedEntryRecord((current) => acceptEmbeddedChildEntryDelivery(current, deliveredKey, activeKey))
            }
          }
          setEmbeddedActivities((current) =>
            applySyncDeckEmbeddedLifecyclePayload(current, embeddedLifecyclePayload),
          )
          return
        }

        if (isRevealSyncMessage(parsed.payload)) {
          const compatibility = assessRevealSyncProtocolCompatibility(parsed.payload.version)
          if (!compatibility.compatible) {
            traceSync('warn_inbound_server_payload_incompatible_protocol', {
              reason: compatibility.reason,
              expectedVersion: compatibility.expectedVersion,
              receivedVersion: compatibility.receivedVersion,
              action: parsed.payload.action,
            })
          }
        }

        const metadataTitle = extractRevealMetadataTitle(parsed.payload)
        if (metadataTitle != null) {
          setPresentationTitle(metadataTitle)
        }

        const drawingToolMode = parseDrawingToolModePayload(parsed.payload)
        if (drawingToolMode) {
          applyDrawingToolModeToIframe(drawingToolMode)
          traceSync('apply_drawing_tool_mode', {
            mode: drawingToolMode,
          })
          return
        }

        const instructorIndices = extractIndicesFromRevealStateMessage(parsed.payload)
        if (instructorIndices) {
          latestInstructorPayloadRef.current = parsed.payload
          const previousInstructorIndices = lastInstructorIndicesRef.current
          lastInstructorIndicesRef.current = instructorIndices

          const inboundCommandName = extractRevealCommandName(parsed.payload)
          const semanticInstructorCommandName = resolveSemanticInstructorCommandName(parsed.payload)
          const shouldFollowInstructorSetState = shouldForceFollowInstructorSetState({
            semanticInstructorCommandName,
            studentHasBacktrackOptOut: studentBacktrackOptOutRef.current,
            localStudentPosition: localStudentIndicesRef.current,
            previousInstructorPosition: previousInstructorIndices,
            instructorPosition: instructorIndices,
            embeddedActivities,
          })
          if (shouldFollowInstructorSetState) {
            suppressFallbackToInstructorRef.current = false
            setBacktrackOptOut(false)
            localStudentIndicesRef.current = instructorIndices
            setStudentIndicesState(instructorIndices)
            expectedInstructorLocalTargetRef.current = instructorIndices
          }
          console.info('[SyncDeck][StudentInboundInstructorIndices]', {
            inboundCommandName,
            semanticInstructorCommandName,
            instructorIndices,
            shouldFollowInstructorSetState,
            localStudentIndices: localStudentIndicesRef.current,
            suppressFallbackToInstructor: suppressFallbackToInstructorRef.current,
            backtrackOptOut: studentBacktrackOptOutRef.current,
          })
        }

        if (isSyncToInstructorCommand(parsed.payload) && studentBacktrackOptOutRef.current) {
          setBacktrackOptOut(false)
        }

        lastInstructorIndicesRef.current = resolveInboundInstructorIndices(
          parsed.payload,
          lastInstructorIndicesRef.current,
        )
        const grantBeforePayload = studentBoundaryStateRef.current.instructorGrant
        studentBoundaryStateRef.current = {
          ...studentBoundaryStateRef.current,
          instructorGrant: resolveInboundInstructorGrant({
            rawPayload: parsed.payload,
            instructorIndices: lastInstructorIndicesRef.current,
            previousGrant: grantBeforePayload,
          }),
        }
        const effectiveMaxPosition = resolveStudentEffectiveMaxPosition(
          lastInstructorIndicesRef.current,
          studentBoundaryStateRef.current.instructorGrant,
        )

        if (
          shouldResetBacktrackOptOutByMaxPosition(
            studentBacktrackOptOutRef.current,
            localStudentIndicesRef.current,
            effectiveMaxPosition,
          )
        ) {
          setBacktrackOptOut(false)
        }

        const boundaryCommand = toRevealBoundaryCommandMessage(
          parsed.payload,
          lastInstructorIndicesRef.current,
        )
        if (boundaryCommand != null) {
          sendPayloadToIframe(boundaryCommand)
          traceSync('forward_boundary_command_to_iframe', {
            action: (boundaryCommand.payload as { name?: unknown } | undefined)?.name as string | undefined,
          })
        }

        // How this payload's instructor command reaches the deck, decided once: the
        // expired-release retirement below depends on whether a position sync follows.
        const revealCommand = toRevealCommandMessage(parsed.payload)
        const incomingInstructorIndices = extractIndicesFromRevealStateMessage(parsed.payload)
        const {
          suppressForwardSync,
          suppressForwardSyncByBacktrack,
          suppressForwardSyncByVerticalIndependence,
        } = shouldSuppressInstructorRevealCommandForwarding({
          semanticInstructorCommandName: resolveSemanticInstructorCommandName(parsed.payload),
          studentHasBacktrackOptOut: studentBacktrackOptOutRef.current,
          localStudentPosition: localStudentIndicesRef.current,
          incomingInstructorIndices,
        })
        const suppressedPositionSync = revealCommand == null
          ? null
          : resolveSuppressedInstructorPositionSync({
            suppressForwardSync,
            instructorIndices: incomingInstructorIndices,
          })
        const positionSyncFollows = revealCommand != null
          && incomingInstructorIndices != null
          && ((!suppressForwardSync && isRevealPositionSyncCommand(revealCommand)) || suppressedPositionSync != null)

        // Before the position sync below, which then captures the follow-mode boundary.
        const grantRetirement = resolveExpiredInstructorGrantRetirement({
          previousGrant: grantBeforePayload,
          nextGrant: studentBoundaryStateRef.current.instructorGrant,
          instructorBoundaryCommandForwarded: boundaryCommand != null
            || isInstructorBoundaryMutationCommand(parsed.payload)
            || isSyncToInstructorCommand(parsed.payload),
          hostBoundary: studentBoundaryStateRef.current.hostBoundary,
          positionSyncFollows,
          maxPosition: effectiveMaxPosition,
        })
        studentBoundaryStateRef.current = {
          ...studentBoundaryStateRef.current,
          hostBoundary: grantRetirement.nextHostBoundary,
        }
        if (grantRetirement.action === 'clearBoundary') {
          sendPayloadToIframe(buildRevealCommandMessage('clearBoundary', {}))
        } else if (grantRetirement.action === 'sendHostBoundary' && grantRetirement.nextHostBoundary) {
          sendPayloadToIframe(buildStudentLocalBoundaryRefreshPayload(grantRetirement.nextHostBoundary))
        }
        if (grantRetirement.action !== 'none') {
          traceSync('retire_expired_instructor_grant', {
            action: grantRetirement.action,
          })
        }

        // Send before forwarding the instructor's setState so the iframe never
        // sees the student past a stale host-issued boundary.
        const hostLocalBoundaryRefresh = resolveHostLocalBoundaryRefresh({
          hostLocalBoundary: studentBoundaryStateRef.current.hostBoundary,
          instructorBoundaryCommandForwarded: boundaryCommand != null
            || isInstructorBoundaryMutationCommand(parsed.payload),
          maxPosition: effectiveMaxPosition,
        })
        studentBoundaryStateRef.current = {
          ...studentBoundaryStateRef.current,
          hostBoundary: hostLocalBoundaryRefresh.nextHostLocalBoundary,
        }
        if (hostLocalBoundaryRefresh.refreshBoundary) {
          sendPayloadToIframe(buildStudentLocalBoundaryRefreshPayload(hostLocalBoundaryRefresh.refreshBoundary))
          traceSync('refresh_host_local_boundary', {
            action: 'setStudentBoundary',
          })
        }

        if (revealCommand == null) {
          if (boundaryCommand == null) {
            traceSync('drop_inbound_server_payload_unhandled', {
              payloadType: resolveInboundPayloadType(parsed.payload),
            })
            return
          }
        } else {
          const inboundCommandName = extractRevealCommandName(parsed.payload)
          const semanticInstructorCommandName = resolveSemanticInstructorCommandName(parsed.payload)
          if (inboundCommandName != null || semanticInstructorCommandName != null) {
            console.info('[SyncDeck][StudentInboundCommand]', {
              commandName: inboundCommandName,
              semanticCommandName: semanticInstructorCommandName,
              incomingInstructorIndices,
              localStudentIndices: localStudentIndicesRef.current,
              suppressForwardSync,
              suppressForwardSyncByBacktrack,
              suppressForwardSyncByVerticalIndependence,
              backtrackOptOut: studentBacktrackOptOutRef.current,
              suppressFallbackToInstructor: suppressFallbackToInstructorRef.current,
            })
          }
          if (!suppressForwardSync) {
            if (incomingInstructorIndices) {
              expectedInstructorLocalTargetRef.current = incomingInstructorIndices
            }
            sendPayloadToIframe(revealCommand)
            if (isSyncToInstructorCommand(revealCommand)) {
              // syncToInstructor clears any explicit boundary in the iframe.
              studentBoundaryStateRef.current = { ...studentBoundaryStateRef.current, hostBoundary: null }
            }
            traceSync('forward_reveal_command_to_iframe', {
              action: extractRevealCommandName(revealCommand) ?? undefined,
            })
          } else if (suppressedPositionSync) {
            sendPayloadToIframe(suppressedPositionSync)
            traceSync('forward_instructor_position_to_backtracked_student', {
              action: 'syncInstructorPosition',
            })
          } else {
            traceSync('drop_forward_sync_due_to_backtrack_opt_out', {
              action: (revealCommand as { payload?: { name?: unknown } }).payload?.name as string | undefined,
            })
          }
        }

        setStatusMessage('Receiving instructor sync…')
        sendSyncContextToEmbeddedIframe()
      } catch {
        return
      }
    },
    [applyDrawingToolModeToIframe, embeddedActivities, registeredStudentId, sendPayloadToIframe, sendSyncContextToEmbeddedIframe, sessionId, setBacktrackOptOut, traceSync],
  )

  const replayLatestInstructorSyncToIframe = useCallback(() => {
    const payload = latestInstructorPayloadRef.current
    if (payload == null) {
      return
    }

    // Restore the release from the boundary record, not from this payload: a
    // boundary-free relay can be the latest payload while a release still applies.
    const { restoreBoundary, nextBoundaryState } = resolveReplayBoundaryRestore(
      studentBoundaryStateRef.current,
      deckExplicitBoundaryRef.current,
    )
    studentBoundaryStateRef.current = nextBoundaryState
    if (restoreBoundary != null) {
      sendPayloadToIframe(buildOutboundSetStudentBoundaryCommand(restoreBoundary))
    }

    const revealCommand = toRevealCommandMessage(payload)
    if (revealCommand != null) {
      const semanticInstructorCommandName = resolveSemanticInstructorCommandName(payload)
      const incomingInstructorIndices = extractIndicesFromRevealStateMessage(payload)
      const { suppressForwardSync } = shouldSuppressInstructorRevealCommandForwarding({
        semanticInstructorCommandName,
        studentHasBacktrackOptOut: studentBacktrackOptOutRef.current,
        localStudentPosition: localStudentIndicesRef.current,
        incomingInstructorIndices,
      })

      if (!suppressForwardSync) {
        sendPayloadToIframe(revealCommand)
      } else {
        const suppressedPositionSync = resolveSuppressedInstructorPositionSync({
          suppressForwardSync,
          instructorIndices: incomingInstructorIndices,
        })
        if (suppressedPositionSync) {
          sendPayloadToIframe(suppressedPositionSync)
        }
      }
    }
  }, [sendPayloadToIframe])

  useEffect(() => {
    const handleIframeMessage = (event: MessageEvent) => {
      const iframeWindow = iframeRef.current?.contentWindow
      if (!iframeWindow || event.source !== iframeWindow) {
        return
      }

      if (typeof event.origin === 'string' && event.origin.length > 0 && event.origin !== 'null') {
        lastObservedIframeOriginRef.current = event.origin
      }

      const storyboardDisplayed = extractStoryboardDisplayed(event.data)
      if (typeof storyboardDisplayed === 'boolean') {
        setIsStoryboardOpen(storyboardDisplayed)
      }

      if (isRevealSyncMessage(event.data)) {
        const metadataTitle = extractRevealMetadataTitle(event.data)
        if (metadataTitle != null) {
          setPresentationTitle(metadataTitle)
        }

        if (event.data.action === 'activityRequest') {
          const currentSyncState = computeStudentEmbeddedSyncState(
            localStudentIndicesRef.current,
            lastInstructorIndicesRef.current,
          )
          if (currentSyncState === 'solo') {
            const soloRequests = resolveStudentSoloActivityRequestInputs(event.data.payload, localStudentIndicesRef.current)
            if (soloRequests.length > 0) {
              void (async () => {
                const { getActivity } = await import('@src/activities')
                const resolvedRequests = soloRequests.map((soloRequest) => {
                  const activity = getActivity(soloRequest.activityId)
                  return applyResolvedStandaloneEntryToSoloRequest(
                    soloRequest,
                    activity?.standaloneEntry
                      ? {
                        enabled: activity.standaloneEntry.enabled === true,
                        supportsDirectPath: activity.standaloneEntry.supportsDirectPath === true,
                        supportsPermalink: activity.standaloneEntry.supportsPermalink === true,
                      }
                      : null,
                  )
                })

                setSoloOverlays((current) => resolvedRequests.reduce(
                  (nextOverlays, resolvedRequest) => applyStudentSoloActivityRequest(nextOverlays, resolvedRequest),
                  current,
                ))
              })()
            }
          } else {
            const synchronizedRequest = resolveStudentSoloActivityRequest(
              event.data.payload,
              localStudentIndicesRef.current,
            )
            const synchronizedSlideKey = buildSyncDeckSlideKey(synchronizedRequest?.indices ?? null)
            if (synchronizedSlideKey) {
              setPendingSynchronizedActivityRequest({
                slideKey: synchronizedSlideKey,
                observedAt: Date.now(),
              })
            }
          }
        }

        if (
          event.data.action === 'activityBundlePreloadRequest'
          || event.data.action === 'activityPreloadRequest'
        ) {
          void preloadActivityBundlesFromGroupedRequestPayload(event.data.payload)
        }

        const compatibility = assessRevealSyncProtocolCompatibility(event.data.version)
        if (!compatibility.compatible) {
          traceSync('warn_inbound_iframe_payload_incompatible_protocol', {
            reason: compatibility.reason,
            expectedVersion: compatibility.expectedVersion,
            receivedVersion: compatibility.receivedVersion,
            action: event.data.action,
          })
        }
      }

      const localIndices = extractIndicesFromRevealStateMessage(event.data)
      if (localIndices) {
        const previousLocalIndices = localStudentIndicesRef.current
        localStudentIndicesRef.current = localIndices
        setStudentIndicesState(localIndices)

        const instructorIndices = lastInstructorIndicesRef.current
        if (
          suppressFallbackToInstructorRef.current
          && instructorIndices
          && localIndices.h === instructorIndices.h
          && localIndices.v === instructorIndices.v
          && localIndices.f === instructorIndices.f
        ) {
          suppressFallbackToInstructorRef.current = false
        }

        const maxPosition = resolveStudentEffectiveMaxPosition(
          instructorIndices,
          studentBoundaryStateRef.current.instructorGrant,
        )
        const isInstructorDrivenLocalMove = isExpectedInstructorDrivenLocalMove(
          expectedInstructorLocalTargetRef.current,
          localIndices,
        )
        const shouldEnableLocalBacktrackOptOut = shouldEnableBacktrackOptOutOnLocalMove({
          studentHasBacktrackOptOut: studentBacktrackOptOutRef.current,
          previousLocalPosition: previousLocalIndices,
          nextLocalPosition: localIndices,
          maxPosition,
          instructorPosition: instructorIndices,
        })
        if (isInstructorDrivenLocalMove) {
          expectedInstructorLocalTargetRef.current = null
        } else if (shouldEnableLocalBacktrackOptOut) {
          // The deck stays where the student went; instructor syncs now reach it as
          // syncInstructorPosition, which keeps its follow-mode boundary moving.
          setBacktrackOptOut(true)
        }

        console.info('[SyncDeck][StudentLocalIndicesUpdate]', {
          previousLocalIndices,
          localIndices,
          instructorIndices,
          maxPosition,
          isInstructorDrivenLocalMove,
          shouldEnableLocalBacktrackOptOut,
          backtrackOptOut: studentBacktrackOptOutRef.current,
          suppressFallbackToInstructor: suppressFallbackToInstructorRef.current,
        })

        if (shouldResetBacktrackOptOutByMaxPosition(studentBacktrackOptOutRef.current, localIndices, maxPosition)) {
          setBacktrackOptOut(false)
        }

        sendSyncContextToEmbeddedIframe()
      }

      const capabilities = extractNavigationCapabilitiesFromStateMessage(event.data)
      if (capabilities) {
        setNavigationCapabilities(capabilities)
        setNavigationCapabilityIndices(localIndices ?? localStudentIndicesRef.current)
      }

      if (!hasSeenIframeReadySignalRef.current && isRevealIframeReadySignal(event.data)) {
        hasSeenIframeReadySignalRef.current = true
        if (pendingPayloadQueueRef.current.length > 0) {
          const queuedPayloads = [...pendingPayloadQueueRef.current]
          pendingPayloadQueueRef.current = []
          for (const queuedPayload of queuedPayloads) {
            postOrQueuePayloadToIframe(queuedPayload)
          }
          traceSync('flush_queued_iframe_payloads', {
            count: queuedPayloads.length,
          })
        }
        if (pendingDrawingToolModeRef.current != null) {
          applyDrawingToolModeToIframe(pendingDrawingToolModeRef.current)
        }
        replayLatestInstructorSyncToIframe()
      }
    }

    window.addEventListener('message', handleIframeMessage)
    return () => {
      window.removeEventListener('message', handleIframeMessage)
    }
  }, [
    applyDrawingToolModeToIframe,
    postOrQueuePayloadToIframe,
    preloadActivityBundlesFromGroupedRequestPayload,
    replayLatestInstructorSyncToIframe,
    sendPayloadToIframe,
    sendSyncContextToEmbeddedIframe,
    setBacktrackOptOut,
    traceSync,
  ])

  const buildStudentWsUrl = useCallback((): string | null => {
    if (typeof window === 'undefined') {
      return null
    }

    return buildStudentWebSocketUrl({
      sessionId,
      presentationUrl,
      studentId: registeredStudentId,
      protocol: window.location.protocol,
      host: window.location.host,
    })
  }, [sessionId, presentationUrl, registeredStudentId])

  const { connect: connectStudentWs, disconnect: disconnectStudentWs, socketRef: studentSocketRef } =
    useResilientWebSocket({
      buildUrl: buildStudentWsUrl,
      shouldReconnect: Boolean(sessionId && presentationUrl && !presentationUrlError && !isStandaloneSession),
      onOpen: () => {
        setConnectionState('connected')
        setStatusMessage('Connected. Waiting for instructor sync…')
      },
      onClose: (event) => {
        const closeDecision = resolveSyncDeckStudentCloseDecision(event)
        if (closeDecision.clearCachedIdentity) {
          if (typeof window !== 'undefined' && sessionId) {
            window.sessionStorage.removeItem(`syncdeck_student_name_${sessionId}`)
            window.sessionStorage.removeItem(`syncdeck_student_id_${sessionId}`)
          }
          setRegisteredStudentName('')
          setRegisteredStudentId('')
          setJoinError(closeDecision.joinError)
          setConnectionState('disconnected')
          setStatusMessage(closeDecision.statusMessage)
          return
        }

        setConnectionState('disconnected')
        setStatusMessage(closeDecision.statusMessage)
      },
      onMessage: handleWsMessage,
      attachSessionEndedHandler,
    })

  useEffect(() => {
    if (!sessionId) {
      setError('Missing session id')
      setIsLoading(false)
      return
    }

    let isCancelled = false

    const loadSession = async (): Promise<void> => {
      try {
        const response = await fetch(`/api/session/${sessionId}`)
        if (!response.ok) {
          if (!isCancelled) {
            setError('Invalid or missing session')
            setIsLoading(false)
          }
          return
        }

        const payload = (await response.json()) as SessionResponsePayload
        const configuredPresentationUrl = payload.session?.data?.presentationUrl
        const standaloneMode = payload.session?.data?.standaloneMode === true
        if (typeof configuredPresentationUrl !== 'string' || !validatePresentationUrl(configuredPresentationUrl)) {
          if (!isCancelled) {
            setIsStandaloneSession(standaloneMode)
            setIsWaitingForConfiguration(true)
            setError(null)
            setIsLoading(false)
          }
          return
        }

        if (!isCancelled) {
          const existingEmbeddedActivities = normalizeSyncDeckEmbeddedActivities(
            payload.session?.data?.embeddedActivities,
          )
          setEmbeddedActivities(existingEmbeddedActivities)
          setPresentationUrl(configuredPresentationUrl)
          setIsStandaloneSession(standaloneMode)
          setIsWaitingForConfiguration(false)
          setError(null)
          setIsLoading(false)
        }
      } catch {
        if (!isCancelled) {
          setError('Unable to load session data')
          setIsLoading(false)
        }
      }
    }

    void loadSession()

    return () => {
      isCancelled = true
    }
  }, [sessionId])

  useEffect(() => {
    if (!sessionId || !isWaitingForConfiguration) {
      return
    }

    let isCancelled = false

    const checkConfiguration = async (): Promise<void> => {
      try {
        const response = await fetch(`/api/session/${sessionId}`)
        if (!response.ok || isCancelled) {
          return
        }

        const payload = (await response.json()) as SessionResponsePayload
        const configuredPresentationUrl = payload.session?.data?.presentationUrl
        const standaloneMode = payload.session?.data?.standaloneMode === true
        if (typeof configuredPresentationUrl !== 'string' || !validatePresentationUrl(configuredPresentationUrl)) {
          return
        }

        if (!isCancelled) {
          setPresentationUrl(configuredPresentationUrl)
          setIsStandaloneSession(standaloneMode)
          setIsWaitingForConfiguration(false)
          setConnectionState(standaloneMode ? 'connected' : 'disconnected')
          setStatusMessage(standaloneMode ? 'Standalone navigation enabled' : 'Waiting for instructor sync…')
        }
      } catch {
        return
      }
    }

    const intervalId = setInterval(() => {
      void checkConfiguration()
    }, 3000)
    void checkConfiguration()

    return () => {
      isCancelled = true
      clearInterval(intervalId)
    }
  }, [sessionId, isWaitingForConfiguration])

  useEffect(() => {
    if (
      !sessionId
      || !presentationUrl
      || isStandaloneSession
      || presentationUrlError
      || registeredStudentName.trim().length === 0
      || registeredStudentId.trim().length === 0
    ) {
      disconnectStudentWs()
      return undefined
    }

    // React Strict Mode mounts, cleans up, then remounts effects in
    // development. Defer the connect and mark cleanup disposed first so the
    // discarded setup cancels before it opens a real socket that would close
    // before its handshake. Matches SyncDeckManager's instructor-socket effect.
    let disposed = false
    let initialRetryTimeout: ReturnType<typeof setTimeout> | null = null
    queueMicrotask(() => {
      if (!disposed) {
        connectStudentWs()
      }
    })
    initialRetryTimeout = setTimeout(() => {
      if (!disposed && shouldRetryInitialSocket(studentSocketRef.current?.readyState)) {
        connectStudentWs()
      }
    }, INITIAL_SOCKET_RETRY_DELAY_MS)
    return () => {
      disposed = true
      if (initialRetryTimeout != null) {
        clearTimeout(initialRetryTimeout)
      }
      disconnectStudentWs()
    }
  }, [
    sessionId,
    presentationUrl,
    isStandaloneSession,
    presentationUrlError,
    registeredStudentName,
    registeredStudentId,
    connectStudentWs,
    disconnectStudentWs,
    studentSocketRef,
  ])

  const handleIframeLoad = useCallback(() => {
    hasSeenIframeReadySignalRef.current = false
    // A freshly loaded deck has no explicit boundary of its own, but payloads
    // queued before its ready signal are still delivered, including any host
    // boundary. Track the boundary the deck will actually hold.
    studentBoundaryStateRef.current = {
      ...studentBoundaryStateRef.current,
      hostBoundary: resolveQueuedHostLocalBoundary(pendingPayloadQueueRef.current),
    }
    const bootstrapPayloads = isStandaloneSession
      ? buildStandaloneBootstrapCommandMessages()
      : [buildStudentRoleCommandMessage()]

    for (const payload of bootstrapPayloads) {
      sendPayloadToIframe(payload)
    }

    if (isStandaloneSession) {
      setConnectionState('connected')
      setStatusMessage('Standalone navigation enabled')
      return
    }

    if (studentSocketRef.current?.readyState === WS_OPEN_READY_STATE) {
      setStatusMessage('Connected to instructor sync')
    }
  }, [isStandaloneSession, sendPayloadToIframe, studentSocketRef])

  const toggleStoryboard = useCallback(() => {
    sendPayloadToIframe(
      buildRevealCommandMessage('toggleOverview', {}),
    )
  }, [sendPayloadToIframe])

  const handleFastForwardToInstructor = useCallback(() => {
    const instructorIndices = lastInstructorIndicesRef.current
    if (!instructorIndices) {
      return
    }

    sendPayloadToIframe(
      buildRevealCommandMessage('setState', {
        state: {
          indexh: instructorIndices.h,
          indexv: instructorIndices.v,
          indexf: instructorIndices.f,
        },
      }),
    )
    localStudentIndicesRef.current = instructorIndices
    suppressFallbackToInstructorRef.current = false
    setBacktrackOptOut(false)
  }, [sendPayloadToIframe, setBacktrackOptOut])

  const syncState = computeStudentEmbeddedSyncState(
    studentIndicesState,
    lastInstructorIndicesRef.current,
  )
  const preferInstructorOverlay = shouldPreferInstructorOverlaySelection({
    syncState,
    isBacktrackOptOut,
    suppressFallbackToInstructor: suppressFallbackToInstructorRef.current,
  })
  const embeddedActivityKeys = Object.keys(embeddedActivities)
  const overlayNavigationKeys = buildStudentOverlayNavigationKeys({
    embeddedActivities,
    soloOverlays,
  })
  const studentAnchoredInstanceKey = resolveStudentActiveEmbeddedInstanceKey(
    embeddedActivities,
    studentIndicesState,
  )
  const instructorAnchoredInstanceKey = resolveStudentActiveEmbeddedInstanceKey(
    embeddedActivities,
    lastInstructorIndicesRef.current,
  )

  const activeEmbeddedInstanceKey = resolveStudentOverlayEmbeddedInstanceKey(
    embeddedActivities,
    studentIndicesState,
    lastInstructorIndicesRef.current,
    {
      preferInstructor: preferInstructorOverlay,
      fallbackOnMismatch: !preferInstructorOverlay && !suppressFallbackToInstructorRef.current,
    },
  )
  const activeEmbeddedActivity = activeEmbeddedInstanceKey
    ? (embeddedActivities[activeEmbeddedInstanceKey] ?? null)
    : null
  const activeEmbeddedActivityId = activeEmbeddedActivity?.activityId ?? null
  const activeEmbeddedChildSessionId = activeEmbeddedActivity?.childSessionId ?? null
  const activeEmbeddedEntryState = resolveEmbeddedChildEntryState({
    childSessionId: activeEmbeddedChildSessionId,
    studentId: registeredStudentId,
    entryRecord: embeddedEntryRecord,
  })
  const activeEmbeddedEntryKey = activeEmbeddedChildSessionId?.trim() && registeredStudentId.trim()
    ? buildEmbeddedChildEntryReadyKey(registeredStudentId.trim(), activeEmbeddedChildSessionId.trim())
    : null
  activeEmbeddedEntryKeyRef.current = activeEmbeddedEntryKey
  const hasActiveEmbeddedEntryRecoveryFailed = activeEmbeddedEntryState === 'failed'
  const activeSoloOverlay = activeEmbeddedInstanceKey
    ? null
    : (studentIndicesState ? (soloOverlays[`${studentIndicesState.h}:${studentIndicesState.v}`] ?? null) : null)
  const hasPendingSynchronizedActivityRequest = hasPendingSynchronizedActivityRequestForCurrentSlide({
    pendingRequest: pendingSynchronizedActivityRequest,
    studentIndices: studentIndicesState,
    now: Date.now(),
  })
  const showInstructorPendingActivityNotice = shouldShowInstructorPendingActivityNotice({
    hasActiveEmbeddedActivity: activeEmbeddedActivity != null,
    hasActiveSoloOverlay: activeSoloOverlay != null,
    instructorAnchoredInstanceKey,
    hasPendingSynchronizedActivityRequest,
    studentIndices: studentIndicesState,
    instructorIndices: lastInstructorIndicesRef.current,
    isBacktrackOptOut,
  })
  const shouldAutoActivateReleasedResonance = shouldAutoActivateReleasedResonanceQuestions({
    activeEmbeddedActivityId,
    activeEmbeddedInstanceKey,
    studentAnchoredInstanceKey,
    instructorAnchoredInstanceKey,
    instructorIndices: lastInstructorIndicesRef.current,
    syncState,
    isBacktrackOptOut,
  })
  const overlayNavigationBaseIndices = resolveStudentOverlayNavigationBaseIndices({
    studentIndices: studentIndicesState,
    studentAnchoredInstanceKey,
    activeEmbeddedInstanceKey,
  })
  const overlayVerticalNavigationCapabilities = deriveEmbeddedOverlayVerticalNavigationCapabilities(
    overlayNavigationKeys,
    overlayNavigationBaseIndices,
  )
  const canMoveBack =
    navigationCapabilities?.canGoBack === true
    || (overlayNavigationBaseIndices ? overlayNavigationBaseIndices.h > 0 : false)
  const canMoveForward =
    navigationCapabilities?.canGoForward !== false
  const canMoveUp =
    resolveEmbeddedOverlayVerticalMoveAllowed({
      direction: 'up',
      iframeCapability: resolveCurrentSlideNavigationCapability({
        iframeCapability: navigationCapabilities?.canGoUp ?? null,
        capabilityIndices: navigationCapabilityIndices,
        currentIndices: overlayNavigationBaseIndices,
      }),
      derivedCapabilities: overlayVerticalNavigationCapabilities,
      fallbackAllowed: overlayNavigationBaseIndices ? overlayNavigationBaseIndices.v > 0 : false,
    })
  const canMoveDown =
    resolveEmbeddedOverlayVerticalMoveAllowed({
      direction: 'down',
      iframeCapability: resolveCurrentSlideNavigationCapability({
        iframeCapability: navigationCapabilities?.canGoDown ?? null,
        capabilityIndices: navigationCapabilityIndices,
        currentIndices: overlayNavigationBaseIndices,
      }),
      derivedCapabilities: overlayVerticalNavigationCapabilities,
      fallbackAllowed: overlayNavigationBaseIndices ? overlayNavigationBaseIndices.v === 0 : false,
    })

  useEffect(() => {
    if (
      !sessionId
      || !activeEmbeddedInstanceKey
      || !activeEmbeddedChildSessionId
      || !registeredStudentId
      || !shouldAutoActivateReleasedResonance
    ) {
      return
    }

    const activationKey = `${activeEmbeddedChildSessionId}:${registeredStudentId}`
    if (!tryClaimReleasedResonanceAutoActivation(autoActivatedReleasedResonanceKeysRef.current, activationKey)) {
      return
    }

    const abortController = new AbortController()

    void (async () => {
      try {
        const response = await fetch(`/api/syncdeck/${encodeURIComponent(sessionId)}/embedded-activity/auto-activate`, {
          method: 'POST',
          headers: {
            'Content-Type': 'application/json',
          },
          body: JSON.stringify({
            instanceKey: activeEmbeddedInstanceKey,
            childSessionId: activeEmbeddedChildSessionId,
            studentId: registeredStudentId,
            autoActivateAllQuestions: true,
          }),
          signal: abortController.signal,
        })

        if (!response.ok) {
          releaseResonanceAutoActivationClaim(autoActivatedReleasedResonanceKeysRef.current, activationKey)
        }
      } catch {
        releaseResonanceAutoActivationClaim(autoActivatedReleasedResonanceKeysRef.current, activationKey)
      }
    })()

    return () => {
      abortController.abort()
    }
  }, [
    activeEmbeddedChildSessionId,
    activeEmbeddedInstanceKey,
    registeredStudentId,
    sessionId,
    shouldAutoActivateReleasedResonance,
  ])

  // Fetch an entry handoff for the active child when the socket has not
  // delivered one; the child's iframe stays unmounted until one is stored.
  useEffect(() => {
    if (
      typeof window === 'undefined'
      || !sessionId
      || !activeEmbeddedInstanceKey
      || !activeEmbeddedActivityId
      || !activeEmbeddedChildSessionId
      || activeEmbeddedEntryState !== 'awaiting-handoff'
    ) {
      return
    }

    const studentId = registeredStudentId.trim()
    const recoveryKey = buildEmbeddedChildEntryReadyKey(studentId, activeEmbeddedChildSessionId.trim())
    const abortController = new AbortController()
    const { signal } = abortController

    // Each attempt has its own timeout, so a stalled request fails that
    // attempt instead of holding the retry loop and the Try again control.
    // Effect cleanup aborts the in-flight attempt through the same controller.
    const requestEntry = async (): Promise<boolean> => {
      const attemptController = new AbortController()
      const abortAttempt = () => attemptController.abort()
      signal.addEventListener('abort', abortAttempt)
      const attemptTimeout = window.setTimeout(abortAttempt, EMBEDDED_ENTRY_RECOVERY_ATTEMPT_TIMEOUT_MS)
      try {
        const response = await fetch(`/api/syncdeck/${encodeURIComponent(sessionId)}/embedded-activity/entry`, {
          method: 'POST',
          headers: {
            'Content-Type': 'application/json',
          },
          body: JSON.stringify({
            instanceKey: activeEmbeddedInstanceKey,
            childSessionId: activeEmbeddedChildSessionId,
            studentId,
          }),
          signal: attemptController.signal,
        })
        if (!response.ok || attemptController.signal.aborted) {
          return false
        }

        const recoveredEntry = shouldPersistRecoveredEmbeddedEntryResponse({
          response: (await response.json()) as SyncDeckEmbeddedEntryResponse,
          activeEmbeddedChildSessionId,
        })
        if (attemptController.signal.aborted || !recoveredEntry) {
          return false
        }
        return persistEmbeddedEntryParticipantToken({
          sessionStorage: window.sessionStorage,
          activityId: activeEmbeddedActivityId,
          childSessionId: recoveredEntry.childSessionId,
          entryParticipantToken: recoveredEntry.entryParticipantToken,
        })
      } catch {
        return false
      } finally {
        window.clearTimeout(attemptTimeout)
        signal.removeEventListener('abort', abortAttempt)
      }
    }

    void (async () => {
      for (let attempt = 0; attempt < EMBEDDED_ENTRY_RECOVERY_MAX_ATTEMPTS; attempt += 1) {
        if (attempt > 0) {
          await new Promise((resolve) => window.setTimeout(resolve, EMBEDDED_ENTRY_RECOVERY_RETRY_DELAY_MS))
        }
        if (signal.aborted) {
          return
        }
        if (await requestEntry()) {
          if (!signal.aborted) {
            setEmbeddedEntryRecord((current) => acceptEmbeddedChildEntryDelivery(current, recoveryKey, recoveryKey))
          }
          return
        }
      }
      if (!signal.aborted) {
        console.warn(JSON.stringify({
          activity: 'syncdeck',
          event: 'embedded-entry-recovery-failed',
          activityId: activeEmbeddedActivityId,
          attempts: EMBEDDED_ENTRY_RECOVERY_MAX_ATTEMPTS,
        }))
        setEmbeddedEntryRecord((current) => failEmbeddedChildEntryRecovery(current, recoveryKey))
      }
    })()

    return () => {
      abortController.abort()
    }
  }, [
    activeEmbeddedActivityId,
    activeEmbeddedChildSessionId,
    activeEmbeddedEntryState,
    activeEmbeddedInstanceKey,
    registeredStudentId,
    sessionId,
  ])

  // Readiness and failure last for one activation: when the student leaves
  // the child, or it ends, a later activation recovers a fresh handoff.
  useEffect(() => {
    if (!activeEmbeddedEntryKey) {
      return
    }
    return () => {
      setEmbeddedEntryRecord((current) => endEmbeddedChildEntryActivation(current, activeEmbeddedEntryKey))
    }
  }, [activeEmbeddedEntryKey])

  useEffect(() => {
    if (
      !sessionId
      || syncState !== 'synchronized'
      || activeEmbeddedInstanceKey != null
      || !studentIndicesState
      || !hasPendingSynchronizedActivityRequest
    ) {
      return
    }

    void reconcileEmbeddedActivitiesSnapshot()

    const reconcileInterval = window.setInterval(() => {
      void reconcileEmbeddedActivitiesSnapshot()
    }, 1500)

    return () => {
      window.clearInterval(reconcileInterval)
    }
  }, [
    activeEmbeddedInstanceKey,
    hasPendingSynchronizedActivityRequest,
    reconcileEmbeddedActivitiesSnapshot,
    sessionId,
    studentIndicesState,
    syncState,
  ])

  useEffect(() => {
    console.info('[SyncDeck][StudentOverlaySelection]', {
      activeEmbeddedInstanceKey,
      activeEmbeddedActivityId: activeEmbeddedActivity?.activityId ?? null,
      studentAnchoredInstanceKey,
      instructorAnchoredInstanceKey,
      embeddedActivityKeys,
      preferInstructorOverlay,
      studentIndicesState,
      instructorIndices: lastInstructorIndicesRef.current,
      syncState,
      isBacktrackOptOut,
      suppressFallbackToInstructor: suppressFallbackToInstructorRef.current,
    })
  }, [
    activeEmbeddedActivity?.activityId,
    activeEmbeddedInstanceKey,
    embeddedActivityKeys,
    instructorAnchoredInstanceKey,
    isBacktrackOptOut,
    preferInstructorOverlay,
    studentAnchoredInstanceKey,
    studentIndicesState,
    syncState,
  ])

  useEffect(() => {
    if (syncState !== 'solo' && Object.keys(soloOverlays).length > 0) {
      setSoloOverlays({})
    }
  }, [soloOverlays, syncState])

  useEffect(() => {
    if (syncState !== 'solo') {
      return
    }

    const launchableEntries = Object.entries(soloOverlays).filter(([, overlay]) => {
      return overlay.src == null && overlay.selectedOptions != null
    })
    if (launchableEntries.length === 0) {
      return
    }

    let isCancelled = false

    void (async () => {
      const { launchActivityPersistentSoloEntry } = await import('@src/activities')

      for (const [slideKey, overlay] of launchableEntries) {
        if (isCancelled) {
          return
        }

        const selectedOptions = overlay.selectedOptions
        if (!selectedOptions) {
          continue
        }

        try {
          const launchResult = await launchActivityPersistentSoloEntry(overlay.activityId, {
            hash: '',
            search: '',
            selectedOptions,
          })

          if (isCancelled) {
            return
          }

          if (!launchResult) {
            setSoloOverlays((current) => {
              const existing = current[slideKey]
              if (
                !existing
                || existing.activityId !== overlay.activityId
                || getSoloOverlaySelectedOptionsComparisonKey(existing) !== getSelectedOptionsComparisonKey(overlay.selectedOptions)
              ) {
                return current
              }

              return {
                ...current,
                [slideKey]: {
                  activityId: overlay.activityId,
                  notice: 'Unable to launch this solo activity.',
                },
              }
            })
            continue
          }

          const nextSrc = typeof launchResult.navigateTo === 'string' && launchResult.navigateTo.length > 0
            ? launchResult.navigateTo
            : typeof launchResult.sessionId === 'string' && launchResult.sessionId.length > 0
              ? `/${encodeURIComponent(launchResult.sessionId)}`
              : null

          if (
            typeof window !== 'undefined'
            && typeof launchResult.sessionId === 'string'
            && launchResult.sessionId.length > 0
            && registeredStudentName.trim().length > 0
            && registeredStudentId.trim().length > 0
          ) {
            const launchedSessionId = launchResult.sessionId
            persistSessionParticipantIdentity(
              window.localStorage,
              launchedSessionId,
              registeredStudentName,
              registeredStudentId,
            )
            void persistWaitingRoomServerBackedHandoff({
              storage: window.sessionStorage,
              storageKey: buildSessionEntryParticipantStorageKey(overlay.activityId, launchedSessionId),
              values: {
                displayName: registeredStudentName,
                participantId: registeredStudentId,
              },
              submitApiUrl: buildSessionEntryParticipantSubmitApiUrl(launchedSessionId),
              participantContextStorage: window.localStorage,
              sessionParticipantContextSessionId: launchedSessionId,
            })
          }

          setSoloOverlays((current) => {
            const existing = current[slideKey]
            if (
              !existing
              || existing.activityId !== overlay.activityId
              || getSoloOverlaySelectedOptionsComparisonKey(existing) !== getSelectedOptionsComparisonKey(overlay.selectedOptions)
            ) {
              return current
            }

            if (!nextSrc) {
              return {
                ...current,
                [slideKey]: {
                  activityId: overlay.activityId,
                  notice: 'This activity requires a live session.',
                },
              }
            }

            return {
              ...current,
              [slideKey]: {
                activityId: overlay.activityId,
                src: nextSrc,
                selectedOptionsComparisonKey: getSelectedOptionsComparisonKey(overlay.selectedOptions),
              },
            }
          })
        } catch {
          if (isCancelled) {
            return
          }

          setSoloOverlays((current) => {
            const existing = current[slideKey]
            if (
              !existing
              || existing.activityId !== overlay.activityId
              || getSoloOverlaySelectedOptionsComparisonKey(existing) !== getSelectedOptionsComparisonKey(overlay.selectedOptions)
            ) {
              return current
            }

            return {
              ...current,
              [slideKey]: {
                activityId: overlay.activityId,
                notice: 'Unable to launch this solo activity.',
              },
            }
          })
        }
      }
    })()

    return () => {
      isCancelled = true
    }
  }, [soloOverlays, syncState])

  useEffect(() => {
    sendSyncContextToEmbeddedIframe()
  }, [activeEmbeddedInstanceKey, sendSyncContextToEmbeddedIframe, studentIndicesState, syncState])

  const sendStudentOverlayNavigation = useCallback((direction: 'left' | 'right' | 'up' | 'down') => {
    if (
      direction === 'right'
      && shouldUseStudentFragmentCatchupForwardNavigation({
        studentIndices: studentIndicesState,
        instructorIndices: lastInstructorIndicesRef.current,
      })
    ) {
      activateOverlayNavClickShield()
      sendPayloadToIframe(buildRevealCommandMessage('right', {}))
      return
    }

    const optimisticIndices = resolveOptimisticEmbeddedOverlayIndices(
      overlayNavigationKeys,
      overlayNavigationBaseIndices,
      direction,
    )

    console.info('[SyncDeck][StudentOverlayNavRequest]', {
      direction,
      overlayNavigationBaseIndices,
      studentIndicesState,
      studentAnchoredInstanceKey,
      activeEmbeddedInstanceKey,
      optimisticIndices,
    })

    if (optimisticIndices) {
      activateOverlayNavClickShield()
      suppressFallbackToInstructorRef.current = true
      localStudentIndicesRef.current = optimisticIndices
      setStudentIndicesState(optimisticIndices)
      const maxPosition = resolveStudentEffectiveMaxPosition(
        lastInstructorIndicesRef.current,
        studentBoundaryStateRef.current.instructorGrant,
      )
      const payloads = buildStudentLocalNavigationPayloads({
        optimisticIndices,
        maxPosition,
      })
      if (maxPosition) {
        studentBoundaryStateRef.current = { ...studentBoundaryStateRef.current, hostBoundary: maxPosition }
      }
      for (const payload of payloads) {
        sendPayloadToIframe(payload)
      }
      return
    }
  }, [
    activateOverlayNavClickShield,
    activeEmbeddedInstanceKey,
    overlayNavigationKeys,
    overlayNavigationBaseIndices,
    sendPayloadToIframe,
    studentIndicesState,
    studentAnchoredInstanceKey,
  ])

  const handleStudentOverlayBack = useCallback(() => {
    if (!canMoveBack) {
      return
    }
    sendStudentOverlayNavigation('left')
  }, [canMoveBack, sendStudentOverlayNavigation])

  const handleStudentOverlayForward = useCallback(() => {
    if (!canMoveForward) {
      return
    }
    sendStudentOverlayNavigation('right')
  }, [canMoveForward, sendStudentOverlayNavigation])

  const handleStudentOverlayUp = useCallback(() => {
    if (!canMoveUp) {
      return
    }
    sendStudentOverlayNavigation('up')
  }, [canMoveUp, sendStudentOverlayNavigation])

  const handleStudentOverlayDown = useCallback(() => {
    if (!canMoveDown) {
      return
    }
    sendStudentOverlayNavigation('down')
  }, [canMoveDown, sendStudentOverlayNavigation])

  const handleStudentOverlayNavigationClick = (
    event: MouseEvent<HTMLButtonElement>,
    direction: 'left' | 'right' | 'up' | 'down',
  ): void => {
    consumeEmbeddedOverlayNavigationEvent(event)
    if (consumeOverlayNavClick()) {
      return
    }
    if (direction === 'left') {
      handleStudentOverlayBack()
      return
    }
    if (direction === 'right') {
      handleStudentOverlayForward()
      return
    }
    if (direction === 'up') {
      handleStudentOverlayUp()
      return
    }
    handleStudentOverlayDown()
  }

  const handleStudentOverlayNavigationPointerDown = (
    event: PointerEvent<HTMLButtonElement>,
    direction: 'left' | 'right' | 'up' | 'down',
  ): void => {
    if (!shouldHandleEmbeddedOverlayNavigationPointerDown(event)) {
      return
    }
    if (!shouldNavigateEmbeddedOverlayOnPointerDown(event)) {
      return
    }
    consumeEmbeddedOverlayNavigationEvent(event)
    beginOverlayNavPointerDownHandling()
    if (direction === 'left') {
      handleStudentOverlayBack()
      return
    }
    if (direction === 'right') {
      handleStudentOverlayForward()
      return
    }
    if (direction === 'up') {
      handleStudentOverlayUp()
      return
    }
    handleStudentOverlayDown()
  }

  const handleStudentOverlayNavigationGutterPointerDown = (
    event: PointerEvent<HTMLDivElement>,
  ): void => {
    if (!shouldHandleEmbeddedOverlayNavigationPointerDown(event)) {
      return
    }

    consumeEmbeddedOverlayNavigationEvent(event)
  }

  if (!sessionId) {
    return (
      <div className="p-6 max-w-3xl mx-auto space-y-3">
        <h1 className="text-2xl font-bold">SyncDeck</h1>
        <p className="text-sm text-red-600">Missing session id</p>
      </div>
    )
  }

  if (isLoading) {
    return <div className="p-6">Loading SyncDeck session…</div>
  }

  if (isWaitingForConfiguration) {
    return (
      <div className="p-6 max-w-3xl mx-auto space-y-3">
        <h1 className="text-2xl font-bold">SyncDeck</h1>
        <p className="text-sm text-gray-700">Waiting for instructor to configure the presentation…</p>
      </div>
    )
  }

  if (error || presentationUrlError || !presentationUrl) {
    return (
      <div className="p-6 max-w-3xl mx-auto space-y-3">
        <h1 className="text-2xl font-bold">SyncDeck</h1>
        <p className="text-sm text-gray-700">{error || presentationUrlError || 'Session unavailable.'}</p>
      </div>
    )
  }

  if (registeredStudentName.trim().length === 0 || registeredStudentId.trim().length === 0) {
    return (
      <div className="fixed inset-0 z-10 bg-white flex items-center justify-center p-6">
        <div className="w-full max-w-md border border-gray-200 rounded p-4 space-y-3">
          <h1 className="text-xl font-bold text-gray-800">Return to Waiting Room</h1>
          <p className="text-sm text-gray-700">
            SyncDeck now expects student entry to come through the waiting room before the presentation loads.
          </p>
          {joinError ? <p className="text-sm text-red-600">{joinError}</p> : null}
          <button
            type="button"
            onClick={() => {
              if (typeof window !== 'undefined') {
                window.location.reload()
              }
            }}
            className="px-3 py-2 rounded bg-indigo-600 text-white text-sm font-semibold hover:bg-indigo-700"
          >
            Reload Entry Flow
          </button>
        </div>
      </div>
    )
  }

  return (
    <div className="fixed inset-0 z-10 bg-white flex flex-col overflow-hidden">
      <div className="bg-white border-b border-gray-200 w-full px-6 py-4 flex items-center justify-between gap-3">
        <div className="flex items-center">
          <h1 className="text-2xl font-bold text-gray-800">SyncDeck</h1>
          <button
            type="button"
            onClick={toggleStoryboard}
            className={`ml-3 px-2 py-1 rounded border text-gray-700 ${
              isStoryboardOpen
                ? 'border-indigo-600 bg-indigo-50 text-indigo-700'
                : 'border-gray-300 hover:bg-gray-50'
            }`}
            title={isStoryboardOpen ? 'Hide storyboard' : 'Show storyboard'}
            aria-label={isStoryboardOpen ? 'Hide storyboard' : 'Show storyboard'}
          >
            🎞️
          </button>
          {isBacktrackOptOut ? (
            <button
              type="button"
              onClick={handleFastForwardToInstructor}
              className="ml-2 px-2 py-1 rounded border border-indigo-600 bg-indigo-50 text-indigo-700 hover:bg-indigo-100"
              title="Fast-forward to instructor"
              aria-label="Fast-forward to instructor"
            >
              ⏩
            </button>
          ) : null}
        </div>
        <div className="flex items-center gap-4 min-w-0">
          <ConnectionStatusDot state={connectionState} tooltip={statusMessage} />
          <p className="text-sm text-gray-600 whitespace-nowrap">
            Join Code: <span className="font-mono font-bold text-xl text-gray-800">{sessionId}</span>
          </p>
        </div>
      </div>

      <div className="relative flex-1 min-h-0 w-full overflow-hidden bg-white">
        <iframe
          ref={iframeRef}
          title="SyncDeck Student Presentation"
          src={presentationUrl}
          className="w-full h-full"
          allow="fullscreen"
          sandbox={SYNCDECK_PRESENTATION_IFRAME_SANDBOX_WITH_UNSANDBOXED_POPUPS}
          onLoad={handleIframeLoad}
        />

        <div
          ref={overlayNavClickShieldRef}
          aria-hidden="true"
          className="absolute inset-0 z-[15] bg-transparent pointer-events-none"
        />

        {activeEmbeddedActivity ? (
          <div className="absolute inset-0 z-10 bg-white p-14">
            <div className="w-full h-full rounded-lg border border-gray-200 bg-white shadow-sm overflow-hidden">
              {activeEmbeddedEntryState === 'ready' ? (
                <iframe
                  ref={embeddedActivityIframeRef}
                  title={`Embedded ${activeEmbeddedActivity.activityId} activity`}
                  src={`/${encodeURIComponent(activeEmbeddedActivity.childSessionId)}`}
                  className="w-full h-full border-0"
                  allow={SYNCDECK_EMBEDDED_ACTIVITY_IFRAME_ALLOW}
                  sandbox={SYNCDECK_IFRAME_SANDBOX}
                  onLoad={sendSyncContextToEmbeddedIframe}
                />
              ) : (
                <div
                  className="w-full h-full flex flex-col items-center justify-center gap-3 p-6 text-center"
                  role="status"
                  aria-live="polite"
                  aria-busy={!hasActiveEmbeddedEntryRecoveryFailed}
                >
                  {hasActiveEmbeddedEntryRecoveryFailed ? (
                    <>
                      <p className="text-sm text-gray-700">Unable to join this activity.</p>
                      <button
                        type="button"
                        onClick={() => {
                          if (activeEmbeddedEntryKey) {
                            setEmbeddedEntryRecord((current) =>
                              endEmbeddedChildEntryActivation(current, activeEmbeddedEntryKey),
                            )
                          }
                        }}
                        className="px-3 py-2 rounded bg-indigo-600 text-white text-sm font-semibold hover:bg-indigo-700"
                      >
                        Try again
                      </button>
                    </>
                  ) : (
                    <p className="text-sm text-gray-700">Joining activity…</p>
                  )}
                </div>
              )}
            </div>
          </div>
        ) : null}

        {!activeEmbeddedActivity && activeSoloOverlay ? (
          activeSoloOverlay.src ? (
            <div className="absolute inset-0 z-10 bg-white p-14">
              <div className="w-full h-full rounded-lg border border-gray-200 bg-white shadow-sm overflow-hidden">
                <iframe
                  ref={embeddedActivityIframeRef}
                  title={`Solo ${activeSoloOverlay.activityId} activity`}
                  src={activeSoloOverlay.src}
                  className="w-full h-full border-0"
                  allow={SYNCDECK_EMBEDDED_ACTIVITY_IFRAME_ALLOW}
                  sandbox={SYNCDECK_IFRAME_SANDBOX}
                  onLoad={sendSyncContextToEmbeddedIframe}
                />
              </div>
            </div>
          ) : (
            <div className={`absolute inset-0 z-10 flex items-center justify-center ${getStudentOverlayBackdropClass()} p-6`}>
              <div className="max-w-lg rounded-lg border border-gray-300 bg-white p-4 shadow-sm space-y-3 text-center">
                <h2 className="text-lg font-semibold text-gray-900">Solo Embedded Activity</h2>
                <p className="text-sm text-gray-700">
                  {activeSoloOverlay.notice ?? 'This activity requires a live session. Solo launch is not available on this slide.'}
                </p>
              </div>
            </div>
          )
        ) : null}

        {!activeEmbeddedActivity && showInstructorPendingActivityNotice ? (
          <div className={`absolute inset-0 z-10 flex items-center justify-center ${getStudentOverlayBackdropClass()} p-6`}>
            <div className="max-w-lg rounded-lg border border-amber-300 bg-amber-50 p-4 shadow-sm space-y-3 text-center">
              <h2 className="text-lg font-semibold text-amber-900">Activity Is Starting</h2>
              <p className="text-sm text-amber-900">
                Your instructor is on an embedded activity slide. This activity session is not ready yet, so you are
                viewing the presentation for now.
              </p>
              <p className="text-xs text-amber-800">
                It will open automatically as soon as the instructor launches the activity for this slide.
              </p>
            </div>
          </div>
        ) : null}

        {shouldRenderStudentOverlayNavigation({
          activeEmbeddedActivity,
          activeSoloOverlay,
        }) ? (
          <>
            <div
              aria-hidden="true"
              className="absolute left-0 top-0 bottom-0 z-[16] w-14"
              onPointerDown={handleStudentOverlayNavigationGutterPointerDown}
              onClick={consumeEmbeddedOverlayNavigationEvent}
            />
            <div
              aria-hidden="true"
              className="absolute right-0 top-0 bottom-0 z-[16] w-14"
              onPointerDown={handleStudentOverlayNavigationGutterPointerDown}
              onClick={consumeEmbeddedOverlayNavigationEvent}
            />
              <button
                type="button"
                onPointerDown={(event) => {
                  if (!canMoveBack) {
                    consumeEmbeddedOverlayNavigationEvent(event)
                    return
                  }
                  handleStudentOverlayNavigationPointerDown(event, 'left')
                }}
                onPointerCancel={handleOverlayNavPointerCancel}
                onClick={(event) => {
                  if (!canMoveBack) {
                    consumeEmbeddedOverlayNavigationEvent(event)
                    return
                  }
                  handleStudentOverlayNavigationClick(event, 'left')
                }}
                aria-disabled={!canMoveBack}
                aria-label="Previous slide"
                title="Previous slide"
                className={`absolute left-3 top-1/2 -translate-y-1/2 z-20 rounded-full border px-3 py-2 text-white shadow-sm ${
                  canMoveBack
                    ? 'border-white/20 bg-black/60 hover:bg-black/75'
                    : 'cursor-not-allowed border-white/45 bg-transparent text-white/65'
                }`}
              >
                <EmbeddedOverlayNavigationIcon direction="left" />
              </button>
              <button
                type="button"
                onPointerDown={(event) => {
                  if (!canMoveUp) {
                    consumeEmbeddedOverlayNavigationEvent(event)
                    return
                  }
                  handleStudentOverlayNavigationPointerDown(event, 'up')
                }}
                onPointerCancel={handleOverlayNavPointerCancel}
                onClick={(event) => {
                  if (!canMoveUp) {
                    consumeEmbeddedOverlayNavigationEvent(event)
                    return
                  }
                  handleStudentOverlayNavigationClick(event, 'up')
                }}
                aria-disabled={!canMoveUp}
                aria-label="Move up"
                title="Move up"
                className={`absolute top-3 left-1/2 -translate-x-1/2 z-20 rounded-full border px-3 py-2 text-white shadow-sm ${
                  canMoveUp
                    ? 'border-white/20 bg-black/60 hover:bg-black/75'
                    : 'cursor-not-allowed border-white/45 bg-transparent text-white/65'
                }`}
              >
                <EmbeddedOverlayNavigationIcon direction="up" />
              </button>
              <button
                type="button"
                onPointerDown={(event) => {
                  if (!canMoveForward) {
                    consumeEmbeddedOverlayNavigationEvent(event)
                    return
                  }
                  handleStudentOverlayNavigationPointerDown(event, 'right')
                }}
                onPointerCancel={handleOverlayNavPointerCancel}
                onClick={(event) => {
                  if (!canMoveForward) {
                    consumeEmbeddedOverlayNavigationEvent(event)
                    return
                  }
                  handleStudentOverlayNavigationClick(event, 'right')
                }}
                aria-disabled={!canMoveForward}
                aria-label="Next slide"
                title="Next slide"
                className={`absolute right-3 top-1/2 -translate-y-1/2 z-20 rounded-full border px-3 py-2 text-white shadow-sm ${
                  canMoveForward
                    ? 'border-white/20 bg-black/60 hover:bg-black/75'
                    : 'cursor-not-allowed border-white/45 bg-transparent text-white/65'
                }`}
              >
                <EmbeddedOverlayNavigationIcon direction="right" />
              </button>
              <button
                type="button"
                onPointerDown={(event) => {
                  if (!canMoveDown) {
                    consumeEmbeddedOverlayNavigationEvent(event)
                    return
                  }
                  handleStudentOverlayNavigationPointerDown(event, 'down')
                }}
                onPointerCancel={handleOverlayNavPointerCancel}
                onClick={(event) => {
                  if (!canMoveDown) {
                    consumeEmbeddedOverlayNavigationEvent(event)
                    return
                  }
                  handleStudentOverlayNavigationClick(event, 'down')
                }}
                aria-disabled={!canMoveDown}
                aria-label="Move down"
                title="Move down"
                className={`absolute bottom-3 left-1/2 -translate-x-1/2 z-20 rounded-full border px-3 py-2 text-white shadow-sm ${
                  canMoveDown
                    ? 'border-white/20 bg-black/60 hover:bg-black/75'
                    : 'cursor-not-allowed border-white/45 bg-transparent text-white/65'
                }`}
              >
                <EmbeddedOverlayNavigationIcon direction="down" />
              </button>
          </>
        ) : null}

      </div>
    </div>
  )
}

export default SyncDeckStudent
