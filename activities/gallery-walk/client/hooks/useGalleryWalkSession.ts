import { useResilientWebSocket } from '@src/hooks/useResilientWebSocket';
import { useCallback, useEffect, useReducer, useRef, useState } from 'react';
import type { SortableFeedbackEntry } from '../manager/feedbackUtils';

const DEFAULT_STAGE = 'gallery';

export type GalleryWalkStage = string;

export type GalleryWalkFeedbackEntry = SortableFeedbackEntry & {
  to?: string | null;
  fromNameSnapshot?: string;
  createdAt?: number;
};

export type GalleryWalkRevieweeRecord = Record<string, unknown> & {
  name?: string;
  projectTitle?: string | null;
};

export type GalleryWalkReviewerRecord = Record<string, unknown> & {
  name?: string;
};

export type GalleryWalkReviewees = Record<string, GalleryWalkRevieweeRecord>;
export type GalleryWalkReviewers = Record<string, GalleryWalkReviewerRecord>;

export interface GalleryWalkSessionData {
  stage?: unknown;
  /** Session commit revision the snapshot was read at. */
  revision?: unknown;
  feedback?: unknown;
  reviewees?: unknown;
  reviewers?: unknown;
  config?: unknown;
}

interface UseGalleryWalkSessionOptions {
  initialData?: GalleryWalkSessionData | null;
  /** First backoff delay between reconnect-resync attempts (tests shorten it). */
  resyncRetryBaseMs?: number;
}

/** A local title edit and the session it was made in; version increments per edit. */
export interface GalleryWalkLocalTitleEdit {
  sessionId: string;
  version: number;
}

interface GalleryWalkSocketPayload {
  stage?: unknown;
  /** Commit revision of a `stage-changed` broadcast. */
  revision?: unknown;
  reviewees?: unknown;
  feedback?: unknown;
}

export interface GalleryWalkSocketMessage extends Record<string, unknown> {
  type?: string;
  payload?: GalleryWalkSocketPayload;
  stage?: unknown;
}

export interface UseGalleryWalkSessionResult {
  stage: GalleryWalkStage;
  feedback: GalleryWalkFeedbackEntry[];
  reviewees: GalleryWalkReviewees;
  reviewers: GalleryWalkReviewers;
  sessionTitle: string;
  /** Applies the stage from a stage-change HTTP reply, ordered by its commit revision. */
  applyStageReply: (stage: string, revision: unknown) => void;
  /** Adds stations from an HTTP reply (for example this kiosk's own registration). */
  addReviewees: (reviewees: GalleryWalkReviewees) => void;
  /** Applies a title read from the server outside a full snapshot, ordered by revision. */
  applyServerTitle: (title: string, revision: unknown) => void;
  /** Sets the title from a local edit; server titles no longer replace it. */
  editSessionTitle: (title: string) => void;
  /** The latest local title edit, or null when the title has not been edited here. */
  localTitleEdit: GalleryWalkLocalTitleEdit | null;
  isLoading: boolean;
  error: string | null;
  /**
   * Set when a reconnect resync gave up (updates may be missing); cleared by the next
   * successful snapshot load. Separate from `error`, which actions own.
   */
  syncWarning: string | null;
  /** Reports an error for the session this was created for; ignored after a switch to another session. */
  setError: (message: string | null) => void;
  refresh: () => Promise<void>;
  lastMessage: GalleryWalkSocketMessage | null;
  /**
   * Increments after each successful resync on a websocket open (first open and every
   * reconnect). Views holding data the hook does not own (the kiosk's per-station
   * feedback) refetch on change, since broadcasts missed before the open are not replayed.
   */
  socketResyncCount: number;
}

interface BrowserLocationLike {
  protocol: string;
  host: string;
}

function isPlainObject(value: unknown): value is Record<string, unknown> {
  return Boolean(value) && typeof value === 'object' && !Array.isArray(value);
}

function resolveStage(value: unknown): GalleryWalkStage {
  return typeof value === 'string' && value.length > 0 ? value : DEFAULT_STAGE;
}

function resolveTitle(config: unknown): string {
  if (!isPlainObject(config)) return '';
  return typeof config.title === 'string' ? config.title : '';
}

function normalizeFeedback(value: unknown): GalleryWalkFeedbackEntry[] {
  return Array.isArray(value) ? (value as GalleryWalkFeedbackEntry[]) : [];
}

function normalizeReviewees(value: unknown): GalleryWalkReviewees {
  return isPlainObject(value) ? (value as GalleryWalkReviewees) : {};
}

function normalizeReviewers(value: unknown): GalleryWalkReviewers {
  return isPlainObject(value) ? (value as GalleryWalkReviewers) : {};
}

function resolveErrorMessage(error: unknown): string {
  if (error instanceof Error && typeof error.message === 'string' && error.message.length > 0) {
    return error.message;
  }
  return 'Failed to load session data';
}

export function buildGalleryWalkWsUrl(
  sessionId: string | null | undefined,
  location: BrowserLocationLike | null = typeof window !== 'undefined' ? window.location : null,
): string | null {
  if (!sessionId || !location) return null;
  const protocol = location.protocol === 'https:' ? 'wss:' : 'ws:';
  return `${protocol}//${location.host}/ws/gallery-walk?sessionId=${sessionId}`;
}

export function parseGalleryWalkSocketMessage(rawData: unknown): GalleryWalkSocketMessage | null {
  if (typeof rawData !== 'string') return null;

  try {
    const parsed = JSON.parse(rawData);
    return isPlainObject(parsed) ? (parsed as GalleryWalkSocketMessage) : null;
  } catch {
    return null;
  }
}

export function getMessageStage(message: GalleryWalkSocketMessage): GalleryWalkStage {
  return resolveStage(message.payload?.stage ?? message.stage);
}

export function getMessageReviewees(message: GalleryWalkSocketMessage): GalleryWalkReviewees {
  return normalizeReviewees(message.payload?.reviewees);
}

export function getMessageFeedbackEntry(message: GalleryWalkSocketMessage): GalleryWalkFeedbackEntry | null {
  const feedback = message.payload?.feedback;
  return isPlainObject(feedback) ? (feedback as GalleryWalkFeedbackEntry) : null;
}

export function insertOrReplaceFeedbackEntry(
  previous: GalleryWalkFeedbackEntry[],
  entry: GalleryWalkFeedbackEntry,
): GalleryWalkFeedbackEntry[] {
  if (typeof entry.id !== 'string' || entry.id.trim().length === 0) {
    return [entry, ...previous];
  }

  const next = previous.filter((item) => item.id !== entry.id);
  next.unshift(entry);
  return next;
}

/**
 * Merges stations. Stations are only ever added (there is no removal route), so every
 * source merges instead of replacing: a stale broadcast or an older response arriving
 * late must not drop stations that a newer one already delivered.
 */
export function mergeReviewees(
  previous: GalleryWalkReviewees,
  incoming: GalleryWalkReviewees,
): GalleryWalkReviewees {
  return { ...previous, ...incoming };
}

/**
 * Merges feedback lists by id. Feedback is only ever added, so an older or partial
 * list cannot remove an entry already shown. Order: `incoming` (a server list), then
 * entries only `previous` has (newer live ones) in front, as live inserts are.
 */
export function mergeFeedbackEntries(
  previous: GalleryWalkFeedbackEntry[],
  incoming: GalleryWalkFeedbackEntry[],
): GalleryWalkFeedbackEntry[] {
  const incomingIds = new Set(
    incoming.map((entry) => entry.id).filter((id): id is string => typeof id === 'string' && id.length > 0),
  );
  const onlyPrevious = previous.filter(
    (entry) => typeof entry.id === 'string' && entry.id.length > 0 && !incomingIds.has(entry.id),
  );
  return [...onlyPrevious, ...incoming];
}

/** A commit revision from a snapshot, reply or broadcast, or null when absent/invalid. */
export function resolveCommitRevision(value: unknown): number | null {
  return typeof value === 'number' && Number.isFinite(value) && value >= 0 ? value : null;
}

/**
 * Whether a value written at commit revision `incoming` may replace one shown at
 * `current`. Revisions are session commit revisions (every Gallery Walk write advances
 * them), so an update at or below the shown revision is already reflected or older and
 * must not undo it. Without a revision on either side there is nothing to order by, so
 * the update applies.
 */
export function isNewerCommit(current: number | null, incoming: number | null): boolean {
  if (current == null || incoming == null) return true;
  return incoming > current;
}

/**
 * All server-sourced Gallery Walk state, owned by one reducer (see
 * .agent/plans/gallery-walk-session-state.md). Add-only collections merge from every
 * source; replaceable values carry the commit revision they were read at.
 */
export interface GalleryWalkSessionState {
  /** The session this record belongs to; actions from any other session are ignored. */
  sessionId: string | null;
  stage: GalleryWalkStage;
  stageRevision: number | null;
  feedback: GalleryWalkFeedbackEntry[];
  reviewees: GalleryWalkReviewees;
  reviewers: GalleryWalkReviewers;
  reviewersRevision: number | null;
  sessionTitle: string;
  titleRevision: number | null;
  /** A local edit wins over any server title (only the manager edits; no broadcast). */
  localTitleEdit: GalleryWalkLocalTitleEdit | null;
}

/**
 * Every action names the session it came from (the session the request or socket was
 * for). An async result that arrives after the page switched sessions is dropped, so
 * it can neither show another session's data nor raise the revision floor that the
 * new session's own updates are ordered against.
 */
export type GalleryWalkSessionAction = { sessionId: string | null } & (
  | { type: 'snapshot'; data: GalleryWalkSessionData }
  | { type: 'message'; message: GalleryWalkSocketMessage }
  | { type: 'stage'; stage: unknown; revision: unknown }
  | { type: 'reviewees'; reviewees: GalleryWalkReviewees }
  | { type: 'server-title'; title: string; revision: unknown }
  | { type: 'local-title'; title: string }
  /** Starts a new record for `sessionId` (on mount and on every session change). */
  | { type: 'reset'; data: GalleryWalkSessionData | null }
);

export function createGalleryWalkSessionState(
  data: GalleryWalkSessionData | null = null,
  sessionId: string | null = null,
): GalleryWalkSessionState {
  const revision = resolveCommitRevision(data?.revision);
  return {
    sessionId,
    stage: resolveStage(data?.stage),
    stageRevision: revision,
    feedback: normalizeFeedback(data?.feedback),
    reviewees: normalizeReviewees(data?.reviewees),
    reviewers: normalizeReviewers(data?.reviewers),
    reviewersRevision: revision,
    sessionTitle: resolveTitle(data?.config),
    titleRevision: revision,
    localTitleEdit: null,
  };
}

function applyStage(state: GalleryWalkSessionState, stage: unknown, rawRevision: unknown): GalleryWalkSessionState {
  const revision = resolveCommitRevision(rawRevision);
  if (!isNewerCommit(state.stageRevision, revision)) return state;
  return { ...state, stage: resolveStage(stage), stageRevision: revision ?? state.stageRevision };
}

function applyTitle(state: GalleryWalkSessionState, title: string, rawRevision: unknown): GalleryWalkSessionState {
  const revision = resolveCommitRevision(rawRevision);
  if (state.localTitleEdit != null || !isNewerCommit(state.titleRevision, revision)) return state;
  return { ...state, sessionTitle: title, titleRevision: revision ?? state.titleRevision };
}

/**
 * The single ordering rule for Gallery Walk client state. Every source (initial data,
 * snapshots from load/reconnect, socket messages, HTTP replies) goes through here, so
 * any of them may arrive in any order.
 */
export function galleryWalkSessionReducer(
  state: GalleryWalkSessionState,
  action: GalleryWalkSessionAction,
): GalleryWalkSessionState {
  if (action.type === 'reset') {
    return createGalleryWalkSessionState(action.data, action.sessionId);
  }
  if (action.sessionId !== state.sessionId) {
    return state;
  }
  switch (action.type) {
    case 'snapshot': {
      const { data } = action;
      const revision = resolveCommitRevision(data.revision);
      let next: GalleryWalkSessionState = {
        ...applyStage(state, data.stage, data.revision),
        feedback: mergeFeedbackEntries(state.feedback, normalizeFeedback(data.feedback)),
        reviewees: mergeReviewees(state.reviewees, normalizeReviewees(data.reviewees)),
      };
      if (isNewerCommit(state.reviewersRevision, revision)) {
        next = { ...next, reviewers: normalizeReviewers(data.reviewers), reviewersRevision: revision ?? state.reviewersRevision };
      }
      return applyTitle(next, resolveTitle(data.config), data.revision);
    }
    case 'message': {
      const { message } = action;
      if (message.type === 'stage-changed') {
        return applyStage(state, message.payload?.stage ?? message.stage, message.payload?.revision);
      }
      if (message.type === 'reviewees-updated') {
        return { ...state, reviewees: mergeReviewees(state.reviewees, getMessageReviewees(message)) };
      }
      if (message.type === 'feedback-added') {
        const entry = getMessageFeedbackEntry(message);
        return entry ? { ...state, feedback: insertOrReplaceFeedbackEntry(state.feedback, entry) } : state;
      }
      return state;
    }
    case 'stage':
      return applyStage(state, action.stage, action.revision);
    case 'reviewees':
      return { ...state, reviewees: mergeReviewees(state.reviewees, action.reviewees) };
    case 'server-title':
      return applyTitle(state, action.title, action.revision);
    case 'local-title':
      if (action.sessionId == null) return state;
      return {
        ...state,
        sessionTitle: action.title,
        localTitleEdit: {
          sessionId: action.sessionId,
          version: state.localTitleEdit?.sessionId === action.sessionId ? state.localTitleEdit.version + 1 : 1,
        },
      };
    default:
      return state;
  }
}

const RESYNC_ATTEMPTS = 4;
const RESYNC_RETRY_BASE_MS = 1000;
const SYNC_WARNING = 'Some updates may be missing after a connection drop. Reload the page to catch up.';

/**
 * Whether a result for `requestSessionId` still belongs to the page: only while that
 * session is the one shown. Requests without a session never apply.
 */
export function isCurrentSession(requestSessionId: string | null | undefined, shownSessionId: string | null | undefined): boolean {
  return requestSessionId != null && requestSessionId !== '' && requestSessionId === shownSessionId;
}

/**
 * Whether a successful snapshot may clear the sync warning. The warning means a
 * connection gap may have missed updates; only a snapshot requested at or after the
 * latest socket open (`requestGeneration === latestGeneration`) was read after that gap.
 * An older request can finish late, after a failed resync set the warning, and must
 * not hide it.
 */
export function shouldClearSyncWarning(requestGeneration: number, latestGeneration: number): boolean {
  return requestGeneration === latestGeneration;
}

/**
 * Whether the manager should autosave the title: only for a local edit made in the
 * session now shown. A title set by a snapshot or by a session reset is never saved
 * (saving the reset's empty title could erase the next session's title). An
 * intentional edit to an empty title is still a local edit and is saved.
 */
export function shouldAutosaveTitle(
  sessionId: string | null | undefined,
  localTitleEdit: GalleryWalkLocalTitleEdit | null,
): boolean {
  return sessionId != null && sessionId !== '' && localTitleEdit != null && localTitleEdit.sessionId === sessionId;
}

export default function useGalleryWalkSession(
  sessionId: string | null | undefined,
  options: UseGalleryWalkSessionOptions = {},
): UseGalleryWalkSessionResult {
  const { initialData = null, resyncRetryBaseMs = RESYNC_RETRY_BASE_MS } = options;

  const [state, dispatch] = useReducer(
    galleryWalkSessionReducer,
    null,
    () => createGalleryWalkSessionState(initialData, sessionId ?? null),
  );
  const [isLoading, setIsLoading] = useState<boolean>(!initialData);
  const [error, setErrorState] = useState<string | null>(null);
  const [syncWarning, setSyncWarning] = useState<string | null>(null);
  const [lastMessage, setLastMessage] = useState<GalleryWalkSocketMessage | null>(null);
  const [socketResyncCount, setSocketResyncCount] = useState(0);

  // State belongs to one session: a different session starts from an empty record
  // (merging add-only collections across sessions would mix their stations).
  const sessionIdRef = useRef(sessionId);
  useEffect(() => {
    if (sessionIdRef.current === sessionId) return;
    sessionIdRef.current = sessionId;
    dispatch({ type: 'reset', data: null, sessionId: sessionId ?? null });
    setSyncWarning(null);
    setErrorState(null);
  }, [sessionId]);

  // Like every server-sourced action, an error belongs to the session whose request
  // failed: one reported after a switch to another session is dropped.
  const setError = useCallback((message: string | null) => {
    if (isCurrentSession(sessionId, sessionIdRef.current)) setErrorState(message);
  }, [sessionId]);

  useEffect(() => {
    if (!initialData) return;
    dispatch({ type: 'snapshot', data: initialData, sessionId: sessionIdRef.current ?? null });
    setIsLoading(false);
  }, [initialData]);

  const editSessionTitle = useCallback((title: string) => {
    if (!sessionId) return;
    dispatch({ type: 'local-title', title, sessionId });
  }, [sessionId]);
  // These are called after an awaited request; each captures the session it was
  // created for, so a reply that outlives a session switch is dropped by the reducer.
  const applyStageReply = useCallback((stage: string, revision: unknown) => {
    dispatch({ type: 'stage', stage, revision, sessionId: sessionId ?? null });
  }, [sessionId]);
  const addReviewees = useCallback((reviewees: GalleryWalkReviewees) => {
    dispatch({ type: 'reviewees', reviewees, sessionId: sessionId ?? null });
  }, [sessionId]);
  const applyServerTitle = useCallback((title: string, revision: unknown) => {
    dispatch({ type: 'server-title', title, revision, sessionId: sessionId ?? null });
  }, [sessionId]);

  // Counts possible update gaps: successful socket opens and server `resync` notices.
  // A snapshot request remembers the count when it starts: only one started at or after
  // the latest gap can vouch that nothing from it is missing.
  const socketOpenGenerationRef = useRef(0);

  /** Fetches a session snapshot and applies it through the reducer. Throws on failure. */
  const loadSnapshot = useCallback(async (id: string) => {
    const openGeneration = socketOpenGenerationRef.current;
    const res = await fetch(`/api/gallery-walk/${id}/feedback`);
    if (!res.ok) throw new Error(`Failed to load session data (status ${res.status})`);
    const data = (await res.json()) as GalleryWalkSessionData;
    if (sessionIdRef.current !== id) return;
    // Any snapshot is applied (the reducer orders it), but only one that started after
    // the latest open covers the gap a failed resync warned about.
    dispatch({ type: 'snapshot', data, sessionId: id });
    // Whichever request applies a current-session snapshot first ends loading: a
    // resync can recover while the initial load is still stalled.
    setIsLoading(false);
    if (shouldClearSyncWarning(openGeneration, socketOpenGenerationRef.current)) {
      setSyncWarning(null);
    }
  }, []);

  const refresh = useCallback(async () => {
    if (!sessionId) {
      dispatch({ type: 'reset', data: null, sessionId: null });
      setIsLoading(false);
      return;
    }

    setIsLoading(true);
    setError(null);
    try {
      await loadSnapshot(sessionId);
    } catch (err) {
      setError(resolveErrorMessage(err));
    } finally {
      // A refresh that outlives a session switch must not end the new session's load.
      if (isCurrentSession(sessionId, sessionIdRef.current)) setIsLoading(false);
    }
  }, [sessionId, loadSnapshot, setError]);

  // Broadcasts sent while the socket was not subscribed are not replayed, so on every
  // open re-read the session quietly, retrying with backoff; only a final failure is shown.
  const resyncTokenRef = useRef(0);
  useEffect(() => () => {
    resyncTokenRef.current += 1;
  }, [sessionId]);
  const resyncOnSocketOpen = useCallback(async () => {
    if (!sessionId) return;
    resyncTokenRef.current += 1;
    const token = resyncTokenRef.current;
    for (let attempt = 1; attempt <= RESYNC_ATTEMPTS; attempt += 1) {
      try {
        await loadSnapshot(sessionId);
        if (token === resyncTokenRef.current) setSocketResyncCount((count) => count + 1);
        return;
      } catch (err) {
        if (token !== resyncTokenRef.current) return;
        if (attempt === RESYNC_ATTEMPTS) {
          console.warn('Gallery walk resync after reconnect failed', err);
          setSyncWarning(SYNC_WARNING);
          return;
        }
        await new Promise((resolve) => setTimeout(resolve, resyncRetryBaseMs * 2 ** (attempt - 1)));
        if (token !== resyncTokenRef.current) return;
      }
    }
  }, [sessionId, loadSnapshot, resyncRetryBaseMs]);

  useEffect(() => {
    void refresh();
  }, [refresh]);

  const buildWsUrl = useCallback(() => buildGalleryWalkWsUrl(sessionId), [sessionId]);

  // Starts a new resync generation: snapshots requested before it cannot clear a
  // warning, because the gap it covers may hold updates they did not see.
  const resyncAfterGap = useCallback(() => {
    socketOpenGenerationRef.current += 1;
    void resyncOnSocketOpen();
  }, [resyncOnSocketOpen]);

  const handleWsMessage = useCallback((event: MessageEvent) => {
    const message = parseGalleryWalkSocketMessage(event.data);
    if (!message) return;
    if (message.type === 'resync') {
      // The server's cross-instance subscription just became active: updates published
      // before then (possibly after this socket opened) were not delivered.
      resyncAfterGap();
      return;
    }
    setLastMessage(message);
    dispatch({ type: 'message', message, sessionId: sessionIdRef.current ?? null });
  }, [resyncAfterGap]);

  // Resync on every successful open, the first included: the server does not replay
  // broadcasts, so anything committed between the last snapshot and this subscription
  // (an initial attempt that failed before opening, or the gap before the first open)
  // would otherwise be missed until the next reconnect.
  const handleWsOpen = resyncAfterGap;

  const { connect: connectWs, disconnect: disconnectWs } = useResilientWebSocket({
    buildUrl: buildWsUrl,
    shouldReconnect: Boolean(sessionId),
    onOpen: handleWsOpen,
    onMessage: handleWsMessage,
  });

  useEffect(() => {
    if (!sessionId) return undefined;
    void connectWs();
    return () => disconnectWs();
  }, [sessionId, connectWs, disconnectWs]);

  return {
    stage: state.stage,
    feedback: state.feedback,
    reviewees: state.reviewees,
    reviewers: state.reviewers,
    sessionTitle: state.sessionTitle,
    applyStageReply,
    addReviewees,
    applyServerTitle,
    editSessionTitle,
    localTitleEdit: state.localTitleEdit,
    isLoading,
    error,
    syncWarning,
    setError,
    refresh,
    lastMessage,
    socketResyncCount,
  };
}
