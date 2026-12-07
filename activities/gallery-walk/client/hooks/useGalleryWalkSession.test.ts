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
  resolveGalleryWalkSnapshot,
  shouldApplyStageUpdate,
  type GalleryWalkSocketMessage,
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

void test('resolveGalleryWalkSnapshot replays messages received during the fetch and keeps local title edits', () => {
  const snapshot = {
    stage: 'gallery',
    feedback: [{ id: 'f1', message: 'one' }],
    reviewees: { A1: { name: 'Ada' } },
    reviewers: { R1: { name: 'Rae' } },
    config: { title: 'Server title' },
  };
  const stageReview: GalleryWalkSocketMessage = { type: 'stage-changed', payload: { stage: 'review' } };
  const stageGallery: GalleryWalkSocketMessage = { type: 'stage-changed', payload: { stage: 'gallery' } };
  const newStation: GalleryWalkSocketMessage = { type: 'reviewees-updated', payload: { reviewees: { B2: { name: 'Bo' } } } };
  const knownFeedback: GalleryWalkSocketMessage = { type: 'feedback-added', payload: { feedback: { id: 'f1', message: 'one' } } };
  const newFeedback: GalleryWalkSocketMessage = { type: 'feedback-added', payload: { feedback: { id: 'f2', message: 'two' } } };
  const unknown: GalleryWalkSocketMessage = { type: 'session-ended' };
  const cleanTitle = { current: 'Old local', editedLocally: false };

  const cases: Array<{
    label: string;
    messages: GalleryWalkSocketMessage[];
    title?: { current: string; editedLocally: boolean };
    expected: { stage: string; feedbackIds: string[]; stations: string[]; sessionTitle: string };
  }> = [
    { label: 'no messages: snapshot as-is', messages: [],
      expected: { stage: 'gallery', feedbackIds: ['f1'], stations: ['A1'], sessionTitle: 'Server title' } },
    { label: 'stage change during fetch wins over snapshot stage', messages: [stageReview],
      expected: { stage: 'review', feedbackIds: ['f1'], stations: ['A1'], sessionTitle: 'Server title' } },
    { label: 'messages replay in arrival order', messages: [stageReview, stageGallery],
      expected: { stage: 'gallery', feedbackIds: ['f1'], stations: ['A1'], sessionTitle: 'Server title' } },
    { label: 'new station and feedback are added', messages: [newStation, newFeedback],
      expected: { stage: 'gallery', feedbackIds: ['f2', 'f1'], stations: ['A1', 'B2'], sessionTitle: 'Server title' } },
    { label: 'feedback already in the snapshot is not duplicated', messages: [knownFeedback],
      expected: { stage: 'gallery', feedbackIds: ['f1'], stations: ['A1'], sessionTitle: 'Server title' } },
    { label: 'unrelated messages are ignored', messages: [unknown],
      expected: { stage: 'gallery', feedbackIds: ['f1'], stations: ['A1'], sessionTitle: 'Server title' } },
    { label: 'locally edited title is kept', messages: [], title: { current: 'Typed by manager', editedLocally: true },
      expected: { stage: 'gallery', feedbackIds: ['f1'], stations: ['A1'], sessionTitle: 'Typed by manager' } },
    { label: 'locally edited empty title is kept', messages: [], title: { current: '', editedLocally: true },
      expected: { stage: 'gallery', feedbackIds: ['f1'], stations: ['A1'], sessionTitle: '' } },
  ];

  for (const { label, messages, title, expected } of cases) {
    const resolved = resolveGalleryWalkSnapshot(snapshot, messages, title ?? cleanTitle);
    assert.equal(resolved.stage, expected.stage, label);
    assert.deepEqual(resolved.feedback.map((entry) => entry.id), expected.feedbackIds, label);
    assert.deepEqual(Object.keys(resolved.reviewees).sort(), expected.stations, label);
    assert.equal(resolved.sessionTitle, expected.sessionTitle, label);
    assert.deepEqual(resolved.reviewers, { R1: { name: 'Rae' } }, label);
  }

  const malformed = resolveGalleryWalkSnapshot({}, [], cleanTitle);
  assert.equal(malformed.stage, 'gallery', 'missing snapshot fields default');
  assert.deepEqual(malformed.feedback, []);
  assert.deepEqual(malformed.reviewees, {});
});

void test('shouldApplyStageUpdate orders stage updates by commit revision', () => {
  const cases: Array<[number | null, number | null, boolean, string]> = [
    [5, 6, true, 'newer commit applies'],
    [5, 5, false, 'same commit is already shown'],
    [5, 4, false, 'older (delayed) broadcast is ignored'],
    [0, 1, true, 'first write after creation applies'],
    [0, 0, false, 'revision zero is a real revision'],
    [null, 3, true, 'nothing shown with a revision yet'],
    [3, null, true, 'update without a revision cannot be ordered, so it applies'],
    [null, null, true, 'neither side has a revision'],
  ];
  for (const [current, incoming, expected, label] of cases) {
    assert.equal(shouldApplyStageUpdate(current, incoming), expected, label);
  }
});

void test('resolveGalleryWalkSnapshot ignores a buffered stage change older than the snapshot', () => {
  const snapshot = { stage: 'review', revision: 7, feedback: [], reviewees: {}, reviewers: {}, config: {} };
  const title = { current: '', editedLocally: false };
  const delayed: GalleryWalkSocketMessage = { type: 'stage-changed', payload: { stage: 'gallery', revision: 6 } };
  const same: GalleryWalkSocketMessage = { type: 'stage-changed', payload: { stage: 'review', revision: 7 } };
  const newer: GalleryWalkSocketMessage = { type: 'stage-changed', payload: { stage: 'gallery', revision: 9 } };

  assert.equal(resolveGalleryWalkSnapshot(snapshot, [delayed], title).stage, 'review', 'older broadcast ignored');
  assert.equal(resolveGalleryWalkSnapshot(snapshot, [same], title).stageRevision, 7, 'same commit keeps revision');
  const afterNewer = resolveGalleryWalkSnapshot(snapshot, [delayed, newer], title);
  assert.equal(afterNewer.stage, 'gallery', 'newer broadcast applies');
  assert.equal(afterNewer.stageRevision, 9);
  assert.equal(resolveGalleryWalkSnapshot(snapshot, [newer, delayed], title).stage, 'gallery', 'older after newer stays ignored');
});
