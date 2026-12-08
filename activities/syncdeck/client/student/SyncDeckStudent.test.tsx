import assert from 'node:assert/strict'
import test from 'node:test'
import { renderToStaticMarkup } from 'react-dom/server'
import { MemoryRouter, Route, Routes } from 'react-router'
import SyncDeckStudent from './SyncDeckStudent.js'
import { toRevealCommandMessage } from './SyncDeckStudent.js'
import { toRevealBoundaryCommandMessage } from './SyncDeckStudent.js'
import { buildStudentRoleCommandMessage } from './SyncDeckStudent.js'
import { buildStandaloneBootstrapCommandMessages } from './SyncDeckStudent.js'
import { applyResolvedStandaloneEntryToSoloRequest } from './SyncDeckStudent.js'
import { buildStudentOverlayNavigationKeys } from './SyncDeckStudent.js'
import { buildStudentWebSocketUrl } from './SyncDeckStudent.js'
import { getStudentOverlayBackdropClass } from './SyncDeckStudent.js'
import { resolveCurrentSlideNavigationCapability } from './SyncDeckStudent.js'
import { resolveConfiguredPresentationOrigin } from './SyncDeckStudent.js'
import { resolveIframePostMessageTargetOrigin } from './SyncDeckStudent.js'
import { shouldRenderStudentOverlayNavigation } from './SyncDeckStudent.js'
import { shouldSuppressForwardInstructorSync } from './SyncDeckStudent.js'
import { shouldResetBacktrackOptOutByMaxPosition } from './SyncDeckStudent.js'
import { shouldEnableBacktrackOptOutOnLocalMove } from './SyncDeckStudent.js'
import { isExpectedInstructorDrivenLocalMove } from './SyncDeckStudent.js'
import { shouldForceFollowInstructorSetState } from './SyncDeckStudent.js'
import { shouldSuppressInstructorVerticalSetStateSync } from './SyncDeckStudent.js'
import { shouldSuppressInstructorRevealCommandForwarding } from './SyncDeckStudent.js'
import { extractIndicesFromRevealStateMessage } from './SyncDeckStudent.js'
import { resolveInboundPayloadType } from './SyncDeckStudent.js'
import { resolveSemanticInstructorCommandName } from './SyncDeckStudent.js'
import { shouldQueuePayloadUntilIframeReady } from './SyncDeckStudent.js'
import { enqueuePendingIframePayload } from './SyncDeckStudent.js'
import { normalizeSyncDeckEmbeddedActivities } from './SyncDeckStudent.js'
import { applySyncDeckEmbeddedLifecyclePayload } from './SyncDeckStudent.js'
import { resolveStudentActiveEmbeddedInstanceKey } from './SyncDeckStudent.js'
import { resolveStudentActiveEmbeddedInstanceKeyWithFallback } from './SyncDeckStudent.js'
import { resolveStudentOverlayEmbeddedInstanceKey } from './SyncDeckStudent.js'
import { resolveStudentOverlayNavigationBaseIndices } from './SyncDeckStudent.js'
import { resolveEmbeddedChildEntryState } from './SyncDeckStudent.js'
import { acceptEmbeddedChildEntryDelivery } from './SyncDeckStudent.js'
import { endEmbeddedChildEntryActivation } from './SyncDeckStudent.js'
import { failEmbeddedChildEntryRecovery } from './SyncDeckStudent.js'
import type { EmbeddedChildEntryRecord } from './SyncDeckStudent.js'
import { buildEmbeddedChildEntryReadyKey } from './SyncDeckStudent.js'
import { persistEmbeddedEntryParticipantToken } from './SyncDeckStudent.js'
import { shouldPersistRecoveredEmbeddedEntryResponse } from './SyncDeckStudent.js'
import { extractNavigationCapabilitiesFromStateMessage } from './SyncDeckStudent.js'
import { shouldUseStudentFragmentCatchupForwardNavigation } from './SyncDeckStudent.js'
import { computeStudentEmbeddedSyncState } from './SyncDeckStudent.js'
import { shouldAutoActivateReleasedResonanceQuestions } from './SyncDeckStudent.js'
import { tryClaimReleasedResonanceAutoActivation } from './SyncDeckStudent.js'
import { releaseResonanceAutoActivationClaim } from './SyncDeckStudent.js'
import { buildStudentLocalNavigationPayloads } from './SyncDeckStudent.js'
import {
  buildStudentLocalBoundaryRefreshPayload,
  INITIAL_STUDENT_BOUNDARY_STATE,
  isInstructorBoundaryMutationCommand,
  resolveHostLocalBoundaryRefresh,
  resolveSuppressedInstructorPositionSync,
  resolveExpiredInstructorGrantRetirement,
  isRevealPositionSyncCommand,
  resolveInboundInstructorGrant,
  resolveInboundInstructorIndices,
  resolveQueuedHostLocalBoundary,
  resolveReplayBoundaryRestore,
  reduceDeckExplicitBoundary,
  resolveStudentEffectiveMaxPosition,
  type StudentBoundaryState,
} from './SyncDeckStudent.js'
import { shouldPreferInstructorOverlaySelection } from './SyncDeckStudent.js'
import { buildStudentEmbeddedSyncContextMessage } from './SyncDeckStudent.js'
import { shouldShowInstructorPendingActivityNotice } from './SyncDeckStudent.js'
import { buildSyncDeckSlideKey } from './SyncDeckStudent.js'
import { hasPendingSynchronizedActivityRequestForCurrentSlide } from './SyncDeckStudent.js'
import { resolveStudentSoloActivityRequestInputs } from './SyncDeckStudent.js'
import { resolveStudentSoloActivityRequest } from './SyncDeckStudent.js'
import { applyStudentSoloActivityRequest } from './SyncDeckStudent.js'
import { resolveGroupedActivityIds } from '../shared/groupedActivityRequests.js'
import { resolveGroupedPreloadRequestBatchInputs } from '../shared/groupedActivityRequests.js'
import { MIXED_CONTENT_PRESENTATION_ERROR } from '../shared/presentationUrlCompatibility.js'
import { deriveEmbeddedOverlayVerticalNavigationCapabilities } from '../shared/embeddedOverlayNavigation.js'

void test('SyncDeckStudent renders join guidance copy', () => {
  const html = renderToStaticMarkup(
    <MemoryRouter initialEntries={['/session-123']}>
      <Routes>
        <Route path="/:sessionId" element={<SyncDeckStudent />} />
      </Routes>
    </MemoryRouter>,
  )

  assert.match(html, /Loading SyncDeck session|Waiting for instructor to configure the presentation/i)
})

void test('buildStudentWebSocketUrl includes student identity query params', () => {
  const url = buildStudentWebSocketUrl({
    sessionId: 'session-123',
    presentationUrl: 'https://slides.example/deck',
    studentId: 'student-abc',
    protocol: 'https:',
    host: 'activebits.example',
  })

  assert.equal(
    url,
    'wss://activebits.example/ws/syncdeck?sessionId=session-123&studentId=student-abc',
  )
})

void test('buildStudentWebSocketUrl returns null when student id is missing', () => {
  const url = buildStudentWebSocketUrl({
    sessionId: 'session-123',
    presentationUrl: 'https://slides.example/deck',
    studentId: '',
    protocol: 'https:',
    host: 'activebits.example',
  })

  assert.equal(url, null)
})

void test('resolveGroupedPreloadRequestBatchInputs supports bundle-only preload grouping for student views', () => {
  const grouped = resolveGroupedPreloadRequestBatchInputs(
    {
      requests: [
        {
          activityId: 'video-sync',
          indices: { h: 4, v: 0, f: -1 },
          stackRequests: [
            { activityId: 'raffle', indices: { h: 4, v: 1, f: -1 } },
          ],
        },
      ],
    },
    { h: 0, v: 0, f: 0 },
  )

  assert.deepEqual(grouped, [
    { activityId: 'video-sync', instanceKey: 'video-sync:4:0', location: { h: 4, v: 0 } },
    { activityId: 'raffle', instanceKey: 'raffle:4:1', location: { h: 4, v: 1 } },
  ])
  assert.deepEqual(resolveGroupedActivityIds(grouped), ['video-sync', 'raffle'])
})

void test('resolveIframePostMessageTargetOrigin prefers iframe runtime origin and falls back to configured origin', () => {
  assert.equal(
    resolveIframePostMessageTargetOrigin({
      observedOrigin: 'https://iframe-observed.example',
      configuredOrigin: 'https://perryhighcs.github.io',
      iframeRuntimeOrigin: 'https://stunning-cod-77vqjr9x64q2wq5r-3000.app.github.dev',
    }),
    'https://iframe-observed.example',
  )

  assert.equal(
    resolveIframePostMessageTargetOrigin({
      configuredOrigin: 'https://perryhighcs.github.io',
      iframeRuntimeOrigin: 'https://stunning-cod-77vqjr9x64q2wq5r-3000.app.github.dev',
    }),
    'https://stunning-cod-77vqjr9x64q2wq5r-3000.app.github.dev',
  )

  assert.equal(
    resolveIframePostMessageTargetOrigin({
      configuredOrigin: 'https://perryhighcs.github.io',
      iframeRuntimeOrigin: 'null',
    }),
    'https://perryhighcs.github.io',
  )

  assert.equal(
    resolveIframePostMessageTargetOrigin({
      configuredOrigin: '',
      iframeRuntimeOrigin: null,
    }),
    null,
  )
})

void test('resolveConfiguredPresentationOrigin returns null when compatibility validation already failed', () => {
  assert.equal(
    resolveConfiguredPresentationOrigin({
      presentationUrl: 'http://slides.example/deck',
      presentationUrlError: MIXED_CONTENT_PRESENTATION_ERROR,
    }),
    null,
  )

  assert.equal(
    resolveConfiguredPresentationOrigin({
      presentationUrl: 'https://slides.example/deck',
      presentationUrlError: null,
    }),
    'https://slides.example',
  )
})

void test('mixed-content presentation warning explains blocked http student iframe on https hosts', () => {
  assert.match(MIXED_CONTENT_PRESENTATION_ERROR, /https/i)
  assert.match(MIXED_CONTENT_PRESENTATION_ERROR, /http:\/\//i)
  assert.match(MIXED_CONTENT_PRESENTATION_ERROR, /SyncDeck presentation iframes/i)
})

void test('toRevealCommandMessage ignores studentBoundaryChanged messages', () => {
  const result = toRevealCommandMessage({
    type: 'reveal-sync',
    version: '1.0.0',
    action: 'studentBoundaryChanged',
    payload: {
      reason: 'instructorSet',
      studentBoundary: { h: 3, v: 1, f: 0 },
    },
  })

  assert.equal(result, null)
})

void test('toRevealCommandMessage ignores invalid studentBoundaryChanged payload', () => {
  const result = toRevealCommandMessage({
    type: 'reveal-sync',
    action: 'studentBoundaryChanged',
    payload: {
      reason: 'instructorSet',
      studentBoundary: { h: '3', v: 1 },
    },
  })

  assert.equal(result, null)
})

void test('toRevealCommandMessage merges indices into revealState to preserve fragment index', () => {
  const result = toRevealCommandMessage({
    type: 'reveal-sync',
    version: '1.0.0',
    action: 'state',
    payload: {
      revealState: { indexh: 1, indexv: 0 },
      indices: { h: 1, v: 0, f: 2 },
    },
  })

  assert.equal((result?.payload as { name?: string })?.name, 'setState')
  assert.deepEqual((result?.payload as { payload?: { state?: unknown } })?.payload?.state, {
    indexh: 1,
    indexv: 0,
    indexf: 2,
  })
})

void test('toRevealCommandMessage preserves paused state from payload', () => {
  const result = toRevealCommandMessage({
    type: 'reveal-sync',
    version: '1.0.0',
    action: 'state',
    payload: {
      paused: true,
      revealState: { indexh: 1, indexv: 0 },
      indices: { h: 1, v: 0, f: 2 },
    },
  })

  assert.equal((result?.payload as { name?: string })?.name, 'setState')
  assert.deepEqual((result?.payload as { payload?: { state?: unknown } })?.payload?.state, {
    indexh: 1,
    indexv: 0,
    indexf: 2,
    paused: true,
  })
})

void test('toRevealCommandMessage accepts revealState indexh/indexv/indexf without payload.indices', () => {
  const result = toRevealCommandMessage({
    type: 'reveal-sync',
    version: '1.0.0',
    action: 'state',
    payload: {
      revealState: { indexh: 6, indexv: 2, indexf: 1 },
    },
  })

  assert.equal((result?.payload as { name?: string })?.name, 'setState')
  assert.deepEqual((result?.payload as { payload?: { state?: unknown } })?.payload?.state, {
    indexh: 6,
    indexv: 2,
    indexf: 1,
  })
})

void test('extractIndicesFromRevealStateMessage reads revealState when state omits payload indices', () => {
  const result = extractIndicesFromRevealStateMessage({
    type: 'reveal-sync',
    version: '1.0.0',
    action: 'state',
    payload: {
      revealState: { indexh: 2, indexv: 1, indexf: 0 },
    },
  })

  assert.deepEqual(result, { h: 2, v: 1, f: 0 })
})

void test('shouldSuppressInstructorRevealCommandForwarding suppresses revealState-only vertical setState', () => {
  const incomingInstructorIndices = extractIndicesFromRevealStateMessage({
    type: 'reveal-sync',
    version: '1.0.0',
    action: 'state',
    payload: {
      revealState: { indexh: 2, indexv: 1, indexf: 0 },
    },
  })
  const result = shouldSuppressInstructorRevealCommandForwarding({
    semanticInstructorCommandName: 'setState',
    studentHasBacktrackOptOut: false,
    localStudentPosition: { h: 2, v: 0, f: 0 },
    incomingInstructorIndices,
  })

  assert.equal(result.suppressForwardSync, true)
  assert.equal(result.suppressForwardSyncByVerticalIndependence, true)
})

void test('toRevealCommandMessage accepts top-level indexh/indexv/indexf without payload.indices', () => {
  const result = toRevealCommandMessage({
    type: 'reveal-sync',
    version: '1.0.0',
    action: 'state',
    payload: {
      indexh: 5,
      indexv: 1,
      indexf: 3,
    },
  })

  assert.equal((result?.payload as { name?: string })?.name, 'setState')
  assert.deepEqual((result?.payload as { payload?: { state?: unknown } })?.payload?.state, {
    indexh: 5,
    indexv: 1,
    indexf: 3,
  })
})

void test('toRevealCommandMessage accepts navigation.current indices without payload.indices', () => {
  const result = toRevealCommandMessage({
    type: 'reveal-sync',
    version: '1.0.0',
    action: 'state',
    payload: {
      navigation: {
        current: { h: 8, v: 2, f: 1 },
      },
    },
  })

  assert.equal((result?.payload as { name?: string })?.name, 'setState')
  assert.deepEqual((result?.payload as { payload?: { state?: unknown } })?.payload?.state, {
    indexh: 8,
    indexv: 2,
    indexf: 1,
  })
})

void test('toRevealCommandMessage converts legacy slidechanged snapshots into setState commands', () => {
  const result = toRevealCommandMessage({
    type: 'slidechanged',
    payload: { h: 6, v: 0, f: 0 },
  })

  assert.equal((result as { role?: string } | null)?.role, 'instructor')
  assert.equal((result as { source?: string } | null)?.source, 'activebits-syncdeck-host')
  assert.equal((result?.payload as { name?: string })?.name, 'setState')
  assert.deepEqual((result?.payload as { payload?: { state?: unknown } })?.payload?.state, {
    indexh: 6,
    indexv: 0,
    indexf: 0,
  })
})

void test('toRevealCommandMessage maps paused action to setState paused command', () => {
  const result = toRevealCommandMessage({
    type: 'reveal-sync',
    version: '1.0.0',
    action: 'paused',
    deckId: 'deck-123',
    role: 'instructor',
    source: 'reveal-iframe-sync',
    payload: {},
  })

  assert.deepEqual(result, {
    type: 'reveal-sync',
    version: '1.0.0',
    action: 'command',
    deckId: 'deck-123',
    role: 'instructor',
    source: 'reveal-iframe-sync',
    ts: (result as { ts?: unknown })?.ts,
    payload: {
      name: 'setState',
      payload: {
        state: {
          paused: true,
        },
      },
    },
  })
  assert.equal(typeof (result as { ts?: unknown })?.ts, 'number')
})

void test('toRevealCommandMessage maps resumed action to setState unpaused command', () => {
  const result = toRevealCommandMessage({
    type: 'reveal-sync',
    version: '1.0.0',
    action: 'resumed',
    deckId: 'deck-123',
    role: 'instructor',
    source: 'reveal-iframe-sync',
    payload: {},
  })

  assert.deepEqual(result, {
    type: 'reveal-sync',
    version: '1.0.0',
    action: 'command',
    deckId: 'deck-123',
    role: 'instructor',
    source: 'reveal-iframe-sync',
    ts: (result as { ts?: unknown })?.ts,
    payload: {
      name: 'setState',
      payload: {
        state: {
          paused: false,
        },
      },
    },
  })
  assert.equal(typeof (result as { ts?: unknown })?.ts, 'number')
})

void test('resolveInboundPayloadType combines payload type and action when both exist', () => {
  assert.equal(
    resolveInboundPayloadType({
      type: 'reveal-sync',
      action: 'state',
      payload: {},
    }),
    'reveal-sync:state',
  )
})

void test('resolveInboundPayloadType falls back to action/type or runtime shape', () => {
  assert.equal(resolveInboundPayloadType({ action: 'state' }), 'state')
  assert.equal(resolveInboundPayloadType({ type: 'custom' }), 'custom')
  assert.equal(resolveInboundPayloadType({ payload: {} }), 'object')
  assert.equal(resolveInboundPayloadType(['state']), 'array')
  assert.equal(resolveInboundPayloadType(null), 'null')
  assert.equal(resolveInboundPayloadType('state'), 'string')
})

void test('toRevealCommandMessage maps chalkboardStroke action to command envelope', () => {
  const result = toRevealCommandMessage({
    type: 'reveal-sync',
    version: '1.1.0',
    action: 'chalkboardStroke',
    payload: {
      mode: 1,
      event: { type: 'draw', x1: 10, y1: 11, x2: 12, y2: 13, board: 0 },
    },
  }) as { action?: unknown; payload?: { name?: unknown; payload?: unknown }; ts?: unknown }

  assert.equal(result.action, 'command')
  assert.equal(result.payload?.name, 'chalkboardStroke')
  assert.deepEqual(result.payload?.payload, {
    mode: 1,
    event: { type: 'draw', x1: 10, y1: 11, x2: 12, y2: 13, board: 0 },
  })
  assert.equal(typeof result.ts, 'number')
})

void test('toRevealCommandMessage maps chalkboardState action to command envelope', () => {
  const result = toRevealCommandMessage({
    type: 'reveal-sync',
    version: '1.1.0',
    action: 'chalkboardState',
    payload: {
      storage: '[{"width":960,"height":700,"data":[]}]',
    },
  }) as { action?: unknown; payload?: { name?: unknown; payload?: unknown }; ts?: unknown }

  assert.equal(result.action, 'command')
  assert.equal(result.payload?.name, 'chalkboardState')
  assert.deepEqual(result.payload?.payload, {
    storage: '[{"width":960,"height":700,"data":[]}]',
  })
  assert.equal(typeof result.ts, 'number')
})

void test('toRevealCommandMessage maps top-level chalkboard action without reveal-sync type', () => {
  const result = toRevealCommandMessage({
    action: 'chalkboardStroke',
    payload: {
      mode: 1,
      event: { type: 'draw', x1: 1, y1: 2, x2: 3, y2: 4, board: 0 },
    },
  }) as { type?: unknown; action?: unknown; payload?: { name?: unknown; payload?: unknown } }

  assert.equal(result.type, 'reveal-sync')
  assert.equal(result.action, 'command')
  assert.equal(result.payload?.name, 'chalkboardStroke')
  assert.deepEqual(result.payload?.payload, {
    mode: 1,
    event: { type: 'draw', x1: 1, y1: 2, x2: 3, y2: 4, board: 0 },
  })
})

void test('toRevealBoundaryCommandMessage maps studentBoundaryChanged to setStudentBoundary command', () => {
  const result = toRevealBoundaryCommandMessage({
    type: 'reveal-sync',
    version: '1.0.0',
    action: 'studentBoundaryChanged',
    payload: {
      reason: 'instructorSet',
      studentBoundary: { h: 3, v: 1, f: 0 },
    },
  })

  assert.deepEqual(result, {
    type: 'reveal-sync',
    version: '1.0.0',
    action: 'command',
    deckId: null,
    role: 'instructor',
    source: 'reveal-iframe-sync',
    ts: result?.ts,
    payload: {
      name: 'setStudentBoundary',
      payload: {
        indices: { h: 3, v: 1, f: -1 },
      },
    },
  })
  assert.equal(typeof result?.ts, 'number')
})

void test('toRevealBoundaryCommandMessage maps state payload studentBoundary to setStudentBoundary command', () => {
  const result = toRevealBoundaryCommandMessage({
    type: 'reveal-sync',
    version: '1.0.0',
    action: 'state',
    role: 'instructor',
    payload: {
      studentBoundary: { h: 7, v: 0, f: 0 },
      indices: { h: 2, v: 0, f: 0 },
    },
  })

  assert.equal((result?.payload as { name?: string })?.name, 'setStudentBoundary')
  assert.deepEqual((result?.payload as { payload?: { indices?: unknown } })?.payload?.indices, {
    h: 7,
    v: 0,
    f: -1,
  })
})

void test('toRevealBoundaryCommandMessage keeps released stack boundary canonical during same-h vertical movement', () => {
  const result = toRevealBoundaryCommandMessage({
    type: 'reveal-sync',
    version: '1.0.0',
    action: 'state',
    role: 'instructor',
    payload: {
      studentBoundary: { h: 7, v: 0, f: 0 },
      indices: { h: 7, v: 1, f: 0 },
    },
  })

  assert.deepEqual((result?.payload as { payload?: { indices?: unknown } })?.payload?.indices, {
    h: 7,
    v: 0,
    f: -1,
  })
})

void test('toRevealBoundaryCommandMessage uses instructor indices when set boundary is behind', () => {
  const result = toRevealBoundaryCommandMessage({
    type: 'reveal-sync',
    version: '1.0.0',
    action: 'state',
    role: 'instructor',
    payload: {
      studentBoundary: { h: 2, v: 0, f: 0 },
      indices: { h: 3, v: 1, f: 2 },
    },
  })

  assert.deepEqual((result?.payload as { payload?: { indices?: unknown } })?.payload?.indices, {
    h: 3,
    v: 1,
    f: 2,
  })
})

void test('toRevealBoundaryCommandMessage ignores state payload with cleared boundary so setState can preserve same-stack student position', () => {
  const result = toRevealBoundaryCommandMessage(
    {
      type: 'reveal-sync',
      version: '1.0.0',
      action: 'state',
      role: 'instructor',
      payload: {
        studentBoundary: null,
        indices: { h: 2, v: 0, f: 0 },
      },
    },
  )

  assert.equal(result, null)
})

void test('toRevealBoundaryCommandMessage does not snap lower child slide back to top of released stack', () => {
  const result = toRevealBoundaryCommandMessage(
    {
      type: 'reveal-sync',
      version: '1.0.0',
      action: 'state',
      role: 'instructor',
      payload: {
        studentBoundary: { h: 4, v: 0, f: 0 },
        indices: { h: 4, v: 0, f: 0 },
      },
    },
    { h: 4, v: 1, f: 0 },
  )

  assert.deepEqual((result?.payload as { payload?: { indices?: unknown } })?.payload, {
    indices: { h: 4, v: 0, f: -1 },
  })
})

void test('toRevealBoundaryCommandMessage ignores non-instructor role payloads', () => {
  const result = toRevealBoundaryCommandMessage({
    type: 'reveal-sync',
    action: 'state',
    role: 'student',
    payload: {
      studentBoundary: { h: 2, v: 0, f: 0 },
    },
  })

  assert.equal(result, null)
})

void test('toRevealBoundaryCommandMessage ignores state payload with null boundary', () => {
  const result = toRevealBoundaryCommandMessage({
    type: 'reveal-sync',
    version: '1.0.0',
    action: 'state',
    role: 'instructor',
    payload: {
      studentBoundary: null,
      indices: { h: 2, v: 0, f: 0 },
    },
  })

  assert.equal(result, null)
})

void test('toRevealBoundaryCommandMessage maps studentBoundaryChanged null payload to clearBoundary', () => {
  const result = toRevealBoundaryCommandMessage(
    {
      type: 'reveal-sync',
      version: '1.0.0',
      action: 'studentBoundaryChanged',
      role: 'instructor',
      payload: {
        reason: 'instructorSet',
        studentBoundary: null,
      },
    },
    { h: 2, v: 0, f: 0 },
  )

  assert.equal((result?.payload as { name?: string })?.name, 'clearBoundary')
  assert.equal((result?.payload as { payload?: unknown })?.payload, undefined)
})

void test('toRevealBoundaryCommandMessage clears boundary without instructor indices when studentBoundaryChanged payload is null', () => {
  const result = toRevealBoundaryCommandMessage({
    type: 'reveal-sync',
    version: '1.0.0',
    action: 'studentBoundaryChanged',
    role: 'instructor',
    payload: {
      reason: 'instructorSet',
      studentBoundary: null,
    },
  })

  assert.equal((result?.payload as { name?: string })?.name, 'clearBoundary')
  assert.equal((result?.payload as { payload?: unknown })?.payload, undefined)
})

void test('extractIndicesFromRevealStateMessage reads indices from ready payload', () => {
  const indices = extractIndicesFromRevealStateMessage({
    type: 'reveal-sync',
    action: 'ready',
    payload: {
      indices: { h: 4, v: 2, f: 1 },
    },
  })

  assert.deepEqual(indices, { h: 4, v: 2, f: 1 })
})

void test('extractIndicesFromRevealStateMessage reads indices from ready navigation.current payload', () => {
  const indices = extractIndicesFromRevealStateMessage({
    type: 'reveal-sync',
    action: 'ready',
    payload: {
      navigation: {
        current: { h: 5, v: 3, f: 0 },
      },
    },
  })

  assert.deepEqual(indices, { h: 5, v: 3, f: 0 })
})

void test('resolveSemanticInstructorCommandName treats legacy slidechanged snapshots as authoritative setState', () => {
  assert.equal(
    resolveSemanticInstructorCommandName({
      type: 'slidechanged',
      payload: { h: 4, v: 0, f: 0 },
    }),
    'setState',
  )
})

void test('shouldQueuePayloadUntilIframeReady queues reveal commands but not the bootstrap role command', () => {
  assert.equal(
    shouldQueuePayloadUntilIframeReady(buildStudentRoleCommandMessage()),
    false,
  )

  assert.equal(
    shouldQueuePayloadUntilIframeReady(toRevealCommandMessage({
      type: 'slidechanged',
      payload: { h: 4, v: 0, f: 0 },
    })),
    true,
  )
})

void test('enqueuePendingIframePayload coalesces repeated setState updates and caps queue length', () => {
  const firstSetState = toRevealCommandMessage({
    type: 'slidechanged',
    payload: { h: 1, v: 0, f: 0 },
  })
  const secondSetState = toRevealCommandMessage({
    type: 'slidechanged',
    payload: { h: 2, v: 0, f: 0 },
  })
  const boundaryPayload = toRevealBoundaryCommandMessage({
    type: 'reveal-sync',
    action: 'studentBoundaryChanged',
    payload: {
      studentBoundary: { h: 2, v: 0, f: 0 },
      indices: { h: 2, v: 0, f: 0 },
    },
  })

  const afterFirst = enqueuePendingIframePayload([], firstSetState, 2)
  assert.equal(afterFirst.coalesced, false)
  assert.equal(afterFirst.droppedCount, 0)
  assert.equal(afterFirst.queue.length, 1)

  const afterSecond = enqueuePendingIframePayload(afterFirst.queue, secondSetState, 2)
  assert.equal(afterSecond.coalesced, true)
  assert.equal(afterSecond.droppedCount, 0)
  assert.equal(afterSecond.queue.length, 1)
  assert.deepEqual(
    (afterSecond.queue[0] as { payload?: { payload?: { state?: unknown } } }).payload?.payload?.state,
    { indexh: 2, indexv: 0, indexf: 0 },
  )

  const afterBoundary = enqueuePendingIframePayload(afterSecond.queue, boundaryPayload, 2)
  assert.equal(afterBoundary.queue.length, 2)

  const capped = enqueuePendingIframePayload(afterBoundary.queue, { type: 'custom-non-coalesced' }, 2)
  assert.equal(capped.coalesced, false)
  assert.equal(capped.droppedCount, 1)
  assert.equal(capped.queue.length, 2)
})

void test('enqueuePendingIframePayload keeps a queued boundary when many instructor positions arrive', () => {
  const release = toRevealBoundaryCommandMessage({
    type: 'reveal-sync',
    action: 'studentBoundaryChanged',
    payload: {
      studentBoundary: { h: 14, v: 0, f: -1 },
      indices: { h: 12, v: 0, f: 0 },
    },
  })
  let queue: unknown[] = enqueuePendingIframePayload([], release).queue
  for (let index = 0; index < 30; index += 1) {
    const position = resolveSuppressedInstructorPositionSync({ suppressForwardSync: true, instructorIndices: { h: 12, v: 0, f: index } })
    queue = enqueuePendingIframePayload(queue, position).queue
  }
  assert.equal(queue.length, 2, 'one boundary and the latest instructor position')
  assert.equal(queue[0], release)
  assert.deepEqual(
    (queue[1] as { payload?: { payload?: { state?: unknown } } }).payload?.payload?.state,
    { indexh: 12, indexv: 0, indexf: 29 },
  )
})

void test('buildStudentRoleCommandMessage emits setRole student command by default', () => {
  const message = buildStudentRoleCommandMessage()

  assert.equal(message.type, 'reveal-sync')
  assert.equal(message.action, 'command')
  assert.equal(message.role, 'student')
  assert.equal(message.source, 'activebits-syncdeck-host')
  assert.deepEqual(message.payload, {
    name: 'setRole',
    payload: {
      role: 'student',
    },
  })
})

void test('buildStudentRoleCommandMessage can emit standalone role command', () => {
  const message = buildStudentRoleCommandMessage('standalone')

  assert.deepEqual(message.payload, {
    name: 'setRole',
    payload: {
      role: 'standalone',
    },
  })
})

void test('buildStandaloneBootstrapCommandMessages sets standalone role and clears boundary', () => {
  const messages = buildStandaloneBootstrapCommandMessages() as Array<{
    payload?: {
      name?: unknown
      payload?: {
        role?: unknown
      }
    }
  }>

  assert.equal(messages.length, 2)
  assert.deepEqual(messages[0]?.payload, {
    name: 'setRole',
    payload: {
      role: 'standalone',
    },
  })
  assert.deepEqual(messages[1]?.payload, {
    name: 'clearBoundary',
    payload: {},
  })
})

void test('shouldSuppressForwardInstructorSync suppresses when opted-out student is behind instructor', () => {
  const result = shouldSuppressForwardInstructorSync(
    true,
    { h: 2, v: 0, f: 0 },
    { h: 3, v: 0, f: 0 },
  )

  assert.equal(result, true)
})

void test('shouldSuppressForwardInstructorSync allows sync when student has caught up', () => {
  const result = shouldSuppressForwardInstructorSync(
    true,
    { h: 3, v: 0, f: 0 },
    { h: 3, v: 0, f: 0 },
  )

  assert.equal(result, false)
})

void test('shouldResetBacktrackOptOutByMaxPosition resets when student reaches max position', () => {
  const result = shouldResetBacktrackOptOutByMaxPosition(
    true,
    { h: 3, v: 0, f: 0 },
    { h: 3, v: 0, f: 0 },
  )

  assert.equal(result, true)
})

void test('shouldResetBacktrackOptOutByMaxPosition does not reset when student remains behind max position', () => {
  const result = shouldResetBacktrackOptOutByMaxPosition(
    true,
    { h: 2, v: 0, f: 0 },
    { h: 3, v: 0, f: 0 },
  )

  assert.equal(result, false)
})

void test('shouldEnableBacktrackOptOutOnLocalMove enables opt-out for local backtrack behind instructor max position', () => {
  const result = shouldEnableBacktrackOptOutOnLocalMove({
    studentHasBacktrackOptOut: false,
    previousLocalPosition: { h: 2, v: 0, f: 0 },
    nextLocalPosition: { h: 1, v: 0, f: 0 },
    maxPosition: { h: 2, v: 0, f: 0 },
    instructorPosition: { h: 2, v: 0, f: 0 },
  })

  assert.equal(result, true)
})

void test('shouldEnableBacktrackOptOutOnLocalMove does not enable opt-out when backward movement matches instructor-driven sync', () => {
  const result = shouldEnableBacktrackOptOutOnLocalMove({
    studentHasBacktrackOptOut: false,
    previousLocalPosition: { h: 2, v: 0, f: 0 },
    nextLocalPosition: { h: 1, v: 0, f: 0 },
    maxPosition: { h: 2, v: 0, f: 0 },
    instructorPosition: { h: 1, v: 0, f: 0 },
  })

  assert.equal(result, false)
})

void test('isExpectedInstructorDrivenLocalMove matches exact instructor-targeted iframe echoes only', () => {
  assert.equal(
    isExpectedInstructorDrivenLocalMove(
      { h: 1, v: 0, f: 0 },
      { h: 1, v: 0, f: 0 },
    ),
    true,
  )

  assert.equal(
    isExpectedInstructorDrivenLocalMove(
      { h: 1, v: 0, f: 0 },
      { h: 2, v: 0, f: 0 },
    ),
    false,
  )
})

void test('shouldSuppressInstructorVerticalSetStateSync suppresses setState vertical movement in same horizontal stack', () => {
  const result = shouldSuppressInstructorVerticalSetStateSync(
    'setState',
    { h: 2, v: 0, f: 0 },
    { h: 2, v: 1, f: 0 },
  )

  assert.equal(result, true)
})

void test('shouldSuppressInstructorVerticalSetStateSync suppresses semantic setState from state envelopes in same stack', () => {
  const result = shouldSuppressInstructorVerticalSetStateSync(
    'setState',
    { h: 2, v: 1, f: 0 },
    { h: 2, v: 2, f: 0 },
  )

  assert.equal(result, true)
})

void test('shouldSuppressInstructorVerticalSetStateSync does not suppress horizontal or explicit sync commands', () => {
  assert.equal(
    shouldSuppressInstructorVerticalSetStateSync(
      'setState',
      { h: 2, v: 0, f: 0 },
      { h: 3, v: 0, f: 0 },
    ),
    false,
  )

  assert.equal(
    shouldSuppressInstructorVerticalSetStateSync(
      'syncToInstructor',
      { h: 2, v: 0, f: 0 },
      { h: 2, v: 1, f: 0 },
    ),
    false,
  )

  assert.equal(
    shouldSuppressInstructorVerticalSetStateSync(
      'left',
      { h: 2, v: 0, f: 0 },
      { h: 2, v: 1, f: 0 },
    ),
    false,
  )
})

void test('shouldSuppressInstructorVerticalSetStateSync suppresses raw up/down instructor commands', () => {
  assert.equal(
    shouldSuppressInstructorVerticalSetStateSync(
      'up',
      null,
      null,
    ),
    true,
  )

  assert.equal(
    shouldSuppressInstructorVerticalSetStateSync(
      'down',
      null,
      null,
    ),
    true,
  )
})

void test('shouldSuppressInstructorRevealCommandForwarding suppresses vertical down command forwarding', () => {
  const result = shouldSuppressInstructorRevealCommandForwarding({
    semanticInstructorCommandName: 'down',
    studentHasBacktrackOptOut: false,
    localStudentPosition: { h: 2, v: 0, f: 0 },
    incomingInstructorIndices: { h: 2, v: 1, f: 0 },
  })

  assert.equal(result.suppressForwardSync, true)
  assert.equal(result.suppressForwardSyncByBacktrack, false)
  assert.equal(result.suppressForwardSyncByVerticalIndependence, true)
})

void test('shouldSuppressInstructorRevealCommandForwarding suppresses forward setState while opted-out', () => {
  const result = shouldSuppressInstructorRevealCommandForwarding({
    semanticInstructorCommandName: 'setState',
    studentHasBacktrackOptOut: true,
    localStudentPosition: { h: 2, v: 0, f: 0 },
    incomingInstructorIndices: { h: 3, v: 0, f: 0 },
  })

  assert.equal(result.suppressForwardSync, true)
  assert.equal(result.suppressForwardSyncByBacktrack, true)
  assert.equal(result.suppressForwardSyncByVerticalIndependence, false)
})

void test('shouldForceFollowInstructorSetState follows setState to anchored embedded slide even when opted out', () => {
  const result = shouldForceFollowInstructorSetState({
    semanticInstructorCommandName: 'setState',
    studentHasBacktrackOptOut: true,
    localStudentPosition: { h: 3, v: 0, f: 0 },
    previousInstructorPosition: { h: 1, v: 0, f: 0 },
    instructorPosition: { h: 2, v: 1, f: 0 },
    embeddedActivities: {
      'raffle:2:1': {
        childSessionId: 'CHILD:parent:c:raffle',
        activityId: 'raffle',
        startedAt: 10,
        owner: 'syncdeck-instructor',
      },
    },
  })

  assert.equal(result, true)
})

void test('shouldForceFollowInstructorSetState keeps opt-out for forward non-anchored setState', () => {
  const result = shouldForceFollowInstructorSetState({
    semanticInstructorCommandName: 'setState',
    studentHasBacktrackOptOut: true,
    localStudentPosition: { h: 2, v: 0, f: 0 },
    previousInstructorPosition: { h: 2, v: 0, f: 0 },
    instructorPosition: { h: 3, v: 0, f: 0 },
    embeddedActivities: {},
  })

  assert.equal(result, false)
})

void test('shouldForceFollowInstructorSetState does not force-follow vertical setState in same stack', () => {
  const result = shouldForceFollowInstructorSetState({
    semanticInstructorCommandName: 'setState',
    studentHasBacktrackOptOut: false,
    localStudentPosition: { h: 2, v: 0, f: 0 },
    previousInstructorPosition: { h: 2, v: 0, f: 0 },
    instructorPosition: { h: 2, v: 1, f: 0 },
    embeddedActivities: {
      'embedded-test:2:0': {
        childSessionId: 'CHILD:parent:c:embedded-test',
        activityId: 'embedded-test',
        startedAt: 10,
        owner: 'syncdeck-instructor',
      },
      'raffle:2:1': {
        childSessionId: 'CHILD:parent:c:raffle',
        activityId: 'raffle',
        startedAt: 20,
        owner: 'syncdeck-instructor',
      },
    },
  })

  assert.equal(result, false)
})

void test('shouldForceFollowInstructorSetState does not force-follow same-stack vertical move after rejoining anchor', () => {
  const result = shouldForceFollowInstructorSetState({
    semanticInstructorCommandName: 'setState',
    studentHasBacktrackOptOut: false,
    localStudentPosition: null,
    previousInstructorPosition: { h: 2, v: 0, f: 0 },
    instructorPosition: { h: 2, v: 1, f: 0 },
    embeddedActivities: {
      'embedded-test:2:0': {
        childSessionId: 'CHILD:parent:c:embedded-test',
        activityId: 'embedded-test',
        startedAt: 10,
        owner: 'syncdeck-instructor',
      },
      'raffle:2:1': {
        childSessionId: 'CHILD:parent:c:raffle',
        activityId: 'raffle',
        startedAt: 20,
        owner: 'syncdeck-instructor',
      },
    },
  })

  assert.equal(result, false)
})

void test('shouldForceFollowInstructorSetState treats authoritative state envelopes like setState for anchored rejoin', () => {
  const result = shouldForceFollowInstructorSetState({
    semanticInstructorCommandName: 'setState',
    studentHasBacktrackOptOut: true,
    localStudentPosition: { h: 1, v: 0, f: 0 },
    previousInstructorPosition: { h: 1, v: 0, f: 0 },
    instructorPosition: { h: 2, v: 0, f: 0 },
    embeddedActivities: {
      'embedded-test:2:0': {
        childSessionId: 'CHILD:parent:c:embedded-test',
        activityId: 'embedded-test',
        startedAt: 10,
        owner: 'syncdeck-instructor',
      },
    },
  })

  assert.equal(result, true)
})

void test('shouldForceFollowInstructorSetState treats late-join snapshots like setState when student has no local position yet', () => {
  const result = shouldForceFollowInstructorSetState({
    semanticInstructorCommandName: 'setState',
    studentHasBacktrackOptOut: false,
    localStudentPosition: null,
    previousInstructorPosition: null,
    instructorPosition: { h: 5, v: 0, f: 0 },
    embeddedActivities: {},
  })

  assert.equal(result, true)
})

void test('normalizeSyncDeckEmbeddedActivities filters invalid records', () => {
  const normalized = normalizeSyncDeckEmbeddedActivities({
    'video-sync:3:0': {
      childSessionId: 'CHILD:parent:child1:video-sync',
      activityId: 'video-sync',
      startedAt: 42,
      owner: 'inst-a',
    },
    'invalid:1:0': {
      childSessionId: '',
      activityId: 'video-sync',
    },
  })

  assert.deepEqual(Object.keys(normalized), ['video-sync:3:0'])
})

void test('normalizeSyncDeckEmbeddedActivities preserves multiple valid late-join snapshot records', () => {
  const normalized = normalizeSyncDeckEmbeddedActivities({
    'raffle:2:0': {
      childSessionId: 'CHILD:parent:r1:raffle',
      activityId: 'raffle',
      startedAt: 10,
      owner: 'inst-a',
    },
    'video-sync:2:1': {
      childSessionId: 'CHILD:parent:v1:video-sync',
      activityId: 'video-sync',
      startedAt: 20,
      owner: 'inst-a',
    },
  })

  assert.deepEqual(Object.keys(normalized).sort(), ['raffle:2:0', 'video-sync:2:1'])
  assert.equal(normalized['raffle:2:0']?.activityId, 'raffle')
  assert.equal(normalized['video-sync:2:1']?.activityId, 'video-sync')
})

void test('resolveEmbeddedChildEntryState mounts a child only after this activation stored its entry handoff', () => {
  const child = 'CHILD:syncdeck-parent:abcde:resonance'
  const otherChild = 'CHILD:syncdeck-parent:fghij:resonance'
  const key = buildEmbeddedChildEntryReadyKey('student-1', child)
  const ready: EmbeddedChildEntryRecord = { key, status: 'ready' }
  const failed: EmbeddedChildEntryRecord = { key, status: 'failed' }
  const cases: Array<{
    name: string
    childSessionId: string | null | undefined
    studentId: string | null | undefined
    entryRecord: EmbeddedChildEntryRecord | null
    expected: ReturnType<typeof resolveEmbeddedChildEntryState>
  }> = [
    { name: 'handoff stored for this student and child', childSessionId: child, studentId: 'student-1', entryRecord: ready, expected: 'ready' },
    { name: 'surrounding whitespace is ignored', childSessionId: ` ${child} `, studentId: ' student-1 ', entryRecord: ready, expected: 'ready' },
    { name: 'recovery failed for this activation', childSessionId: child, studentId: 'student-1', entryRecord: failed, expected: 'failed' },
    // A session snapshot can name the child before the socket delivers its token.
    { name: 'child known from a snapshot, no handoff yet', childSessionId: child, studentId: 'student-1', entryRecord: null, expected: 'awaiting-handoff' },
    { name: 'record belongs to a different child', childSessionId: otherChild, studentId: 'student-1', entryRecord: ready, expected: 'awaiting-handoff' },
    { name: 'failure of a different child does not carry over', childSessionId: otherChild, studentId: 'student-1', entryRecord: failed, expected: 'awaiting-handoff' },
    { name: 'record belongs to a different student', childSessionId: child, studentId: 'student-2', entryRecord: ready, expected: 'awaiting-handoff' },
    { name: 'no registered student', childSessionId: child, studentId: '', entryRecord: ready, expected: 'unavailable' },
    { name: 'missing student id', childSessionId: child, studentId: undefined, entryRecord: ready, expected: 'unavailable' },
    { name: 'no active child', childSessionId: null, studentId: 'student-1', entryRecord: ready, expected: 'unavailable' },
    { name: 'blank child id', childSessionId: '   ', studentId: 'student-1', entryRecord: ready, expected: 'unavailable' },
  ]

  for (const entry of cases) {
    assert.equal(
      resolveEmbeddedChildEntryState({
        childSessionId: entry.childSessionId,
        studentId: entry.studentId,
        entryRecord: entry.entryRecord,
      }),
      entry.expected,
      entry.name,
    )
  }
})

void test('buildEmbeddedChildEntryReadyKey keeps student and child ids distinct', () => {
  assert.notEqual(buildEmbeddedChildEntryReadyKey('a:b', 'c'), buildEmbeddedChildEntryReadyKey('a', 'b:c'))
})

void test('acceptEmbeddedChildEntryDelivery makes only the active child ready', () => {
  const active = buildEmbeddedChildEntryReadyKey('student-1', 'child-a')
  const other = buildEmbeddedChildEntryReadyKey('student-1', 'child-b')
  const ready: EmbeddedChildEntryRecord = { key: active, status: 'ready' }
  const failed: EmbeddedChildEntryRecord = { key: active, status: 'failed' }
  const otherReady: EmbeddedChildEntryRecord = { key: other, status: 'ready' }
  const cases: Array<{
    name: string
    current: EmbeddedChildEntryRecord | null
    deliveredKey: string
    activeKey: string | null
    expected: EmbeddedChildEntryRecord | null
  }> = [
    { name: 'delivery for the active child', current: null, deliveredKey: active, activeKey: active, expected: ready },
    { name: 'delivery replaces a failure of the active child', current: failed, deliveredKey: active, activeKey: active, expected: ready },
    { name: 'delivery replaces a record left by another child', current: otherReady, deliveredKey: active, activeKey: active, expected: ready },
    // Preloaded children, and a start that activates the child in the same update.
    { name: 'delivery for an inactive child is not trusted later', current: null, deliveredKey: other, activeKey: active, expected: null },
    { name: 'delivery with no active child', current: null, deliveredKey: active, activeKey: null, expected: null },
    { name: 'delivery for another child keeps the active failure', current: failed, deliveredKey: other, activeKey: active, expected: failed },
  ]

  for (const entry of cases) {
    assert.deepEqual(
      acceptEmbeddedChildEntryDelivery(entry.current, entry.deliveredKey, entry.activeKey),
      entry.expected,
      entry.name,
    )
  }
  assert.equal(acceptEmbeddedChildEntryDelivery(ready, active, active), ready, 'an already-ready record keeps its identity')
})

void test('endEmbeddedChildEntryActivation drops readiness or failure only for the ended child', () => {
  const ended = buildEmbeddedChildEntryReadyKey('student-1', 'child-a')
  const other = buildEmbeddedChildEntryReadyKey('student-1', 'child-b')
  const failed: EmbeddedChildEntryRecord = { key: ended, status: 'failed' }
  const ready: EmbeddedChildEntryRecord = { key: ended, status: 'ready' }
  const otherReady: EmbeddedChildEntryRecord = { key: other, status: 'ready' }

  assert.equal(endEmbeddedChildEntryActivation(failed, ended), null)
  assert.equal(endEmbeddedChildEntryActivation(ready, ended), null)
  assert.equal(endEmbeddedChildEntryActivation(otherReady, ended), otherReady)
  assert.equal(endEmbeddedChildEntryActivation(null, ended), null)
})

void test('failEmbeddedChildEntryRecovery records failure only while the child still waits', () => {
  const active = buildEmbeddedChildEntryReadyKey('student-1', 'child-a')
  const other = buildEmbeddedChildEntryReadyKey('student-1', 'child-b')
  const ready: EmbeddedChildEntryRecord = { key: active, status: 'ready' }
  const failed: EmbeddedChildEntryRecord = { key: active, status: 'failed' }
  const otherReady: EmbeddedChildEntryRecord = { key: other, status: 'ready' }
  const cases: Array<{ name: string; current: EmbeddedChildEntryRecord | null; expected: EmbeddedChildEntryRecord }> = [
    { name: 'no record: fails', current: null, expected: failed },
    { name: 'same child ready (late socket handoff): stays ready', current: ready, expected: ready },
    { name: 'same child already failed: unchanged', current: failed, expected: failed },
    { name: 'other child record: replaced by this failure', current: otherReady, expected: failed },
  ]
  for (const { name, current, expected } of cases) {
    assert.deepEqual(failEmbeddedChildEntryRecovery(current, active), expected, name)
  }
  assert.equal(failEmbeddedChildEntryRecovery(ready, active), ready, 'a ready record keeps its identity')
})

void test('entry record sequence: a socket handoff queued before a recovery failure keeps the child ready', () => {
  const active = buildEmbeddedChildEntryReadyKey('student-1', 'child-a')
  // React applies queued updaters in order: the socket delivery, then the
  // recovery series' failure, before the effect cleanup can abort the series.
  const afterSocket = acceptEmbeddedChildEntryDelivery(null, active, active)
  const afterFailure = failEmbeddedChildEntryRecovery(afterSocket, active)
  assert.deepEqual(afterFailure, { key: active, status: 'ready' })
  assert.equal(
    resolveEmbeddedChildEntryState({ childSessionId: 'child-a', studentId: 'student-1', entryRecord: afterFailure }),
    'ready',
  )
})

void test('applySyncDeckEmbeddedLifecyclePayload applies start and end updates', () => {
  const started = applySyncDeckEmbeddedLifecyclePayload({}, {
    type: 'embedded-activity-start',
    instanceKey: 'video-sync:3:0',
    childSessionId: 'CHILD:parent:child1:video-sync',
    activityId: 'video-sync',
  })
  assert.equal(started['video-sync:3:0']?.childSessionId, 'CHILD:parent:child1:video-sync')

  const ended = applySyncDeckEmbeddedLifecyclePayload(started, {
    type: 'embedded-activity-end',
    instanceKey: 'video-sync:3:0',
    childSessionId: 'CHILD:parent:child1:video-sync',
  })

  assert.equal(ended['video-sync:3:0'], undefined)
})

void test('applySyncDeckEmbeddedLifecyclePayload ignores start payload missing activityId', () => {
  const existing = {
    'raffle:2:0': {
      childSessionId: 'CHILD:parent:r1:raffle',
      activityId: 'raffle',
      startedAt: 10,
      owner: 'syncdeck-instructor',
    },
  }

  const next = applySyncDeckEmbeddedLifecyclePayload(existing, {
    type: 'embedded-activity-start',
    instanceKey: 'video-sync:3:0',
    childSessionId: 'CHILD:parent:v1:video-sync',
  })

  assert.deepEqual(next, existing)
})

void test('resolveStudentActiveEmbeddedInstanceKey selects activity for student h:v position', () => {
  const map = {
    'raffle:2:0': {
      childSessionId: 'CHILD:parent:a:raffle',
      activityId: 'raffle',
      startedAt: 10,
      owner: 'inst',
    },
    'video-sync:3:1': {
      childSessionId: 'CHILD:parent:b:video-sync',
      activityId: 'video-sync',
      startedAt: 20,
      owner: 'inst',
    },
  }

  assert.equal(
    resolveStudentActiveEmbeddedInstanceKey(map, { h: 3, v: 1, f: 0 }),
    'video-sync:3:1',
  )
  assert.equal(resolveStudentActiveEmbeddedInstanceKey(map, { h: 5, v: 0, f: 0 }), null)
})

void test('resolveStudentActiveEmbeddedInstanceKey prefers latest started overlay when multiple records share slide anchor', () => {
  const map = {
    'raffle:2:0': {
      childSessionId: 'CHILD:parent:r1:raffle',
      activityId: 'raffle',
      startedAt: 10,
      owner: 'inst',
    },
    'embedded-test:2:0': {
      childSessionId: 'CHILD:parent:e1:embedded-test',
      activityId: 'embedded-test',
      startedAt: 30,
      owner: 'inst',
    },
  }

  assert.equal(
    resolveStudentActiveEmbeddedInstanceKey(map, { h: 2, v: 0, f: 0 }),
    'embedded-test:2:0',
  )
})

void test('resolveStudentActiveEmbeddedInstanceKeyWithFallback uses fallback indices when local student indices are unavailable', () => {
  const map = {
    'embedded-test:2:0': {
      childSessionId: 'CHILD:parent:c:embedded-test',
      activityId: 'embedded-test',
      startedAt: 30,
      owner: 'inst',
    },
  }

  assert.equal(
    resolveStudentActiveEmbeddedInstanceKeyWithFallback(
      map,
      null,
      { h: 2, v: 0, f: 0 },
    ),
    'embedded-test:2:0',
  )
})

void test('resolveStudentActiveEmbeddedInstanceKeyWithFallback uses fallback indices when local student indices are stale and fallback is allowed', () => {
  const map = {
    'embedded-test:2:0': {
      childSessionId: 'CHILD:parent:c:embedded-test',
      activityId: 'embedded-test',
      startedAt: 30,
      owner: 'inst',
    },
  }

  assert.equal(
    resolveStudentActiveEmbeddedInstanceKeyWithFallback(
      map,
      { h: 1, v: 0, f: 0 },
      { h: 2, v: 0, f: 0 },
    ),
    'embedded-test:2:0',
  )
})

void test('resolveStudentActiveEmbeddedInstanceKeyWithFallback does not reuse instructor fallback after local student navigation leaves the embedded slide', () => {
  const map = {
    'embedded-test:2:0': {
      childSessionId: 'CHILD:parent:c:embedded-test',
      activityId: 'embedded-test',
      startedAt: 30,
      owner: 'inst',
    },
  }

  assert.equal(
    resolveStudentActiveEmbeddedInstanceKeyWithFallback(
      map,
      { h: 1, v: 0, f: 0 },
      { h: 2, v: 0, f: 0 },
      false,
    ),
    null,
  )
})

void test('resolveStudentOverlayEmbeddedInstanceKey prefers instructor indices while student is following sync', () => {
  const map = {
    'embedded-test:2:0': {
      childSessionId: 'CHILD:parent:c:embedded-test',
      activityId: 'embedded-test',
      startedAt: 30,
      owner: 'inst',
    },
  }

  assert.equal(
    resolveStudentOverlayEmbeddedInstanceKey(
      map,
      { h: 2, v: 0, f: 0 },
      { h: 1, v: 0, f: 0 },
      {
        preferInstructor: true,
        fallbackOnMismatch: false,
      },
    ),
    null,
  )
})

void test('resolveStudentOverlayEmbeddedInstanceKey prefers local indices after student intentionally diverges', () => {
  const map = {
    'embedded-test:2:0': {
      childSessionId: 'CHILD:parent:c:embedded-test',
      activityId: 'embedded-test',
      startedAt: 30,
      owner: 'inst',
    },
  }

  assert.equal(
    resolveStudentOverlayEmbeddedInstanceKey(
      map,
      { h: 2, v: 0, f: 0 },
      { h: 1, v: 0, f: 0 },
      {
        preferInstructor: false,
        fallbackOnMismatch: false,
      },
    ),
    'embedded-test:2:0',
  )
})

void test('resolveStudentOverlayEmbeddedInstanceKey reuses same-stack fallback overlay when local vertical sibling is not started yet', () => {
  const map = {
    'embedded-test:2:0': {
      childSessionId: 'CHILD:parent:c:embedded-test',
      activityId: 'embedded-test',
      startedAt: 30,
      owner: 'inst',
    },
  }

  assert.equal(
    resolveStudentOverlayEmbeddedInstanceKey(
      map,
      { h: 2, v: 1, f: 0 },
      { h: 2, v: 0, f: 0 },
      {
        preferInstructor: false,
        fallbackOnMismatch: false,
      },
    ),
    'embedded-test:2:0',
  )
})

void test('resolveStudentOverlayEmbeddedInstanceKey switches overlays as local navigation moves across anchored slides', () => {
  const map = {
    'raffle:2:0': {
      childSessionId: 'CHILD:parent:r1:raffle',
      activityId: 'raffle',
      startedAt: 10,
      owner: 'inst',
    },
    'video-sync:3:0': {
      childSessionId: 'CHILD:parent:v1:video-sync',
      activityId: 'video-sync',
      startedAt: 20,
      owner: 'inst',
    },
  }

  assert.equal(
    resolveStudentOverlayEmbeddedInstanceKey(
      map,
      { h: 2, v: 0, f: 0 },
      { h: 2, v: 0, f: 0 },
      {
        preferInstructor: false,
        fallbackOnMismatch: false,
      },
    ),
    'raffle:2:0',
  )

  assert.equal(
    resolveStudentOverlayEmbeddedInstanceKey(
      map,
      { h: 3, v: 0, f: 0 },
      { h: 2, v: 0, f: 0 },
      {
        preferInstructor: false,
        fallbackOnMismatch: false,
      },
    ),
    'video-sync:3:0',
  )
})

void test('resolveStudentOverlayEmbeddedInstanceKey falls back to instructor anchor on mismatch when fallback is enabled', () => {
  const map = {
    'embedded-test:4:0': {
      childSessionId: 'CHILD:parent:e1:embedded-test',
      activityId: 'embedded-test',
      startedAt: 30,
      owner: 'inst',
    },
  }

  assert.equal(
    resolveStudentOverlayEmbeddedInstanceKey(
      map,
      { h: 1, v: 0, f: 0 },
      { h: 4, v: 0, f: 0 },
      {
        preferInstructor: false,
        fallbackOnMismatch: true,
      },
    ),
    'embedded-test:4:0',
  )
})

void test('resolveStudentOverlayNavigationBaseIndices uses active embedded anchor when student is on fallback overlay', () => {
  const base = resolveStudentOverlayNavigationBaseIndices({
    studentIndices: { h: 0, v: 0, f: 0 },
    studentAnchoredInstanceKey: null,
    activeEmbeddedInstanceKey: 'embedded-test:2:0',
  })

  assert.deepEqual(base, { h: 2, v: 0, f: 0 })
})

void test('resolveStudentOverlayNavigationBaseIndices preserves local indices when student is anchored', () => {
  const base = resolveStudentOverlayNavigationBaseIndices({
    studentIndices: { h: 2, v: 1, f: 0 },
    studentAnchoredInstanceKey: 'raffle:2:1',
    activeEmbeddedInstanceKey: 'raffle:2:1',
  })

  assert.deepEqual(base, { h: 2, v: 1, f: 0 })
})

void test('fallback overlay navigation base preserves vertical capabilities on reload-driven instructor fallback', () => {
  const base = resolveStudentOverlayNavigationBaseIndices({
    studentIndices: null,
    studentAnchoredInstanceKey: null,
    activeEmbeddedInstanceKey: 'raffle:2:1',
  })

  assert.deepEqual(base, { h: 2, v: 1, f: 0 })
  assert.deepEqual(
    deriveEmbeddedOverlayVerticalNavigationCapabilities(
      ['embedded-test:2:0', 'raffle:2:1', 'algorithm-demo:2:2'],
      base,
    ),
    { canGoUp: true, canGoDown: true },
  )
})

void test('extractNavigationCapabilitiesFromStateMessage reads four-direction navigation capabilities from state payload', () => {
  const capabilities = extractNavigationCapabilitiesFromStateMessage({
    type: 'reveal-sync',
    action: 'state',
    payload: {
      navigation: {
        canGoBack: false,
        canGoForward: true,
        canGoUp: false,
        canGoDown: true,
      },
    },
  })

  assert.deepEqual(capabilities, {
    canGoBack: false,
    canGoForward: true,
    canGoUp: false,
    canGoDown: true,
  })
})

void test('persistEmbeddedEntryParticipantToken returns true when handoff is persisted', () => {
  const storage = new Map<string, string>()
  const sessionStorage = {
    getItem: (key: string) => storage.get(key) ?? null,
    setItem: (key: string, value: string) => {
      storage.set(key, value)
    },
    removeItem: (key: string) => {
      storage.delete(key)
    },
  }

  const persisted = persistEmbeddedEntryParticipantToken({
    sessionStorage,
    activityId: 'resonance',
    childSessionId: 'child-1',
    entryParticipantToken: 'entry-token-1',
  })

  assert.equal(persisted, true)
})

void test('persistEmbeddedEntryParticipantToken returns false when storage write fails', () => {
  console.log('[TEST] expecting an entry participant token persist warning')
  const sessionStorage = {
    getItem: (_key: string) => null,
    setItem: (_key: string, _value: string) => {
      throw new Error('quota exceeded')
    },
    removeItem: (_key: string) => {
      // no-op
    },
  }

  const persisted = persistEmbeddedEntryParticipantToken({
    sessionStorage,
    activityId: 'resonance',
    childSessionId: 'child-1',
    entryParticipantToken: 'entry-token-1',
  })

  assert.equal(persisted, false)
})

void test('persistEmbeddedEntryParticipantToken returns false when the write fails over an older handoff', () => {
  const storageKey = 'entry-participant:resonance:session:child-1'
  const olderHandoffs = [
    JSON.stringify({ kind: 'token', token: 'pruned-token' }),
    JSON.stringify({ kind: 'values', values: { displayName: 'Ada' } }),
  ]
  for (const olderHandoff of olderHandoffs) {
    console.log('[TEST] expecting an entry participant token persist warning')
    const storage = new Map<string, string>([[storageKey, olderHandoff]])
    const sessionStorage = {
      getItem: (key: string) => storage.get(key) ?? null,
      setItem: (_key: string, _value: string) => {
        throw new Error('quota exceeded')
      },
      removeItem: (key: string) => {
        storage.delete(key)
      },
    }

    const persisted = persistEmbeddedEntryParticipantToken({
      sessionStorage,
      activityId: 'resonance',
      childSessionId: 'child-1',
      entryParticipantToken: 'fresh-token',
    })

    assert.equal(persisted, false, olderHandoff)
  }
})

void test('shouldPersistRecoveredEmbeddedEntryResponse returns trimmed values for matching child session ids', () => {
  assert.deepEqual(
    shouldPersistRecoveredEmbeddedEntryResponse({
      response: {
        childSessionId: ' child-1 ',
        entryParticipantToken: ' token-1 ',
      },
      activeEmbeddedChildSessionId: 'child-1',
    }),
    {
      childSessionId: 'child-1',
      entryParticipantToken: 'token-1',
    },
  )
})

void test('shouldPersistRecoveredEmbeddedEntryResponse rejects mismatched child session ids', () => {
  assert.equal(
    shouldPersistRecoveredEmbeddedEntryResponse({
      response: {
        childSessionId: 'child-stale',
        entryParticipantToken: 'token-1',
      },
      activeEmbeddedChildSessionId: 'child-active',
    }),
    null,
  )
})

void test('extractNavigationCapabilitiesFromStateMessage normalizes canGoLeft/canGoRight aliases from ready payload', () => {
  const capabilities = extractNavigationCapabilitiesFromStateMessage({
    type: 'reveal-sync',
    action: 'ready',
    payload: {
      navigation: {
        canGoLeft: false,
        canGoRight: true,
      },
    },
  })

  assert.deepEqual(capabilities, {
    canGoBack: false,
    canGoForward: true,
    canGoUp: true,
    canGoDown: true,
  })
})

void test('extractNavigationCapabilitiesFromStateMessage prefers canGoForward over canGoRight for fragment catch-up', () => {
  const capabilities = extractNavigationCapabilitiesFromStateMessage({
    type: 'reveal-sync',
    action: 'state',
    payload: {
      navigation: {
        canGoForward: true,
        canGoRight: false,
      },
    },
  })

  assert.deepEqual(capabilities, {
    canGoBack: true,
    canGoForward: true,
    canGoUp: true,
    canGoDown: true,
  })
})

void test('shouldUseStudentFragmentCatchupForwardNavigation only enables same-slide fragment catch-up', () => {
  assert.equal(
    shouldUseStudentFragmentCatchupForwardNavigation({
      studentIndices: { h: 3, v: 0, f: 0 },
      instructorIndices: { h: 3, v: 0, f: 2 },
    }),
    true,
  )

  assert.equal(
    shouldUseStudentFragmentCatchupForwardNavigation({
      studentIndices: { h: 3, v: 0, f: 2 },
      instructorIndices: { h: 3, v: 0, f: 2 },
    }),
    false,
  )

  assert.equal(
    shouldUseStudentFragmentCatchupForwardNavigation({
      studentIndices: { h: 3, v: 0, f: 0 },
      instructorIndices: { h: 4, v: 0, f: 0 },
    }),
    false,
  )
})

void test('computeStudentEmbeddedSyncState resolves synchronized, vertical, behind, ahead, and solo', () => {
  assert.equal(computeStudentEmbeddedSyncState({ h: 3, v: 0 }, { h: 3, v: 0 }), 'synchronized')
  assert.equal(computeStudentEmbeddedSyncState({ h: 3, v: 1 }, { h: 3, v: 0 }), 'vertical')
  assert.equal(computeStudentEmbeddedSyncState({ h: 2, v: 0 }, { h: 3, v: 0 }), 'behind')
  assert.equal(computeStudentEmbeddedSyncState({ h: 4, v: 0 }, { h: 3, v: 0 }), 'ahead')
  assert.equal(computeStudentEmbeddedSyncState({ h: 4, v: 0 }, null), 'solo')
})

void test('buildStudentLocalNavigationPayloads restores released boundary after local backtrack move', () => {
  const payloads = buildStudentLocalNavigationPayloads({
    optimisticIndices: { h: 1, v: 0, f: 0 },
    maxPosition: { h: 2, v: 1, f: 0 },
  }) as Array<{
    payload?: {
      name?: unknown
      payload?: {
        state?: { indexh?: unknown; indexv?: unknown; indexf?: unknown }
        indices?: { h?: unknown; v?: unknown; f?: unknown }
      }
    }
  }>

  assert.equal(payloads.length, 2)
  assert.equal(payloads[0]?.payload?.name, 'setState')
  assert.deepEqual(payloads[0]?.payload?.payload?.state, {
    indexh: 1,
    indexv: 0,
    indexf: 0,
  })
  assert.equal(payloads[1]?.payload?.name, 'setStudentBoundary')
  assert.deepEqual(payloads[1]?.payload?.payload?.indices, {
    h: 2,
    v: 1,
    f: 0,
  })
})

void test('shouldPreferInstructorOverlaySelection disables instructor preference for vertical divergence', () => {
  assert.equal(
    shouldPreferInstructorOverlaySelection({
      syncState: 'vertical',
      isBacktrackOptOut: false,
      suppressFallbackToInstructor: false,
    }),
    false,
  )
})

void test('shouldAutoActivateReleasedResonanceQuestions activates only for released resonance slides', () => {
  assert.equal(
    shouldAutoActivateReleasedResonanceQuestions({
      activeEmbeddedActivityId: 'resonance',
      activeEmbeddedInstanceKey: 'resonance:4:1',
      studentAnchoredInstanceKey: 'resonance:4:1',
      instructorAnchoredInstanceKey: 'resonance:4:0',
      instructorIndices: { h: 4, v: 0, f: 0 },
      syncState: 'vertical',
      isBacktrackOptOut: false,
    }),
    true,
  )

  assert.equal(
    shouldAutoActivateReleasedResonanceQuestions({
      activeEmbeddedActivityId: 'resonance',
      activeEmbeddedInstanceKey: 'resonance:4:0',
      studentAnchoredInstanceKey: 'resonance:4:0',
      instructorAnchoredInstanceKey: null,
      instructorIndices: { h: 5, v: 0, f: 0 },
      syncState: 'behind',
      isBacktrackOptOut: false,
    }),
    true,
  )

  assert.equal(
    shouldAutoActivateReleasedResonanceQuestions({
      activeEmbeddedActivityId: 'resonance',
      activeEmbeddedInstanceKey: 'resonance:4:0',
      studentAnchoredInstanceKey: 'resonance:4:0',
      instructorAnchoredInstanceKey: 'resonance:4:0',
      instructorIndices: { h: 4, v: 0, f: 0 },
      syncState: 'synchronized',
      isBacktrackOptOut: false,
    }),
    false,
  )

  assert.equal(
    shouldAutoActivateReleasedResonanceQuestions({
      activeEmbeddedActivityId: 'resonance',
      activeEmbeddedInstanceKey: 'resonance:6:0',
      studentAnchoredInstanceKey: 'resonance:6:0',
      instructorAnchoredInstanceKey: null,
      instructorIndices: { h: 4, v: 0, f: 0 },
      syncState: 'ahead',
      isBacktrackOptOut: false,
    }),
    false,
  )

  assert.equal(
    shouldAutoActivateReleasedResonanceQuestions({
      activeEmbeddedActivityId: 'resonance',
      activeEmbeddedInstanceKey: 'resonance:4:0',
      studentAnchoredInstanceKey: 'resonance:4:0',
      instructorAnchoredInstanceKey: null,
      instructorIndices: { h: 5, v: 0, f: 0 },
      syncState: 'behind',
      isBacktrackOptOut: true,
    }),
    false,
  )

  assert.equal(
    shouldAutoActivateReleasedResonanceQuestions({
      activeEmbeddedActivityId: 'resonance',
      activeEmbeddedInstanceKey: 'resonance:4:1:variantA',
      studentAnchoredInstanceKey: 'resonance:4:1:variantA',
      instructorAnchoredInstanceKey: 'resonance:4:0',
      instructorIndices: { h: 4, v: 0, f: 0 },
      syncState: 'vertical',
      isBacktrackOptOut: false,
    }),
    true,
  )

  assert.equal(
    shouldAutoActivateReleasedResonanceQuestions({
      activeEmbeddedActivityId: 'resonance',
      activeEmbeddedInstanceKey: 'resonance:4:1:variant1',
      studentAnchoredInstanceKey: 'resonance:4:1:variant1',
      instructorAnchoredInstanceKey: 'resonance:4:0',
      instructorIndices: { h: 4, v: 0, f: 0 },
      syncState: 'vertical',
      isBacktrackOptOut: false,
    }),
    true,
  )

  assert.equal(
    shouldAutoActivateReleasedResonanceQuestions({
      activeEmbeddedActivityId: 'resonance',
      activeEmbeddedInstanceKey: 'resonance:6:1',
      studentAnchoredInstanceKey: 'resonance:6:1',
      instructorAnchoredInstanceKey: 'resonance:4:0',
      instructorIndices: { h: 4, v: 0, f: 0 },
      syncState: 'vertical',
      isBacktrackOptOut: false,
    }),
    false,
  )
})

void test('released resonance auto-activation cleanup re-allows retries after an interrupted request', () => {
  const activationKeys = new Set<string>()
  const activationKey = 'child-session-1:student-1'

  assert.equal(tryClaimReleasedResonanceAutoActivation(activationKeys, activationKey), true)
  assert.equal(tryClaimReleasedResonanceAutoActivation(activationKeys, activationKey), false)

  // Successful requests retain the claim so revisits do not re-post unnecessarily.
  assert.equal(tryClaimReleasedResonanceAutoActivation(activationKeys, activationKey), false)

  releaseResonanceAutoActivationClaim(activationKeys, activationKey)

  assert.equal(tryClaimReleasedResonanceAutoActivation(activationKeys, activationKey), true)
})

void test('shouldPreferInstructorOverlaySelection prefers instructor only while synchronized and following', () => {
  assert.equal(
    shouldPreferInstructorOverlaySelection({
      syncState: 'synchronized',
      isBacktrackOptOut: false,
      suppressFallbackToInstructor: false,
    }),
    true,
  )

  assert.equal(
    shouldPreferInstructorOverlaySelection({
      syncState: 'synchronized',
      isBacktrackOptOut: true,
      suppressFallbackToInstructor: false,
    }),
    false,
  )

  assert.equal(
    shouldPreferInstructorOverlaySelection({
      syncState: 'synchronized',
      isBacktrackOptOut: false,
      suppressFallbackToInstructor: true,
    }),
    false,
  )
})

void test('buildStudentEmbeddedSyncContextMessage emits expected activebits-embedded syncContext payload', () => {
  const message = buildStudentEmbeddedSyncContextMessage(
    'vertical',
    { h: 3, v: 1, f: 0 },
    { h: 3, v: 0, f: 0 },
  )

  assert.deepEqual(message, {
    type: 'activebits-embedded',
    action: 'syncContext',
    payload: {
      syncState: 'vertical',
      studentIndices: { h: 3, v: 1, f: 0 },
      instructorIndices: { h: 3, v: 0, f: 0 },
      role: 'student',
    },
  })
})

void test('buildStudentEmbeddedSyncContextMessage emits solo payload when instructor indices are absent', () => {
  const message = buildStudentEmbeddedSyncContextMessage(
    'solo',
    { h: 4, v: 0, f: 0 },
    null,
  )

  assert.deepEqual(message, {
    type: 'activebits-embedded',
    action: 'syncContext',
    payload: {
      syncState: 'solo',
      studentIndices: { h: 4, v: 0, f: 0 },
      instructorIndices: null,
      role: 'student',
    },
  })
})

void test('shouldShowInstructorPendingActivityNotice only shows when student shares instructor horizontal position without an active overlay', () => {
  assert.equal(
    shouldShowInstructorPendingActivityNotice({
      hasActiveEmbeddedActivity: false,
      hasActiveSoloOverlay: false,
      instructorAnchoredInstanceKey: 'raffle:3:0',
      hasPendingSynchronizedActivityRequest: false,
      studentIndices: { h: 3, v: 1, f: 0 },
      instructorIndices: { h: 3, v: 0, f: 0 },
      isBacktrackOptOut: false,
    }),
    true,
  )

  assert.equal(
    shouldShowInstructorPendingActivityNotice({
      hasActiveEmbeddedActivity: true,
      hasActiveSoloOverlay: false,
      instructorAnchoredInstanceKey: 'raffle:3:0',
      hasPendingSynchronizedActivityRequest: false,
      studentIndices: { h: 3, v: 1, f: 0 },
      instructorIndices: { h: 3, v: 0, f: 0 },
      isBacktrackOptOut: false,
    }),
    false,
  )

  assert.equal(
    shouldShowInstructorPendingActivityNotice({
      hasActiveEmbeddedActivity: false,
      hasActiveSoloOverlay: false,
      instructorAnchoredInstanceKey: 'raffle:4:0',
      hasPendingSynchronizedActivityRequest: false,
      studentIndices: { h: 3, v: 1, f: 0 },
      instructorIndices: { h: 4, v: 0, f: 0 },
      isBacktrackOptOut: false,
    }),
    false,
  )

  assert.equal(
    shouldShowInstructorPendingActivityNotice({
      hasActiveEmbeddedActivity: false,
      hasActiveSoloOverlay: false,
      instructorAnchoredInstanceKey: 'raffle:3:0',
      hasPendingSynchronizedActivityRequest: false,
      studentIndices: { h: 3, v: 1, f: 0 },
      instructorIndices: { h: 3, v: 0, f: 0 },
      isBacktrackOptOut: true,
    }),
    false,
  )
})

void test('shouldShowInstructorPendingActivityNotice also uses pending synchronized activity requests when the child session has not been created yet', () => {
  assert.equal(
    shouldShowInstructorPendingActivityNotice({
      hasActiveEmbeddedActivity: false,
      hasActiveSoloOverlay: false,
      instructorAnchoredInstanceKey: null,
      hasPendingSynchronizedActivityRequest: true,
      studentIndices: { h: 4, v: 0, f: 0 },
      instructorIndices: { h: 4, v: 0, f: 0 },
      isBacktrackOptOut: false,
    }),
    true,
  )
})

void test('hasPendingSynchronizedActivityRequestForCurrentSlide only matches the current slide while the request is fresh', () => {
  const pendingRequest = {
    slideKey: '4:0',
    observedAt: 10_000,
  }

  assert.equal(buildSyncDeckSlideKey({ h: 4, v: 0, f: 0 }), '4:0')
  assert.equal(
    hasPendingSynchronizedActivityRequestForCurrentSlide({
      pendingRequest,
      studentIndices: { h: 4, v: 0, f: 0 },
      now: 12_000,
    }),
    true,
  )
  assert.equal(
    hasPendingSynchronizedActivityRequestForCurrentSlide({
      pendingRequest,
      studentIndices: { h: 5, v: 0, f: 0 },
      now: 12_000,
    }),
    false,
  )
  assert.equal(
    hasPendingSynchronizedActivityRequestForCurrentSlide({
      pendingRequest,
      studentIndices: { h: 4, v: 0, f: 0 },
      now: 19_500,
      maxAgeMs: 8_000,
    }),
    false,
  )
})

void test('resolveStudentSoloActivityRequestInputs parses primary and stack slide requests with de-duped slide keys', () => {
  const requests = resolveStudentSoloActivityRequestInputs(
    {
      activityId: 'raffle',
      indices: { h: 2, v: 0, f: 0 },
      standaloneEntry: { enabled: true, supportsDirectPath: true, supportsPermalink: false },
      stackRequests: [
        {
          activityId: 'video-sync',
          indices: { h: 2, v: 1, f: 0 },
          standaloneEntry: { enabled: false, supportsDirectPath: false, supportsPermalink: false },
        },
        {
          activityId: 'embedded-test',
          indices: { h: 2, v: 1, f: 0 },
          standaloneEntry: { enabled: true, supportsDirectPath: true, supportsPermalink: false },
        },
      ],
    },
    null,
  )

  assert.deepEqual(requests, [
    {
      activityId: 'raffle',
      indices: { h: 2, v: 0, f: 0 },
      standaloneEntry: { enabled: true, supportsDirectPath: true, supportsPermalink: false },
    },
    {
      activityId: 'embedded-test',
      indices: { h: 2, v: 1, f: 0 },
      standaloneEntry: { enabled: true, supportsDirectPath: true, supportsPermalink: false },
    },
  ])
})

void test('resolveStudentSoloActivityRequest prefers request matching current student slide', () => {
  const request = resolveStudentSoloActivityRequest(
    {
      activityId: 'raffle',
      indices: { h: 2, v: 0, f: 0 },
      stackRequests: [
        {
          activityId: 'embedded-test',
          indices: { h: 2, v: 1, f: 0 },
          standaloneEntry: { enabled: true, supportsDirectPath: true, supportsPermalink: false },
        },
      ],
    },
    { h: 2, v: 1, f: 0 },
  )

  assert.deepEqual(request, {
    activityId: 'embedded-test',
    indices: { h: 2, v: 1, f: 0 },
    standaloneEntry: { enabled: true, supportsDirectPath: true, supportsPermalink: false },
  })
})

void test('resolveStudentSoloActivityRequestInputs falls back to provided student indices when request omits indices', () => {
  const requests = resolveStudentSoloActivityRequestInputs(
    {
      activityId: 'embedded-test',
      standaloneEntry: { enabled: true, supportsDirectPath: true, supportsPermalink: false },
    },
    { h: 6, v: 0, f: 0 },
  )

  assert.deepEqual(requests, [
    {
      activityId: 'embedded-test',
      indices: { h: 6, v: 0, f: 0 },
      standaloneEntry: { enabled: true, supportsDirectPath: true, supportsPermalink: false },
    },
  ])
})

void test('applyStudentSoloActivityRequest creates direct standalone overlay when request metadata supports direct solo path', () => {
  const overlays = applyStudentSoloActivityRequest(
    {},
    {
      activityId: 'embedded-test',
      indices: { h: 4, v: 0, f: 0 },
      standaloneEntry: { enabled: true, supportsDirectPath: true, supportsPermalink: false },
    },
  )

  assert.deepEqual(overlays, {
    '4:0': {
      activityId: 'embedded-test',
      src: '/solo/embedded-test',
    },
  })
})

void test('applyStudentSoloActivityRequest keeps selectedOptions for permalink-capable standalone launch', () => {
  const overlays = applyStudentSoloActivityRequest(
    {},
    {
      activityId: 'video-sync',
      indices: { h: 5, v: 0, f: 0 },
      standaloneEntry: { enabled: true, supportsDirectPath: false, supportsPermalink: true },
      selectedOptions: {
        sourceUrl: 'https://www.youtube.com/watch?v=mCq8-xTH7jA',
      },
    },
  )

  assert.deepEqual(overlays, {
    '5:0': {
      activityId: 'video-sync',
      notice: 'Launching solo activity…',
      selectedOptions: {
        sourceUrl: 'https://www.youtube.com/watch?v=mCq8-xTH7jA',
      },
    },
  })
})

void test('applyStudentSoloActivityRequest preserves an existing launched child session for the same activity-owned standalone request', () => {
  const current = {
    '5:0': {
      activityId: 'resonance',
      src: '/CHILD:syncdeck-parent:solo:resonance',
      selectedOptionsComparisonKey: '{"questions":[{"id":"q1","type":"free-response","text":"What is still unclear?","order":0}]}',
    },
  }

  const next = applyStudentSoloActivityRequest(
    current,
    {
      activityId: 'resonance',
      indices: { h: 5, v: 0, f: 0 },
      standaloneEntry: { enabled: true, supportsDirectPath: false, supportsPermalink: true },
      selectedOptions: {
        questions: [
          {
            id: 'q1',
            type: 'free-response',
            text: 'What is still unclear?',
            order: 0,
          },
        ],
      },
    },
  )

  assert.equal(next, current)
})

void test('resolveStudentSoloActivityRequestInputs keeps non-string activity options for standalone activity-owned launches', () => {
  const requests = resolveStudentSoloActivityRequestInputs(
    {
      activityId: 'resonance',
      indices: { h: 2, v: 0, f: 0 },
      standaloneEntry: { enabled: true, supportsDirectPath: false, supportsPermalink: true },
      activityOptions: {
        questions: [
          {
            id: 'q1',
            type: 'free-response',
            text: 'What is still unclear?',
            order: 0,
          },
        ],
      },
    },
    { h: 2, v: 0, f: 0 },
  )

  assert.deepEqual(requests, [
    {
      activityId: 'resonance',
      indices: { h: 2, v: 0, f: 0 },
      standaloneEntry: { enabled: true, supportsDirectPath: false, supportsPermalink: true },
      selectedOptions: {
        questions: [
          {
            id: 'q1',
            type: 'free-response',
            text: 'What is still unclear?',
            order: 0,
          },
        ],
      },
    },
  ])
})

void test('applyResolvedStandaloneEntryToSoloRequest fills missing slide metadata from activity registry config', () => {
  const resolved = applyResolvedStandaloneEntryToSoloRequest(
    {
      activityId: 'video-sync',
      indices: { h: 5, v: 0, f: 0 },
      selectedOptions: {
        sourceUrl: 'https://www.youtube.com/watch?v=mCq8-xTH7jA',
      },
    },
    {
      enabled: true,
      supportsDirectPath: false,
      supportsPermalink: true,
    },
  )

  assert.deepEqual(resolved, {
    activityId: 'video-sync',
    indices: { h: 5, v: 0, f: 0 },
    selectedOptions: {
      sourceUrl: 'https://www.youtube.com/watch?v=mCq8-xTH7jA',
    },
    standaloneEntry: {
      enabled: true,
      supportsDirectPath: false,
      supportsPermalink: true,
    },
  })
})

void test('applyStudentSoloActivityRequest falls back to live-session notice when request metadata does not support standalone launch', () => {
  const overlays = applyStudentSoloActivityRequest(
    {},
    {
      activityId: 'video-sync',
      indices: { h: 5, v: 1, f: 0 },
      standaloneEntry: { enabled: false, supportsDirectPath: false, supportsPermalink: false },
    },
  )

  assert.deepEqual(overlays, {
    '5:1': {
      activityId: 'video-sync',
      notice: 'This activity requires a live session.',
    },
  })
})

void test('applyStudentSoloActivityRequest returns same map reference when overlay content is unchanged', () => {
  const current = {
    '5:0': {
      activityId: 'video-sync',
      notice: 'Launching solo activity…',
      selectedOptions: {
        sourceUrl: 'https://www.youtube.com/watch?v=mCq8-xTH7jA',
      },
    },
  }

  const next = applyStudentSoloActivityRequest(
    current,
    {
      activityId: 'video-sync',
      indices: { h: 5, v: 0, f: 0 },
      standaloneEntry: { enabled: true, supportsDirectPath: false, supportsPermalink: true },
      selectedOptions: {
        sourceUrl: 'https://www.youtube.com/watch?v=mCq8-xTH7jA',
      },
    },
  )

  assert.equal(next, current)
})

void test('shouldRenderStudentOverlayNavigation keeps controls available for notice-only solo overlays', () => {
  assert.equal(
    shouldRenderStudentOverlayNavigation({
      activeEmbeddedActivity: null,
      activeSoloOverlay: {
        activityId: 'video-sync',
        notice: 'This activity requires a live session.',
      },
    }),
    true,
  )

  assert.equal(
    shouldRenderStudentOverlayNavigation({
      activeEmbeddedActivity: null,
      activeSoloOverlay: null,
    }),
    false,
  )
})

void test('getStudentOverlayBackdropClass keeps fullscreen overlays opaque', () => {
  assert.equal(getStudentOverlayBackdropClass(), 'bg-white')
})

void test('buildStudentOverlayNavigationKeys includes solo-overlay slide anchors for vertical stacks', () => {
  assert.deepEqual(
    buildStudentOverlayNavigationKeys({
      embeddedActivities: {},
      soloOverlays: {
        '2:0': { activityId: 'embedded-test', src: '/solo/embedded-test' },
        '2:1': { activityId: 'raffle', notice: 'Launching solo activity…' },
        '2:2': { activityId: 'algorithm-demo', notice: 'This activity requires a live session.' },
      },
    }),
    [
      'embedded-test:2:0',
      'raffle:2:1',
      'algorithm-demo:2:2',
    ],
  )
})

void test('resolveCurrentSlideNavigationCapability ignores stale iframe navigation from a different slide', () => {
  assert.equal(
    resolveCurrentSlideNavigationCapability({
      iframeCapability: false,
      capabilityIndices: { h: 2, v: 0, f: 0 },
      currentIndices: { h: 2, v: 1, f: 0 },
    }),
    null,
  )

  assert.equal(
    resolveCurrentSlideNavigationCapability({
      iframeCapability: true,
      capabilityIndices: { h: 2, v: 1, f: 0 },
      currentIndices: { h: 2, v: 1, f: 0 },
    }),
    true,
  )
})

void test('resolveHostLocalBoundaryRefresh decision table', () => {
  const at = (h: number, v = 0, f = 0) => ({ h, v, f })
  const cases: Array<{
    name: string
    input: Parameters<typeof resolveHostLocalBoundaryRefresh>[0]
    expected: ReturnType<typeof resolveHostLocalBoundaryRefresh>
  }> = [
    {
      name: 'no host boundary outstanding: nothing to refresh',
      input: { hostLocalBoundary: null, instructorBoundaryCommandForwarded: false, maxPosition: at(12) },
      expected: { nextHostLocalBoundary: null, refreshBoundary: null },
    },
    {
      name: 'instructor advanced past stale host boundary (slide 10 -> 13): refresh',
      input: { hostLocalBoundary: at(9), instructorBoundaryCommandForwarded: false, maxPosition: at(12, 0, 2) },
      expected: { nextHostLocalBoundary: at(12, 0, 2), refreshBoundary: at(12, 0, 2) },
    },
    {
      name: 'instructor moved back behind host boundary: refresh down',
      input: { hostLocalBoundary: at(12), instructorBoundaryCommandForwarded: false, maxPosition: at(11) },
      expected: { nextHostLocalBoundary: at(11), refreshBoundary: at(11) },
    },
    {
      name: 'instructor showed another fragment while the student is on an earlier slide: refresh the exact fragment',
      input: { hostLocalBoundary: at(12, 0, 1), instructorBoundaryCommandForwarded: false, maxPosition: at(12, 0, 2) },
      expected: { nextHostLocalBoundary: at(12, 0, 2), refreshBoundary: at(12, 0, 2) },
    },
    {
      name: 'instructor showed another fragment while the student is on that slide: refresh (the runtime keeps the requested fragment as the lock)',
      input: { hostLocalBoundary: at(12, 0, 1), instructorBoundaryCommandForwarded: false, maxPosition: at(12, 0, 2) },
      expected: { nextHostLocalBoundary: at(12, 0, 2), refreshBoundary: at(12, 0, 2) },
    },
    {
      name: 'instructor moved down the stack of the boundary slide: keep the boundary and its top-slide fragment lock',
      input: { hostLocalBoundary: at(12, 0, 1), instructorBoundaryCommandForwarded: false, maxPosition: at(12, 2, 3) },
      expected: { nextHostLocalBoundary: at(12, 0, 1), refreshBoundary: null },
    },
    {
      name: 'instructor moved to another child of the stack the boundary is on: keep it',
      input: { hostLocalBoundary: at(12, 1, 0), instructorBoundaryCommandForwarded: false, maxPosition: at(12, 2, 0) },
      expected: { nextHostLocalBoundary: at(12, 1, 0), refreshBoundary: null },
    },
    {
      name: 'instructor returned up to the top slide with a new fragment: refresh the lock',
      input: { hostLocalBoundary: at(12, 0, 1), instructorBoundaryCommandForwarded: false, maxPosition: at(12, 0, 2) },
      expected: { nextHostLocalBoundary: at(12, 0, 2), refreshBoundary: at(12, 0, 2) },
    },
    {
      name: 'boundary on a vertical child, instructor back on the top slide: refresh to the top-slide position',
      input: { hostLocalBoundary: at(12, 1, 0), instructorBoundaryCommandForwarded: false, maxPosition: at(12, 0, 2) },
      expected: { nextHostLocalBoundary: at(12, 0, 2), refreshBoundary: at(12, 0, 2) },
    },
    {
      name: 'instructor moved down the stack of a later slide: refresh',
      input: { hostLocalBoundary: at(12, 0, 1), instructorBoundaryCommandForwarded: false, maxPosition: at(13, 1, 0) },
      expected: { nextHostLocalBoundary: at(13, 1, 0), refreshBoundary: at(13, 1, 0) },
    },
    {
      name: 'same position: no refresh',
      input: { hostLocalBoundary: at(12, 0, 2), instructorBoundaryCommandForwarded: false, maxPosition: at(12, 0, 2) },
      expected: { nextHostLocalBoundary: at(12, 0, 2), refreshBoundary: null },
    },
    {
      name: 'unknown max position: keep tracking without refresh',
      input: { hostLocalBoundary: at(12), instructorBoundaryCommandForwarded: false, maxPosition: null },
      expected: { nextHostLocalBoundary: at(12), refreshBoundary: null },
    },
    {
      name: 'instructor boundary command took over: stop tracking',
      input: { hostLocalBoundary: at(9), instructorBoundaryCommandForwarded: true, maxPosition: at(12) },
      expected: { nextHostLocalBoundary: null, refreshBoundary: null },
    },
    {
      name: 'instructor boundary command with nothing tracked: stay untracked',
      input: { hostLocalBoundary: null, instructorBoundaryCommandForwarded: true, maxPosition: at(12) },
      expected: { nextHostLocalBoundary: null, refreshBoundary: null },
    },
    {
      name: 'title slide boundary (h = 0) is still tracked',
      input: { hostLocalBoundary: at(0), instructorBoundaryCommandForwarded: false, maxPosition: at(1) },
      expected: { nextHostLocalBoundary: at(1), refreshBoundary: at(1) },
    },
  ]

  for (const testCase of cases) {
    assert.deepEqual(resolveHostLocalBoundaryRefresh(testCase.input), testCase.expected, testCase.name)
  }
})

void test('resolveSuppressedInstructorPositionSync decision table, through the forwarding suppression rules', () => {
  const at = (h: number, v = 0, f = 0) => ({ h, v, f })
  type Indices = { h: number; v: number; f: number } | null
  const cases: Array<{
    name: string
    command: string | null
    backtracked: boolean
    student: Indices
    instructor: Indices
    expected: Indices
  }> = [
    { name: 'backtracked student behind the instructor: send the instructor position', command: 'setState', backtracked: true, student: at(5), instructor: at(7, 0, 2), expected: at(7, 0, 2) },
    { name: 'student down the stack while the instructor shows a top-slide fragment (vertical independence): send it', command: 'setState', backtracked: false, student: at(9, 1, 0), instructor: at(9, 0, 2), expected: at(9, 0, 2) },
    { name: 'backtracked student down the stack, instructor on the top slide: send it', command: 'setState', backtracked: true, student: at(9, 1, 0), instructor: at(9, 0, 2), expected: at(9, 0, 2) },
    { name: 'relative down command (no instructor position): drop it', command: 'down', backtracked: false, student: at(9, 1, 0), instructor: null, expected: null },
    { name: 'student following: forwarded, nothing to replace', command: 'setState', backtracked: false, student: at(7, 0, 1), instructor: at(7, 0, 2), expected: null },
    { name: 'backtracked student level with the instructor: forwarded, nothing to replace', command: 'setState', backtracked: true, student: at(7), instructor: at(7), expected: null },
  ]
  for (const testCase of cases) {
    const { suppressForwardSync } = shouldSuppressInstructorRevealCommandForwarding({
      semanticInstructorCommandName: testCase.command,
      studentHasBacktrackOptOut: testCase.backtracked,
      localStudentPosition: testCase.student,
      incomingInstructorIndices: testCase.instructor,
    })
    const sent = resolveSuppressedInstructorPositionSync({ suppressForwardSync, instructorIndices: testCase.instructor })
    if (testCase.expected == null) {
      assert.equal(sent, null, testCase.name)
      continue
    }
    assert.deepEqual((sent as { payload?: unknown } | null)?.payload, {
      name: 'syncInstructorPosition',
      payload: { state: { indexh: testCase.expected.h, indexv: testCase.expected.v, indexf: testCase.expected.f } },
    }, testCase.name)
    assert.equal((sent as { type?: unknown }).type, 'reveal-sync', testCase.name)
    assert.equal((sent as { action?: unknown }).action, 'command', testCase.name)
  }
})


void test('extractIndicesFromRevealStateMessage reads a setState as the runtime applies it', () => {
  const setState = (state: unknown) => ({
    type: 'reveal-sync',
    version: '2.2.0',
    action: 'command',
    role: 'instructor',
    source: 'activebits-syncdeck-host',
    payload: { name: 'setState', payload: { state } },
  })
  const cases: Array<[string, unknown, { h: number; v: number; f: number } | null]> = [
    ['all indices', { indexh: 9, indexv: 0, indexf: 2 }, { h: 9, v: 0, f: 2 }],
    ['omitted indexf is before the first fragment', { indexh: 9, indexv: 0 }, { h: 9, v: 0, f: -1 }],
    ['explicit indexf 0 is kept', { indexh: 9, indexv: 0, indexf: 0 }, { h: 9, v: 0, f: 0 }],
    ['omitted indexv is the top slide', { indexh: 9, indexf: 1 }, { h: 9, v: 0, f: 1 }],
    ['indices form', { indices: { h: 9, v: 1, f: 0 } }, { h: 9, v: 1, f: 0 }],
    ['indices form without f', { indices: { h: 9, v: 0 } }, { h: 9, v: 0, f: -1 }],
    ['no slide named', { indexv: 0, indexf: 1 }, null],
    ['non-object state', 'nope', null],
  ]
  for (const [name, state, expected] of cases) {
    assert.deepEqual(extractIndicesFromRevealStateMessage(setState(state)), expected, name)
  }
})

void test('a suppressed setState without indexf is sent as a position before the first fragment', () => {
  const relay = {
    type: 'reveal-sync',
    version: '2.2.0',
    action: 'command',
    role: 'instructor',
    source: 'activebits-syncdeck-host',
    payload: { name: 'setState', payload: { state: { indexh: 9, indexv: 0 } } },
  }
  const instructorIndices = extractIndicesFromRevealStateMessage(relay)
  for (const [name, backtracked, student] of [
    ['backtracked to slide 8', true, { h: 8, v: 0, f: 0 }],
    ['down the stack below slide 9', false, { h: 9, v: 1, f: 0 }],
  ] as const) {
    const { suppressForwardSync } = shouldSuppressInstructorRevealCommandForwarding({
      semanticInstructorCommandName: resolveSemanticInstructorCommandName(relay),
      studentHasBacktrackOptOut: backtracked,
      localStudentPosition: student,
      incomingInstructorIndices: instructorIndices,
    })
    assert.equal(suppressForwardSync, true, name)
    const sent = resolveSuppressedInstructorPositionSync({ suppressForwardSync, instructorIndices })
    assert.deepEqual((sent as { payload?: unknown } | null)?.payload, {
      name: 'syncInstructorPosition',
      payload: { state: { indexh: 9, indexv: 0, indexf: -1 } },
    }, `${name}: fragment 0 stays hidden until the instructor shows it`)
  }
})

void test('resolveExpiredInstructorGrantRetirement decision table', () => {
  const at = (h: number, v = 0, f = 0) => ({ h, v, f })
  type Indices = { h: number; v: number; f: number } | null
  const base = {
    previousGrant: at(14, 0, -1) as Indices,
    nextGrant: null as Indices,
    instructorBoundaryCommandForwarded: false,
    hostBoundary: null as Indices,
    positionSyncFollows: true,
    maxPosition: at(15) as Indices,
  }
  const cases: Array<[string, Partial<typeof base>, ReturnType<typeof resolveExpiredInstructorGrantRetirement>]> = [
    ['expired, a position sync follows: clear it (the sync captures the boundary)', {}, { action: 'clearBoundary', nextHostBoundary: null }],
    ['expired, no position sync follows (the payload has no forwarded or replacement sync): send the max as a host boundary', { positionSyncFollows: false }, { action: 'sendHostBoundary', nextHostBoundary: at(15) }],
    ['expired, no position sync, unknown max: track the expired release as stale', { positionSyncFollows: false, maxPosition: null }, { action: 'none', nextHostBoundary: at(14, 0, -1) }],
    ['release still in place', { nextGrant: at(14, 0, -1) }, { action: 'none', nextHostBoundary: null }],
    ['release replaced by a new one', { nextGrant: at(18, 0, -1) }, { action: 'none', nextHostBoundary: null }],
    ['no release before this payload', { previousGrant: null }, { action: 'none', nextHostBoundary: null }],
    ['the payload carried its own boundary command', { instructorBoundaryCommandForwarded: true }, { action: 'none', nextHostBoundary: null }],
    ['host owns the deck boundary (the refresh moves it)', { hostBoundary: at(12) }, { action: 'none', nextHostBoundary: at(12) }],
  ]
  for (const [name, override, expected] of cases) {
    assert.deepEqual(resolveExpiredInstructorGrantRetirement({ ...base, ...override }), expected, name)
  }
})

void test('isRevealPositionSyncCommand recognizes commands that capture the follow-mode boundary', () => {
  const command = (name: string) => ({ type: 'reveal-sync', action: 'command', payload: { name, payload: {} } })
  assert.equal(isRevealPositionSyncCommand(command('setState')), true)
  assert.equal(isRevealPositionSyncCommand(command('slide')), true)
  assert.equal(isRevealPositionSyncCommand(command('syncToInstructor')), true)
  assert.equal(isRevealPositionSyncCommand(command('chalkboardCall')), false)
  assert.equal(isRevealPositionSyncCommand(command('setStudentBoundary')), false)
  assert.equal(isRevealPositionSyncCommand(null), false)
})

void test('buildStudentLocalBoundaryRefreshPayload carries the exact max position', () => {
  // The runtime keeps the requested fragment as an exact lock on the boundary
  // slide, so an end-of-slide f: -1 would hide the instructor's shown fragments.
  const payload = buildStudentLocalBoundaryRefreshPayload({ h: 12, v: 2, f: 3 }) as {
    action?: unknown
    payload?: { name?: unknown; payload?: { indices?: unknown } }
  }
  assert.equal(payload.action, 'command')
  assert.equal(payload.payload?.name, 'setStudentBoundary')
  assert.deepEqual(payload.payload?.payload?.indices, { h: 12, v: 2, f: 3 })
})

void test('resolveQueuedHostLocalBoundary decision table', () => {
  const hostBoundary = (h: number) => buildStudentLocalBoundaryRefreshPayload({ h, v: 0, f: 0 })
  const command = (name: string, extra: Record<string, unknown> = {}, payload: Record<string, unknown> = {}) => ({
    type: 'reveal-sync',
    version: '2.0.0',
    action: 'command',
    source: 'activebits-syncdeck-host',
    role: 'instructor',
    ...extra,
    payload: { name, payload },
  })
  const instructorRelayedBoundary = command('setStudentBoundary', {}, { indices: { h: 4, v: 0, f: -1 } })
  const iframeSyncBoundary = command('setStudentBoundary', { source: 'reveal-iframe-sync' }, { indices: { h: 4, v: 0, f: -1 } })
  const localNavigation = buildStudentLocalNavigationPayloads({
    optimisticIndices: { h: 7, v: 0, f: -1 },
    maxPosition: { h: 9, v: 0, f: 2 },
  })

  const at = (h: number, v = 0, f = 0) => ({ h, v, f })
  const cases: Array<{ name: string; queue: unknown[]; expected: { h: number; v: number; f: number } | null }> = [
    { name: 'empty queue', queue: [], expected: null },
    { name: 'queued host boundary', queue: [hostBoundary(9)], expected: at(9) },
    { name: 'queued local navigation (setState + host boundary)', queue: localNavigation, expected: at(9, 0, 2) },
    { name: 'later host boundary wins', queue: [hostBoundary(9), hostBoundary(12)], expected: at(12) },
    { name: 'later clearBoundary replaces host boundary', queue: [hostBoundary(9), command('clearBoundary')], expected: null },
    { name: 'later syncToInstructor replaces host boundary', queue: [hostBoundary(9), command('syncToInstructor', {}, { state: { indexh: 12 } })], expected: null },
    { name: 'later instructor-relayed boundary replaces host boundary', queue: [hostBoundary(9), instructorRelayedBoundary], expected: null },
    { name: 'later iframe-sync boundary replaces host boundary', queue: [hostBoundary(9), iframeSyncBoundary], expected: null },
    { name: 'later allowStudentForwardTo replaces host boundary', queue: [hostBoundary(9), command('allowStudentForwardTo', {}, { indices: { h: 10, v: 0, f: -1 } })], expected: null },
    { name: 'host boundary after instructor boundary is tracked', queue: [instructorRelayedBoundary, hostBoundary(11)], expected: at(11) },
    { name: 'unrelated queued commands are ignored', queue: [hostBoundary(9), command('setState', { role: 'student' }, { state: { indexh: 3 } }), command('toggleOverview')], expected: at(9) },
    { name: 'non reveal-sync payloads are ignored', queue: [null, 'text', { type: 'other' }, hostBoundary(5)], expected: at(5) },
    { name: 'host boundary without indices is not tracked', queue: [command('setStudentBoundary', { role: 'student' })], expected: null },
  ]

  for (const testCase of cases) {
    assert.deepEqual(resolveQueuedHostLocalBoundary(testCase.queue), testCase.expected, testCase.name)
  }
})

void test('reduceDeckExplicitBoundary decision table, mirroring the 2.2.0 runtime for a student deck', () => {
  const at = (h: number, v = 0, f = 0) => ({ h, v, f })
  const posted = (name: string, payload?: Record<string, unknown>) => ({
    type: 'reveal-sync',
    version: '2.2.0',
    action: 'command',
    role: 'student',
    source: 'activebits-syncdeck-host',
    payload: payload ? { name, payload } : { name },
  })
  const state = (h: number, v: number, f: number) => ({ state: { indexh: h, indexv: v, indexf: f } })

  const cases: Array<{
    name: string
    previous: { h: number; v: number; f: number } | null
    payload: unknown
    expected: { h: number; v: number; f: number } | null
  }> = [
    { name: 'setStudentBoundary sets the requested position', previous: null, payload: posted('setStudentBoundary', { indices: at(9, 0, -1) }), expected: at(9, 0, -1) },
    { name: 'allowStudentForwardTo sets the requested position', previous: at(4), payload: posted('allowStudentForwardTo', { indices: at(9, 0, 1) }), expected: at(9, 0, 1) },
    { name: 'a request without v is on the top slide', previous: null, payload: posted('setStudentBoundary', { indices: { h: 9, f: 1 } }), expected: at(9, 0, 1) },
    { name: 'a request without f is before the first fragment, as in the runtime', previous: null, payload: posted('setStudentBoundary', { indices: { h: 9, v: 0 } }), expected: at(9, 0, -1) },
    { name: 'a setState without indexf locks before the first fragment', previous: at(9, 0, 1), payload: posted('setState', { state: { indexh: 9, indexv: 0 } }), expected: at(9, 0, -1) },
    { name: 'a setState naming indices is read like indexh/indexv/indexf', previous: at(9, 0, -1), payload: posted('setState', { state: { indices: { h: 9, v: 0, f: 2 } } }), expected: at(9, 0, 2) },
    { name: 'a syncInstructorPosition without indexf locks before the first fragment', previous: at(9, 0, 1), payload: posted('syncInstructorPosition', { state: { indexh: 9, indexv: 0 } }), expected: at(9, 0, -1) },
    { name: 'a slide without f locks before the first fragment', previous: at(9, 0, 1), payload: posted('slide', { h: 9, v: 0 }), expected: at(9, 0, -1) },
    { name: 'a request on a vertical child is kept as requested', previous: null, payload: posted('setStudentBoundary', { indices: at(9, 1, 0) }), expected: at(9, 1, 0) },
    { name: 'a request without indices keeps the boundary', previous: at(9, 0, 1), payload: posted('setStudentBoundary', {}), expected: at(9, 0, 1) },
    { name: 'clearBoundary returns to follow mode', previous: at(9, 0, 1), payload: posted('clearBoundary'), expected: null },
    { name: 'syncToInstructor returns to follow mode', previous: at(9, 0, 1), payload: posted('syncToInstructor', state(9, 0, 2)), expected: null },
    { name: 'setState on the boundary top slide moves the lock', previous: at(9, 0, -1), payload: posted('setState', state(9, 0, 2)), expected: at(9, 0, 2) },
    { name: 'syncInstructorPosition on the boundary top slide moves the lock', previous: at(9, 0, 1), payload: posted('syncInstructorPosition', state(9, 0, 2)), expected: at(9, 0, 2) },
    { name: 'slide on the boundary top slide moves the lock', previous: at(9, 0, 1), payload: posted('slide', { h: 9, v: 0, f: 2 }), expected: at(9, 0, 2) },
    { name: 'a top-slide sync sets a lock under a vertical-child request', previous: at(9, 1, 0), payload: posted('setState', state(9, 0, 1)), expected: at(9, 0, 1) },
    { name: 'a sync down the stack keeps the last top-slide lock', previous: at(9, 0, 1), payload: posted('syncInstructorPosition', state(9, 1, 0)), expected: at(9, 0, 1) },
    { name: 'a sync on another slide keeps the lock', previous: at(9, 0, 1), payload: posted('setState', state(4, 0, 0)), expected: at(9, 0, 1) },
    { name: 'a sync in follow mode keeps follow mode', previous: null, payload: posted('setState', state(9, 0, 2)), expected: null },
    { name: 'relative next is left out', previous: at(9, 0, 1), payload: posted('next'), expected: at(9, 0, 1) },
    { name: 'unrelated command keeps the boundary', previous: at(9, 0, 1), payload: posted('setRole', { role: 'student' }), expected: at(9, 0, 1) },
    { name: 'a non-command message keeps the boundary', previous: at(9, 0, 1), payload: { type: 'test-barrier', id: 1 }, expected: at(9, 0, 1) },
  ]

  for (const testCase of cases) {
    assert.deepEqual(reduceDeckExplicitBoundary(testCase.previous, testCase.payload), testCase.expected, testCase.name)
  }
})

void test('an omitted-fragment setState, then a move down the stack, is restored before the first fragment', () => {
  const posted = (name: string, payload: Record<string, unknown>) => ({
    type: 'reveal-sync', version: '2.2.0', action: 'command', role: 'instructor', source: 'reveal-iframe-sync', payload: { name, payload },
  })
  let deckBoundary = reduceDeckExplicitBoundary(null, posted('setStudentBoundary', { indices: { h: 9, v: 0, f: -1 } }))
  deckBoundary = reduceDeckExplicitBoundary(deckBoundary, posted('setState', { state: { indexh: 9, indexv: 0, indexf: 1 } }))
  deckBoundary = reduceDeckExplicitBoundary(deckBoundary, posted('setState', { state: { indexh: 9, indexv: 0 } }))
  deckBoundary = reduceDeckExplicitBoundary(deckBoundary, posted('setState', { state: { indexh: 9, indexv: 1, indexf: 0 } }))
  assert.deepEqual(
    resolveReplayBoundaryRestore({ instructorGrant: { h: 9, v: 0, f: -1 }, hostBoundary: null }, deckBoundary).restoreBoundary,
    { h: 9, v: 0, f: -1 },
    'no fragment the deck hid is opened by the restore',
  )
})

void test('resolveReplayBoundaryRestore decision table', () => {
  const at = (h: number, v = 0, f = 0) => ({ h, v, f })
  const end = (h: number, v = 0) => ({ h, v, f: -1 })

  const cases: Array<{
    name: string
    instructorGrant: { h: number; v: number; f: number } | null
    hostBoundary: { h: number; v: number; f: number } | null
    deckBoundary: { h: number; v: number; f: number } | null
    expectedRestore: { h: number; v: number; f: number } | null
    expectedHostBoundary: { h: number; v: number; f: number } | null
  }> = [
    { name: 'no release and no host boundary: the replayed position sets the follow boundary', instructorGrant: null, hostBoundary: null, deckBoundary: null, expectedRestore: null, expectedHostBoundary: null },
    { name: 'no release, flushed host boundary stays tracked', instructorGrant: null, hostBoundary: at(4, 0, 2), deckBoundary: at(4, 0, 2), expectedRestore: null, expectedHostBoundary: at(4, 0, 2) },
    { name: 'release ahead of the instructor slide is restored as the deck held it', instructorGrant: end(6), hostBoundary: null, deckBoundary: end(6), expectedRestore: end(6), expectedHostBoundary: null },
    { name: 'release replaces a flushed host boundary, which stops being tracked', instructorGrant: end(6), hostBoundary: at(6, 0, 0), deckBoundary: at(6, 0, 0), expectedRestore: at(6, 0, 0), expectedHostBoundary: null },
    { name: 'release with no deck boundary is restored as stated', instructorGrant: end(6), hostBoundary: null, deckBoundary: null, expectedRestore: end(6), expectedHostBoundary: null },
    { name: 'deck boundary on another slide: the release is restored as stated', instructorGrant: end(6), hostBoundary: null, deckBoundary: at(4, 0, 1), expectedRestore: end(6), expectedHostBoundary: null },
    { name: 'deck locked at the instructor fragment: lock there, not before the first fragment', instructorGrant: end(9), hostBoundary: null, deckBoundary: at(9, 0, 2), expectedRestore: at(9, 0, 2), expectedHostBoundary: null },
    { name: 'instructor down the stack after fragment 1: the lock stays at fragment 1', instructorGrant: end(9), hostBoundary: null, deckBoundary: at(9, 0, 1), expectedRestore: at(9, 0, 1), expectedHostBoundary: null },
    { name: 'deck boundary requested on a vertical child: no top-slide lock is added', instructorGrant: end(9), hostBoundary: null, deckBoundary: at(9, 1, 0), expectedRestore: at(9, 1, 0), expectedHostBoundary: null },
  ]

  for (const testCase of cases) {
    const result = resolveReplayBoundaryRestore({ instructorGrant: testCase.instructorGrant, hostBoundary: testCase.hostBoundary }, testCase.deckBoundary)
    assert.deepEqual(result.restoreBoundary, testCase.expectedRestore, testCase.name)
    assert.deepEqual(result.nextBoundaryState, { instructorGrant: testCase.instructorGrant, hostBoundary: testCase.expectedHostBoundary }, testCase.name)
  }
})

void test('a release followed by relays is restored with the lock the deck held, and not once passed', () => {
  const envelope = (action: string, payload: unknown) => ({ type: 'reveal-sync', version: '2.2.0', action, role: 'instructor', source: 'reveal-iframe-sync', payload })
  const relay = (h: number, v = 0, f = 0) => envelope('command', { name: 'setState', payload: { state: { indexh: h, indexv: v, indexf: f } } })
  const releaseAt91 = envelope('state', { indices: { h: 9, v: 0, f: 1 }, studentBoundary: { h: 9, v: 0, f: 0 } })

  // The host forwards the release (as the end-of-slide boundary), the instructor's
  // fragment, then a relay down the stack.
  const grant = resolveInboundInstructorGrant({ rawPayload: releaseAt91, instructorIndices: { h: 9, v: 0, f: 1 }, previousGrant: null })
  let deckBoundary = reduceDeckExplicitBoundary(null, toRevealBoundaryCommandMessage(releaseAt91))
  deckBoundary = reduceDeckExplicitBoundary(deckBoundary, toRevealCommandMessage(releaseAt91))
  deckBoundary = reduceDeckExplicitBoundary(deckBoundary, relay(9, 1, 0))
  const afterRelay = resolveInboundInstructorGrant({ rawPayload: relay(9, 1, 0), instructorIndices: { h: 9, v: 1, f: 0 }, previousGrant: grant })

  assert.deepEqual(
    resolveReplayBoundaryRestore({ instructorGrant: afterRelay, hostBoundary: null }, deckBoundary).restoreBoundary,
    { h: 9, v: 0, f: 1 },
    'the release outlives the relay, and fragment 2 stays locked',
  )

  const afterPassing = resolveInboundInstructorGrant({ rawPayload: relay(10), instructorIndices: { h: 10, v: 0, f: 0 }, previousGrant: afterRelay })
  assert.equal(resolveReplayBoundaryRestore({ instructorGrant: afterPassing, hostBoundary: null }, deckBoundary).restoreBoundary, null, 'a passed release is not restored')
})

void test('resolveInboundInstructorGrant decision table', () => {
  const at = (h: number, v = 0, f = 0) => ({ h, v, f })
  const end = (h: number, v = 0) => ({ h, v, f: -1 })
  const envelope = (action: string, payload: unknown) => ({
    type: 'reveal-sync',
    version: '2.0.0',
    action,
    role: 'instructor',
    source: 'reveal-iframe-sync',
    payload,
  })
  const command = (name: string, payload: Record<string, unknown> = {}) => envelope('command', { name, payload })
  const grant20 = end(20)

  const cases: Array<{
    name: string
    rawPayload: unknown
    instructorIndices: { h: number; v: number; f: number } | null
    previousGrant: { h: number; v: number; f: number } | null
    expected: { h: number; v: number; f: number } | null
  }> = [
    { name: 'boundary-free setState relay keeps the grant', rawPayload: command('setState', { state: { indexh: 13, indexv: 0, indexf: 0 } }), instructorIndices: at(13), previousGrant: grant20, expected: grant20 },
    { name: 'chalkboard stroke keeps the grant', rawPayload: envelope('chalkboardStroke', { stroke: {} }), instructorIndices: at(12), previousGrant: grant20, expected: grant20 },
    { name: 'pause keeps the grant', rawPayload: envelope('paused', {}), instructorIndices: at(12), previousGrant: grant20, expected: grant20 },
    { name: 'unrelated command keeps the grant', rawPayload: command('toggleOverview'), instructorIndices: at(12), previousGrant: grant20, expected: grant20 },
    { name: 'legacy slidechanged keeps the grant', rawPayload: { type: 'slidechanged', payload: { h: 13, v: 0, f: 0 } }, instructorIndices: at(13), previousGrant: grant20, expected: grant20 },
    { name: 'non-object payload keeps no grant', rawPayload: null, instructorIndices: at(12), previousGrant: null, expected: null },
    { name: 'state without studentBoundary field keeps the grant', rawPayload: envelope('state', { indices: at(13) }), instructorIndices: at(13), previousGrant: grant20, expected: grant20 },
    { name: 'state stating a boundary sets the grant', rawPayload: envelope('state', { indices: at(12), studentBoundary: at(20, 0, 3) }), instructorIndices: at(12), previousGrant: null, expected: grant20 },
    { name: 'state stating null clears the grant', rawPayload: envelope('state', { indices: at(12), studentBoundary: null }), instructorIndices: at(12), previousGrant: grant20, expected: null },
    { name: 'ready stating a boundary sets the grant', rawPayload: envelope('ready', { indices: at(12), studentBoundary: at(20) }), instructorIndices: at(12), previousGrant: null, expected: grant20 },
    { name: 'studentBoundaryChanged null clears the grant', rawPayload: envelope('studentBoundaryChanged', { studentBoundary: null, indices: at(12) }), instructorIndices: at(12), previousGrant: grant20, expected: null },
    { name: 'direct allowStudentForwardTo sets the grant', rawPayload: command('allowStudentForwardTo', { indices: at(20) }), instructorIndices: at(12), previousGrant: null, expected: grant20 },
    { name: 'direct setStudentBoundary sets the grant', rawPayload: command('setStudentBoundary', { indices: at(20) }), instructorIndices: at(12), previousGrant: null, expected: grant20 },
    { name: 'direct grant without indices keeps the grant', rawPayload: command('setStudentBoundary'), instructorIndices: at(12), previousGrant: grant20, expected: grant20 },
    { name: 'clearBoundary clears the grant', rawPayload: command('clearBoundary'), instructorIndices: at(12), previousGrant: grant20, expected: null },
    { name: 'syncToInstructor clears the grant', rawPayload: command('syncToInstructor', { state: { indexh: 12 } }), instructorIndices: at(12), previousGrant: grant20, expected: null },
    { name: 'instructor moving past the grant drops it', rawPayload: command('setState', { state: { indexh: 21, indexv: 0, indexf: 0 } }), instructorIndices: at(21), previousGrant: grant20, expected: null },
    { name: 'instructor on the grant slide keeps it', rawPayload: command('setState', { state: { indexh: 20, indexv: 0, indexf: 2 } }), instructorIndices: at(20, 0, 2), previousGrant: grant20, expected: grant20 },
    { name: 'instructor inside the released stack keeps it', rawPayload: command('setState', { state: { indexh: 20, indexv: 2, indexf: 0 } }), instructorIndices: at(20, 2), previousGrant: grant20, expected: grant20 },
  ]

  for (const testCase of cases) {
    assert.deepEqual(
      resolveInboundInstructorGrant({
        rawPayload: testCase.rawPayload,
        instructorIndices: testCase.instructorIndices,
        previousGrant: testCase.previousGrant,
      }),
      testCase.expected,
      testCase.name,
    )
  }
})

void test('resolveStudentEffectiveMaxPosition derives the max from instructor position and grant', () => {
  const at = (h: number, v = 0, f = 0) => ({ h, v, f })
  assert.deepEqual(resolveStudentEffectiveMaxPosition(at(12), null), at(12), 'no grant: follow the instructor')
  assert.deepEqual(resolveStudentEffectiveMaxPosition(at(12), { h: 20, v: 0, f: -1 }), { h: 20, v: 0, f: -1 }, 'grant ahead: the grant')
  assert.deepEqual(resolveStudentEffectiveMaxPosition(null, { h: 20, v: 0, f: -1 }), { h: 20, v: 0, f: -1 }, 'unknown instructor: the grant')
  assert.equal(resolveStudentEffectiveMaxPosition(null, null), null, 'nothing known')
})

void test('isInstructorBoundaryMutationCommand identifies direct boundary commands', () => {
  const command = (name: string) => ({ type: 'reveal-sync', version: '2.0.0', action: 'command', payload: { name, payload: {} } })
  assert.equal(isInstructorBoundaryMutationCommand(command('setStudentBoundary')), true)
  assert.equal(isInstructorBoundaryMutationCommand(command('allowStudentForwardTo')), true)
  assert.equal(isInstructorBoundaryMutationCommand(command('clearBoundary')), true)
  assert.equal(isInstructorBoundaryMutationCommand(command('syncToInstructor')), false, 'checked after forwarding instead')
  assert.equal(isInstructorBoundaryMutationCommand(command('setState')), false)
  assert.equal(isInstructorBoundaryMutationCommand({ type: 'reveal-sync', action: 'state', payload: { indices: { h: 1, v: 0, f: 0 } } }), false)
  assert.equal(isInstructorBoundaryMutationCommand(null), false)
})

/**
 * Replays the student host's per-message boundary steps (grant update, derived
 * max, host refresh, local overlay navigation) over a message sequence.
 */
function replayStudentBoundarySequence(steps: Array<
  | { kind: 'instructor'; payload: unknown }
  | { kind: 'localNavigation' }
>): { state: StudentBoundaryState; sentBoundaryH: number[] } {
  let state: StudentBoundaryState = INITIAL_STUDENT_BOUNDARY_STATE
  let instructorIndices: { h: number; v: number; f: number } | null = null
  const sentBoundaryH: number[] = []
  for (const step of steps) {
    if (step.kind === 'localNavigation') {
      const maxPosition = resolveStudentEffectiveMaxPosition(instructorIndices, state.instructorGrant)
      if (maxPosition) {
        sentBoundaryH.push(maxPosition.h)
        state = { ...state, hostBoundary: maxPosition }
      }
      continue
    }
    instructorIndices = resolveInboundInstructorIndices(step.payload, instructorIndices)
    state = {
      ...state,
      instructorGrant: resolveInboundInstructorGrant({
        rawPayload: step.payload,
        instructorIndices,
        previousGrant: state.instructorGrant,
      }),
    }
    const refresh = resolveHostLocalBoundaryRefresh({
      hostLocalBoundary: state.hostBoundary,
      instructorBoundaryCommandForwarded: toRevealBoundaryCommandMessage(step.payload, instructorIndices) != null
        || isInstructorBoundaryMutationCommand(step.payload),
      maxPosition: resolveStudentEffectiveMaxPosition(instructorIndices, state.instructorGrant),
    })
    if (refresh.refreshBoundary) {
      sentBoundaryH.push(refresh.refreshBoundary.h)
    }
    state = { ...state, hostBoundary: refresh.nextHostLocalBoundary }
  }
  return { state, sentBoundaryH }
}

const instructorStateMessage = (h: number, studentBoundaryH: number | null) => ({
  type: 'reveal-sync',
  version: '2.0.0',
  action: 'state',
  role: 'instructor',
  source: 'reveal-iframe-sync',
  payload: {
    indices: { h, v: 0, f: 0 },
    studentBoundary: studentBoundaryH == null ? null : { h: studentBoundaryH, v: 0, f: -1 },
  },
})
const instructorSetStateRelay = (h: number) => ({
  type: 'reveal-sync',
  version: '2.0.0',
  action: 'command',
  role: 'instructor',
  source: 'activebits-syncdeck-host',
  payload: { name: 'setState', payload: { state: { indexh: h, indexv: 0, indexf: 0 } } },
})
const instructorDirectGrant = (h: number) => ({
  type: 'reveal-sync',
  version: '2.0.0',
  action: 'command',
  role: 'instructor',
  source: 'activebits-syncdeck-host',
  payload: { name: 'allowStudentForwardTo', payload: { indices: { h, v: 0, f: -1 } } },
})

void test('boundary sequence: grant, local Back, then boundary-free instructor setState keeps the grant', () => {
  // Copilot review on #406: grant through h=20 with the instructor at h=12, the
  // student presses Back, then the instructor advances to h=13 via a relayed setState.
  const { state, sentBoundaryH } = replayStudentBoundarySequence([
    { kind: 'instructor', payload: instructorStateMessage(12, 20) },
    { kind: 'localNavigation' },
    { kind: 'instructor', payload: instructorSetStateRelay(13) },
  ])
  assert.deepEqual(sentBoundaryH, [20], 'only the local navigation re-sends the grant; no shrink to 13')
  assert.deepEqual(state.instructorGrant, { h: 20, v: 0, f: -1 })
})

void test('boundary sequence: direct grant then boundary-free setState does not shrink the boundary', () => {
  const { sentBoundaryH } = replayStudentBoundarySequence([
    { kind: 'instructor', payload: instructorSetStateRelay(12) },
    { kind: 'localNavigation' },
    { kind: 'instructor', payload: instructorDirectGrant(20) },
    { kind: 'instructor', payload: instructorSetStateRelay(12) },
    { kind: 'localNavigation' },
    { kind: 'instructor', payload: instructorSetStateRelay(13) },
  ])
  assert.deepEqual(sentBoundaryH, [12, 20])
})

void test('boundary sequence: follow mode keeps the host boundary in step with the instructor (13 -> 10 regression)', () => {
  const { sentBoundaryH, state } = replayStudentBoundarySequence([
    { kind: 'instructor', payload: instructorSetStateRelay(9) },
    { kind: 'localNavigation' },
    { kind: 'instructor', payload: instructorSetStateRelay(10) },
    { kind: 'instructor', payload: instructorSetStateRelay(11) },
    { kind: 'instructor', payload: instructorSetStateRelay(12) },
  ])
  assert.deepEqual(sentBoundaryH, [9, 10, 11, 12])
  assert.equal(state.hostBoundary?.h, 12)
})

void test('boundary sequence: instructor passing the grant returns to following the instructor', () => {
  const { sentBoundaryH, state } = replayStudentBoundarySequence([
    { kind: 'instructor', payload: instructorStateMessage(12, 14) },
    { kind: 'localNavigation' },
    { kind: 'instructor', payload: instructorSetStateRelay(13) },
    { kind: 'instructor', payload: instructorSetStateRelay(15) },
  ])
  assert.deepEqual(sentBoundaryH, [14, 15])
  assert.equal(state.instructorGrant, null)
})

const instructorBoundaryChanged = (instructorH: number, studentBoundaryH: number | null) => ({
  type: 'reveal-sync',
  version: '2.0.0',
  action: 'studentBoundaryChanged',
  role: 'instructor',
  source: 'reveal-iframe-sync',
  payload: {
    reason: 'instructorSet',
    indices: { h: instructorH, v: 0, f: 0 },
    studentBoundary: studentBoundaryH == null ? null : { h: studentBoundaryH, v: 0, f: 0 },
  },
})

void test('resolveInboundInstructorIndices decision table', () => {
  const at = (h: number, v = 0, f = 0) => ({ h, v, f })
  const cases: Array<{ name: string; rawPayload: unknown; previous: { h: number; v: number; f: number } | null; expected: { h: number; v: number; f: number } | null }> = [
    { name: 'state message uses its indices', rawPayload: instructorStateMessage(7, null), previous: at(12), expected: at(7) },
    { name: 'setState relay uses its state', rawPayload: instructorSetStateRelay(13), previous: at(12), expected: at(13) },
    { name: 'studentBoundaryChanged uses its indices', rawPayload: instructorBoundaryChanged(5, 10), previous: at(12), expected: at(5) },
    { name: 'studentBoundaryChanged clear uses its indices', rawPayload: instructorBoundaryChanged(5, null), previous: at(12), expected: at(5) },
    { name: 'studentBoundaryChanged without indices keeps previous', rawPayload: { type: 'reveal-sync', action: 'studentBoundaryChanged', role: 'instructor', payload: { studentBoundary: null } }, previous: at(12), expected: at(12) },
    { name: 'student-role studentBoundaryChanged keeps previous', rawPayload: { ...instructorBoundaryChanged(5, 10), role: 'student' }, previous: at(12), expected: at(12) },
    { name: 'direct grant command keeps previous', rawPayload: instructorDirectGrant(20), previous: at(12), expected: at(12) },
    { name: 'chalkboard stroke keeps previous', rawPayload: { type: 'reveal-sync', action: 'chalkboardStroke', role: 'instructor', payload: {} }, previous: at(12), expected: at(12) },
    { name: 'nothing known stays unknown', rawPayload: null, previous: null, expected: null },
  ]
  for (const testCase of cases) {
    assert.deepEqual(resolveInboundInstructorIndices(testCase.rawPayload, testCase.previous), testCase.expected, testCase.name)
  }
})

void test('boundary sequence: release reduced after the instructor moved back is judged at the new position', () => {
  // Copilot review on #406: last broadcast at h=12 with a release through h=20; the
  // instructor moves back to h=5 and reduces the release to h=10 via studentBoundaryChanged.
  const { state, sentBoundaryH } = replayStudentBoundarySequence([
    { kind: 'instructor', payload: instructorStateMessage(12, 20) },
    { kind: 'instructor', payload: instructorBoundaryChanged(5, 10) },
    { kind: 'localNavigation' },
  ])
  assert.deepEqual(state.instructorGrant, { h: 10, v: 0, f: -1 }, 'the reduced grant is kept, not discarded as passed')
  assert.deepEqual(sentBoundaryH, [10], 'local navigation re-sends the reduced release, not the stale h=12')
})
