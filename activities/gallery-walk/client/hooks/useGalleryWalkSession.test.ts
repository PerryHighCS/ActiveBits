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
