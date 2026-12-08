import test from 'node:test';
import assert from 'node:assert/strict';
import {
  buildGalleryWalkWsUrl,
  parseGalleryWalkSocketMessage,
  getMessageStage,
  getMessageReviewees,
  getMessageFeedbackEntry,
  insertOrReplaceFeedbackEntry,
  mergeReviewees,
  isNewerCommit,
  mergeFeedbackEntries,
  createGalleryWalkSessionState,
  galleryWalkSessionReducer,
  shouldAutosaveTitle,
  shouldClearSyncWarning,
  isCurrentSession,
  type GalleryWalkSessionAction,
  type GalleryWalkSessionState,
  type GalleryWalkFeedbackEntry,
} from './useGalleryWalkSession.js';

void test('buildGalleryWalkWsUrl derives protocol from location', () => {
  const secure = buildGalleryWalkWsUrl('abc123', { protocol: 'https:', host: 'example.com' });
  const insecure = buildGalleryWalkWsUrl('abc123', { protocol: 'http:', host: 'localhost:3000' });

  assert.equal(secure, 'wss://example.com/ws/gallery-walk?sessionId=abc123');
  assert.equal(insecure, 'ws://localhost:3000/ws/gallery-walk?sessionId=abc123');
  assert.equal(buildGalleryWalkWsUrl(null, { protocol: 'https:', host: 'example.com' }), null);
});

void test('parseGalleryWalkSocketMessage parses valid JSON objects only', () => {
  const parsed = parseGalleryWalkSocketMessage('{"type":"stage-changed","payload":{"stage":"review"}}');

  assert.equal(parsed?.type, 'stage-changed');
  assert.equal(getMessageStage(parsed ?? {}), 'review');
  assert.equal(parseGalleryWalkSocketMessage('not json'), null);
  assert.equal(parseGalleryWalkSocketMessage('"string"'), null);
});

void test('message helpers safely normalize reviewees and feedback entries', () => {
  const revieweesMessage = parseGalleryWalkSocketMessage(
    '{"type":"reviewees-updated","payload":{"reviewees":{"R1":{"name":"Ada"}}}}',
  );
  const emptyRevieweesMessage = parseGalleryWalkSocketMessage(
    '{"type":"reviewees-updated","payload":{"reviewees":null}}',
  );

  assert.deepEqual(getMessageReviewees(revieweesMessage ?? {}), { R1: { name: 'Ada' } });
  assert.deepEqual(getMessageReviewees(emptyRevieweesMessage ?? {}), {});

  const entryMessage = parseGalleryWalkSocketMessage(
    '{"type":"feedback-added","payload":{"feedback":{"id":"1","message":"Nice work"}}}',
  );
  const entry = getMessageFeedbackEntry(entryMessage ?? {});

  assert.equal(entry?.id, '1');
  assert.equal(getMessageFeedbackEntry({ type: 'feedback-added', payload: { feedback: 'invalid' } }), null);
});

void test('insertOrReplaceFeedbackEntry prepends and deduplicates by id', () => {
  const existing: GalleryWalkFeedbackEntry[] = [
    { id: '1', message: 'old' },
    { id: '2', message: 'two' },
  ];

  const updated = insertOrReplaceFeedbackEntry(existing, { id: '1', message: 'new' });

  assert.deepEqual(updated.map((item) => item.id), ['1', '2']);
  assert.equal(updated[0]?.message, 'new');
});

void test('insertOrReplaceFeedbackEntry prepends entries without non-empty ids without deduping undefined ids', () => {
  const existing: GalleryWalkFeedbackEntry[] = [
    { id: undefined, message: 'older undefined id' },
    { id: '2', message: 'two' },
  ];

  const updatedWithUndefinedId = insertOrReplaceFeedbackEntry(existing, { id: undefined, message: 'new undefined id' });
  assert.equal(updatedWithUndefinedId.length, 3);
  assert.equal(updatedWithUndefinedId[0]?.message, 'new undefined id');
  assert.equal(updatedWithUndefinedId[1]?.message, 'older undefined id');

  const updatedWithBlankId = insertOrReplaceFeedbackEntry(existing, { id: '   ', message: 'blank id' });
  assert.equal(updatedWithBlankId.length, 3);
  assert.equal(updatedWithBlankId[0]?.message, 'blank id');
  assert.equal(updatedWithBlankId[1]?.message, 'older undefined id');
});

void test('mergeReviewees keeps stations a stale broadcast does not mention', () => {
  const afterOwnRegistration = { A1: { name: 'Ada' }, B2: { name: 'Bo' } };
  const staleBroadcast = { A1: { name: 'Ada' } };
  const newerBroadcast = { A1: { name: 'Ada' }, B2: { name: 'Bo' }, C3: { name: 'Cy' } };

  assert.deepEqual(mergeReviewees(afterOwnRegistration, staleBroadcast), afterOwnRegistration);
  assert.deepEqual(mergeReviewees(afterOwnRegistration, newerBroadcast), newerBroadcast);
  assert.deepEqual(mergeReviewees({}, {}), {});
});

void test('isNewerCommit orders updates by commit revision', () => {
  const cases: Array<[number | null, number | null, boolean, string]> = [
    [5, 6, true, 'newer commit applies'],
    [5, 5, false, 'same commit is already shown'],
    [5, 4, false, 'older (delayed) update is ignored'],
    [0, 1, true, 'first write after creation applies'],
    [0, 0, false, 'revision zero is a real revision'],
    [null, 3, true, 'nothing shown with a revision yet'],
    [3, null, true, 'update without a revision cannot be ordered, so it applies'],
    [null, null, true, 'neither side has a revision'],
  ];
  for (const [current, incoming, expected, label] of cases) {
    assert.equal(isNewerCommit(current, incoming), expected, label);
  }
});

void test('mergeFeedbackEntries never drops an entry already shown', () => {
  const f1 = { id: 'f1', message: 'one' };
  const f2 = { id: 'f2', message: 'two' };
  const f2Edited = { id: 'f2', message: 'two (server copy)' };
  const f3 = { id: 'f3', message: 'three' };

  assert.deepEqual(mergeFeedbackEntries([f2, f1], [f1, f2, f3]).map((e) => e.id), ['f1', 'f2', 'f3'], 'superset replaces');
  assert.deepEqual(mergeFeedbackEntries([f3, f1], []).map((e) => e.id), ['f3', 'f1'], 'empty (older) response keeps all');
  assert.deepEqual(mergeFeedbackEntries([f3], [f1]).map((e) => e.id), ['f3', 'f1'], 'newer live entry stays in front');
  assert.equal(mergeFeedbackEntries([f2], [f2Edited])[0]?.message, 'two (server copy)', 'same id takes the server copy');
  assert.deepEqual(mergeFeedbackEntries([], []), []);
});

void test('galleryWalkSessionReducer applies every source with one ordering rule', () => {
  const base = (): GalleryWalkSessionState => galleryWalkSessionReducer(createGalleryWalkSessionState(null, 'S1'), {
    sessionId: 'S1',
    type: 'snapshot',
    data: {
      stage: 'review',
      revision: 7,
      feedback: [{ id: 'f1', message: 'one' }],
      reviewees: { A1: { name: 'Ada' } },
      reviewers: { R1: { name: 'Rae' } },
      config: { title: 'Server title' },
    },
  });
  const run = (...actions: GalleryWalkSessionAction[]) => actions.reduce(galleryWalkSessionReducer, base());
  const stageMessage = (stage: string, revision?: number): GalleryWalkSessionAction => ({
    sessionId: 'S1',
    type: 'message',
    message: { type: 'stage-changed', payload: revision == null ? { stage } : { stage, revision } },
  });

  const cases: Array<{ label: string; state: GalleryWalkSessionState; expect: Partial<{
    stage: string; feedbackIds: string[]; stations: string[]; reviewers: string[]; title: string;
  }> }> = [
    // ordinary
    { label: 'newer stage broadcast applies', state: run(stageMessage('gallery', 9)), expect: { stage: 'gallery' } },
    { label: 'newer stage reply applies', state: run({ sessionId: 'S1', type: 'stage', stage: 'gallery', revision: 8 }), expect: { stage: 'gallery' } },
    { label: 'new station merges', state: run({ sessionId: 'S1', type: 'message', message: { type: 'reviewees-updated', payload: { reviewees: { B2: { name: 'Bo' } } } } }),
      expect: { stations: ['A1', 'B2'] } },
    { label: 'new feedback is added in front', state: run({ sessionId: 'S1', type: 'message', message: { type: 'feedback-added', payload: { feedback: { id: 'f2', message: 'two' } } } }),
      expect: { feedbackIds: ['f2', 'f1'] } },
    { label: 'registration reply adds its station', state: run({ sessionId: 'S1', type: 'reviewees', reviewees: { C3: { name: 'Cy' } } }),
      expect: { stations: ['A1', 'C3'] } },
    // boundary: same and older revisions
    { label: 'same-revision stage broadcast keeps state', state: run(stageMessage('gallery', 7)), expect: { stage: 'review' } },
    { label: 'delayed older stage broadcast is ignored', state: run(stageMessage('gallery', 6)), expect: { stage: 'review' } },
    { label: 'late older stage reply cannot undo a newer broadcast',
      state: run(stageMessage('gallery', 9), { sessionId: 'S1', type: 'stage', stage: 'review', revision: 8 }), expect: { stage: 'gallery' } },
    { label: 'older snapshot after a newer one keeps newer values but merges collections',
      state: run({ sessionId: 'S1', type: 'snapshot', data: { stage: 'gallery', revision: 5, feedback: [{ id: 'f0', message: 'zero' }],
        reviewees: { Z9: { name: 'Zed' } }, reviewers: {}, config: { title: 'Old title' } } }),
      expect: { stage: 'review', title: 'Server title', reviewers: ['R1'], stations: ['A1', 'Z9'], feedbackIds: ['f1', 'f0'] } },
    { label: 'older empty snapshot cannot remove stations or notes',
      state: run({ sessionId: 'S1', type: 'snapshot', data: { stage: 'review', revision: 3, feedback: [], reviewees: {} } }),
      expect: { stations: ['A1'], feedbackIds: ['f1'] } },
    { label: 'newer snapshot replaces reviewers and title',
      state: run({ sessionId: 'S1', type: 'snapshot', data: { stage: 'review', revision: 10, reviewers: { R2: { name: 'Ro' } }, config: { title: 'New title' } } }),
      expect: { reviewers: ['R2'], title: 'New title' } },
    // missing revision
    { label: 'stage broadcast without a revision applies', state: run(stageMessage('gallery')), expect: { stage: 'gallery' } },
    // title conflicts
    { label: 'server title older than shown is ignored', state: run({ sessionId: 'S1', type: 'server-title', title: 'Old', revision: 6 }), expect: { title: 'Server title' } },
    { label: 'server title newer than shown applies', state: run({ sessionId: 'S1', type: 'server-title', title: 'Renamed', revision: 8 }), expect: { title: 'Renamed' } },
    { label: 'local edit wins over a newer snapshot title',
      state: run({ sessionId: 'S1', type: 'local-title', title: 'Typed' }, { sessionId: 'S1', type: 'snapshot', data: { revision: 20, config: { title: 'Server' } } }),
      expect: { title: 'Typed' } },
    { label: 'local edit wins over a newer server title',
      state: run({ sessionId: 'S1', type: 'local-title', title: '' }, { sessionId: 'S1', type: 'server-title', title: 'Server', revision: 20 }), expect: { title: '' } },
    // reset
    { label: 'reset starts an empty record', state: run({ sessionId: 'S1', type: 'reset', data: null }),
      expect: { stage: 'gallery', stations: [], feedbackIds: [], reviewers: [], title: '' } },
  ];

  for (const { label, state, expect } of cases) {
    if (expect.stage != null) assert.equal(state.stage, expect.stage, label);
    if (expect.feedbackIds) assert.deepEqual(state.feedback.map((entry) => entry.id), expect.feedbackIds, label);
    if (expect.stations) assert.deepEqual(Object.keys(state.reviewees).sort(), expect.stations, label);
    if (expect.reviewers) assert.deepEqual(Object.keys(state.reviewers).sort(), expect.reviewers, label);
    if (expect.title != null) assert.equal(state.sessionTitle, expect.title, label);
  }

  const reset = galleryWalkSessionReducer(run({ sessionId: 'S1', type: 'local-title', title: 'Typed' }), { sessionId: 'S1', type: 'reset', data: null });
  assert.equal(reset.localTitleEdit, null, 'reset clears the local edit');
  assert.equal(reset.stageRevision, null, 'reset clears revisions');
});

void test('local title edits record their session and count versions', () => {
  const edit = (state: GalleryWalkSessionState, title: string, sessionId: string) =>
    galleryWalkSessionReducer(state, { type: 'local-title', title, sessionId });
  const first = edit(createGalleryWalkSessionState(null, 'S1'), 'One', 'S1');
  assert.deepEqual(first.localTitleEdit, { sessionId: 'S1', version: 1 });
  const second = edit(first, 'Two', 'S1');
  assert.deepEqual(second.localTitleEdit, { sessionId: 'S1', version: 2 });
  const empty = edit(second, '', 'S1');
  assert.equal(empty.sessionTitle, '', 'an intentional empty title is a real edit');
  assert.deepEqual(empty.localTitleEdit, { sessionId: 'S1', version: 3 });
  assert.equal(edit(empty, 'Other', 'S2'), empty, 'an edit dispatched for another session is ignored');
});

void test('shouldAutosaveTitle saves only a local edit made in the shown session', () => {
  const cases: Array<[string | null | undefined, { sessionId: string; version: number } | null, boolean, string]> = [
    ['S1', { sessionId: 'S1', version: 1 }, true, 'local edit in this session'],
    ['S1', { sessionId: 'S1', version: 7 }, true, 'later edit in this session'],
    ['S1', null, false, 'title from a snapshot or reset (no local edit)'],
    ['S2', { sessionId: 'S1', version: 2 }, false, 'edit from the previous session during a switch'],
    [null, { sessionId: 'S1', version: 1 }, false, 'no session'],
    [undefined, null, false, 'no session and no edit'],
    ['', { sessionId: '', version: 1 }, false, 'empty session id'],
  ];
  for (const [sessionId, edit, expected, label] of cases) {
    assert.equal(shouldAutosaveTitle(sessionId, edit), expected, label);
  }
});

void test('isCurrentSession applies a result only to the session it was requested for', () => {
  const cases: Array<[string | null | undefined, string | null | undefined, boolean, string]> = [
    ['S1', 'S1', true, 'same session'],
    ['S1', 'S2', false, 'the page switched sessions'],
    ['S1', null, false, 'the page left the session'],
    [null, null, false, 'request without a session'],
    [undefined, undefined, false, 'missing on both sides'],
    ['', '', false, 'empty session id'],
  ];
  for (const [requested, shown, expected, label] of cases) {
    assert.equal(isCurrentSession(requested, shown), expected, label);
  }
});

void test('shouldClearSyncWarning trusts only a snapshot requested since the latest socket open', () => {
  const cases: Array<[number, number, boolean, string]> = [
    [0, 0, true, 'initial load, socket never opened'],
    [3, 3, true, 'requested after the latest open'],
    [2, 3, false, 'requested before a reconnect whose resync may have failed'],
    [0, 5, false, 'requested long before several reconnects'],
  ];
  for (const [requested, latest, expected, label] of cases) {
    assert.equal(shouldClearSyncWarning(requested, latest), expected, label);
  }
});

void test('galleryWalkSessionReducer drops actions from a session other than the shown one', () => {
  const s1 = galleryWalkSessionReducer(createGalleryWalkSessionState(null, 'S1'), {
    sessionId: 'S1', type: 'snapshot', data: { stage: 'gallery', revision: 3, config: { title: 'Alpha' } },
  });

  // The page switches to S2; a late S1 stage reply at a high revision arrives first.
  const s2 = galleryWalkSessionReducer(s1, { sessionId: 'S2', type: 'reset', data: null });
  assert.equal(s2.sessionId, 'S2');
  const afterLateReply = galleryWalkSessionReducer(s2, { sessionId: 'S1', type: 'stage', stage: 'review', revision: 100 });
  assert.equal(afterLateReply, s2, 'S1 reply is ignored');

  // S2's own snapshot at a low revision still applies, and later S2 updates order against it.
  const loaded = galleryWalkSessionReducer(afterLateReply, {
    sessionId: 'S2', type: 'snapshot', data: { stage: 'gallery', revision: 2, config: { title: 'Beta' } },
  });
  assert.equal(loaded.stage, 'gallery');
  assert.equal(loaded.stageRevision, 2);
  assert.equal(loaded.sessionTitle, 'Beta');
  const reviewed = galleryWalkSessionReducer(loaded, { sessionId: 'S2', type: 'stage', stage: 'review', revision: 4 });
  assert.equal(reviewed.stage, 'review');

  for (const action of [
    { sessionId: 'S1', type: 'message', message: { type: 'reviewees-updated', payload: { reviewees: { X: { name: 'X' } } } } },
    { sessionId: 'S1', type: 'reviewees', reviewees: { X: { name: 'X' } } },
    { sessionId: 'S1', type: 'server-title', title: 'Alpha', revision: 50 },
    { sessionId: 'S1', type: 'snapshot', data: { stage: 'review', revision: 60, feedback: [{ id: 'f9' }] } },
    { sessionId: null, type: 'stage', stage: 'review', revision: 70 },
  ] as GalleryWalkSessionAction[]) {
    assert.equal(galleryWalkSessionReducer(loaded, action), loaded, `${action.type} from ${String(action.sessionId)} is ignored`);
  }
});
