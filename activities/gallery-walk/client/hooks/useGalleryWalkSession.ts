import { useResilientWebSocket } from '@src/hooks/useResilientWebSocket';
import { useCallback, useEffect, useRef, useState, type Dispatch, type SetStateAction } from 'react';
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

interface GalleryWalkSessionData {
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
  setStage: Dispatch<SetStateAction<GalleryWalkStage>>;
  feedback: GalleryWalkFeedbackEntry[];
  setFeedback: Dispatch<SetStateAction<GalleryWalkFeedbackEntry[]>>;
  reviewees: GalleryWalkReviewees;
  setReviewees: Dispatch<SetStateAction<GalleryWalkReviewees>>;
  reviewers: GalleryWalkReviewers;
  setReviewers: Dispatch<SetStateAction<GalleryWalkReviewers>>;
  sessionTitle: string;
  /** Sets the title from server data (for example a per-reviewee fetch). */
  setSessionTitle: Dispatch<SetStateAction<string>>;
  /** Sets the title from a local edit; snapshots will no longer overwrite it. */
  editSessionTitle: (title: string) => void;
  isLoading: boolean;
  error: string | null;
  setError: Dispatch<SetStateAction<string | null>>;
  refresh: () => Promise<void>;
  lastMessage: GalleryWalkSocketMessage | null;
  /**
   * Increments after each successful resync following a websocket reconnect. Views
   * holding data the hook does not own (the kiosk's per-station feedback) refetch on
   * change, since messages sent while the socket was down are not replayed.
   */
  reconnectResyncCount: number;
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
 * Applies a `reviewees-updated` broadcast. Stations are only ever added (there is no
 * removal route), so a broadcast is merged rather than replacing the list: broadcasts
 * can arrive out of order across server instances, and a stale one must not drop
 * stations that a newer reply or broadcast already delivered.
 */
export function mergeReviewees(
  previous: GalleryWalkReviewees,
  incoming: GalleryWalkReviewees,
): GalleryWalkReviewees {
  return { ...previous, ...incoming };
}

/** A commit revision from a snapshot or broadcast, or null when absent/invalid. */
export function resolveCommitRevision(value: unknown): number | null {
  return typeof value === 'number' && Number.isFinite(value) && value >= 0 ? value : null;
}

/**
 * Whether a stage update with `incoming` revision may replace a stage shown at
 * `current`. Revisions are session commit revisions (every Gallery Walk write advances
 * them), so an update at or below the shown revision is already reflected or older: a
 * delayed broadcast must not undo a newer snapshot. Without a revision on either side
 * there is nothing to order by, so the update applies.
 */
export function shouldApplyStageUpdate(current: number | null, incoming: number | null): boolean {
  if (current == null || incoming == null) return true;
  return incoming > current;
}

/** The parts of hook state that socket messages update. */
export interface GalleryWalkLiveState {
  stage: GalleryWalkStage;
  /** Commit revision of the shown stage, or null when unknown. */
  stageRevision: number | null;
  feedback: GalleryWalkFeedbackEntry[];
  reviewees: GalleryWalkReviewees;
}

/**
 * Applies one socket message to live state: used to replay messages that arrived
 * while a snapshot GET was in flight. The live socket handler applies the same
 * per-field rules (getMessageStage, mergeReviewees, insertOrReplaceFeedbackEntry). Every update is idempotent (stage is
 * set, stations merge, feedback is replaced by id), so replaying a message the
 * snapshot already contains is harmless.
 */
export function applyGalleryWalkSocketMessage(
  state: GalleryWalkLiveState,
  message: GalleryWalkSocketMessage,
): GalleryWalkLiveState {
  if (message.type === 'stage-changed') {
    const incoming = resolveCommitRevision(message.payload?.revision);
    if (!shouldApplyStageUpdate(state.stageRevision, incoming)) return state;
    return { ...state, stage: getMessageStage(message), stageRevision: incoming ?? state.stageRevision };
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

/**
 * Resolves a session snapshot against the socket messages received while it was being
 * fetched: they are replayed on top of it in arrival order. A buffered stage change
 * applies only if its revision is newer than the snapshot's, since a delayed broadcast
 * can predate the snapshot. A title edited locally on this page wins over the snapshot's title (only the
 * manager changes the title and the server never broadcasts it, so the local value is
 * the newer one; replacing it would make the manager's autosave post the old title).
 */
export function resolveGalleryWalkSnapshot(
  snapshot: GalleryWalkSessionData,
  messagesDuringFetch: readonly GalleryWalkSocketMessage[],
  title: { current: string; editedLocally: boolean },
): GalleryWalkLiveState & { reviewers: GalleryWalkReviewers; sessionTitle: string } {
  let live: GalleryWalkLiveState = {
    stage: resolveStage(snapshot.stage),
    stageRevision: resolveCommitRevision(snapshot.revision),
    feedback: normalizeFeedback(snapshot.feedback),
    reviewees: normalizeReviewees(snapshot.reviewees),
  };
  for (const message of messagesDuringFetch) {
    live = applyGalleryWalkSocketMessage(live, message);
  }
  return {
    ...live,
    reviewers: normalizeReviewers(snapshot.reviewers),
    sessionTitle: title.editedLocally ? title.current : resolveTitle(snapshot.config),
  };
}

export default function useGalleryWalkSession(
  sessionId: string | null | undefined,
  options: UseGalleryWalkSessionOptions = {},
): UseGalleryWalkSessionResult {
  const { initialData = null } = options;

  const [stage, setStage] = useState<GalleryWalkStage>(resolveStage(initialData?.stage));
  const [feedback, setFeedback] = useState<GalleryWalkFeedbackEntry[]>(
    normalizeFeedback(initialData?.feedback),
  );
  const [reviewees, setReviewees] = useState<GalleryWalkReviewees>(
    normalizeReviewees(initialData?.reviewees),
  );
  const [reviewers, setReviewers] = useState<GalleryWalkReviewers>(
    normalizeReviewers(initialData?.reviewers),
  );
  const [sessionTitle, setSessionTitle] = useState<string>(resolveTitle(initialData?.config));
  const [isLoading, setIsLoading] = useState<boolean>(!initialData);
  const [error, setError] = useState<string | null>(null);
  const [lastMessage, setLastMessage] = useState<GalleryWalkSocketMessage | null>(null);
  const [reconnectResyncCount, setReconnectResyncCount] = useState(0);

  useEffect(() => {
    if (!initialData) return;
    setStage(resolveStage(initialData.stage));
    setFeedback(normalizeFeedback(initialData.feedback));
    setReviewees(normalizeReviewees(initialData.reviewees));
    setReviewers(normalizeReviewers(initialData.reviewers));
    setSessionTitle(resolveTitle(initialData.config));
    setIsLoading(false);
  }, [initialData]);

  const titleRef = useRef(sessionTitle);
  titleRef.current = sessionTitle;
  const titleEditedLocallyRef = useRef(false);
  // Messages received while a snapshot GET is in flight; null when none is.
  const snapshotBufferRef = useRef<GalleryWalkSocketMessage[] | null>(null);
  const snapshotSeqRef = useRef(0);
  const stageRevisionRef = useRef<number | null>(null);

  useEffect(() => {
    titleEditedLocallyRef.current = false;
    stageRevisionRef.current = null;
  }, [sessionId]);

  const editSessionTitle = useCallback((title: string) => {
    titleEditedLocallyRef.current = true;
    setSessionTitle(title);
  }, []);

  /**
   * Fetches the session snapshot and applies it with the socket messages that arrived
   * meanwhile replayed on top. Only the newest of overlapping fetches is applied.
   * Throws on failure.
   */
  const loadSnapshot = useCallback(async (id: string) => {
    snapshotSeqRef.current += 1;
    const seq = snapshotSeqRef.current;
    snapshotBufferRef.current = [];
    try {
      const res = await fetch(`/api/gallery-walk/${id}/feedback`);
      if (!res.ok) throw new Error(`Failed to load session data (status ${res.status})`);
      const data = (await res.json()) as GalleryWalkSessionData;
      if (seq !== snapshotSeqRef.current) return;
      const resolved = resolveGalleryWalkSnapshot(data, snapshotBufferRef.current ?? [], {
        current: titleRef.current,
        editedLocally: titleEditedLocallyRef.current,
      });
      stageRevisionRef.current = resolved.stageRevision;
      setStage(resolved.stage);
      setFeedback(resolved.feedback);
      setReviewees(resolved.reviewees);
      setReviewers(resolved.reviewers);
      setSessionTitle(resolved.sessionTitle);
    } finally {
      if (seq === snapshotSeqRef.current) snapshotBufferRef.current = null;
    }
  }, []);

  const refresh = useCallback(async () => {
    if (!sessionId) {
      setStage(DEFAULT_STAGE);
      setFeedback([]);
      setReviewees({});
      setReviewers({});
      setSessionTitle('');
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
      setIsLoading(false);
    }
  }, [sessionId, loadSnapshot]);

  // Broadcasts sent while the socket was down are not replayed, so after a
  // reconnect re-read the session quietly (no loading/error flicker).
  const resyncAfterReconnect = useCallback(async () => {
    if (!sessionId) return;
    try {
      await loadSnapshot(sessionId);
      setReconnectResyncCount((count) => count + 1);
    } catch (err) {
      console.warn('Gallery walk resync after reconnect failed', err);
    }
  }, [sessionId, loadSnapshot]);

  useEffect(() => {
    void refresh();
  }, [refresh]);

  const buildWsUrl = useCallback(() => buildGalleryWalkWsUrl(sessionId), [sessionId]);

  const handleWsMessage = useCallback((event: MessageEvent) => {
    const message = parseGalleryWalkSocketMessage(event.data);
    if (!message) return;

    setLastMessage(message);
    snapshotBufferRef.current?.push(message);
    // Same per-field rules as applyGalleryWalkSocketMessage, applied to split state.
    if (message.type === 'stage-changed') {
      const incoming = resolveCommitRevision(message.payload?.revision);
      if (shouldApplyStageUpdate(stageRevisionRef.current, incoming)) {
        stageRevisionRef.current = incoming ?? stageRevisionRef.current;
        setStage(getMessageStage(message));
      }
    } else if (message.type === 'reviewees-updated') {
      setReviewees((prev) => mergeReviewees(prev, getMessageReviewees(message)));
    } else if (message.type === 'feedback-added') {
      const entry = getMessageFeedbackEntry(message);
      if (entry) setFeedback((prev) => insertOrReplaceFeedbackEntry(prev, entry));
    }
  }, []);

  const hasOpenedRef = useRef(false);
  useEffect(() => {
    hasOpenedRef.current = false;
  }, [sessionId]);
  const handleWsOpen = useCallback(() => {
    if (hasOpenedRef.current) {
      void resyncAfterReconnect();
    }
    hasOpenedRef.current = true;
  }, [resyncAfterReconnect]);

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
    stage,
    setStage,
    feedback,
    setFeedback,
    reviewees,
    setReviewees,
    reviewers,
    setReviewers,
    sessionTitle,
    setSessionTitle,
    editSessionTitle,
    isLoading,
    error,
    setError,
    refresh,
    lastMessage,
    reconnectResyncCount,
  };
}
