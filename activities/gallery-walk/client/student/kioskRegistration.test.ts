import test from 'node:test';
import assert from 'node:assert/strict';
import { resolveStoredRevieweeDecision, type StoredRevieweeCheck } from './kioskRegistration.js';

void test('resolveStoredRevieweeDecision clears only on an authoritative missing-station answer', () => {
  const cases: Array<{ label: string; check: StoredRevieweeCheck; expected: 'keep' | 'clear' }> = [
    // ordinary
    { label: 'station exists', check: { status: 200, body: { reviewee: { name: 'Ada' }, feedback: [] } }, expected: 'keep' },
    { label: 'station missing', check: { status: 200, body: { reviewee: null, feedback: [] } }, expected: 'clear' },
    // boundary / failure
    { label: 'network failure', check: { status: null }, expected: 'keep' },
    { label: 'server error', check: { status: 500, body: { error: 'boom' } }, expected: 'keep' },
    { label: 'session missing', check: { status: 404, body: { error: 'invalid session' } }, expected: 'keep' },
    // missing / malformed
    { label: 'no body', check: { status: 200 }, expected: 'keep' },
    { label: 'array body', check: { status: 200, body: [] }, expected: 'keep' },
    { label: 'reviewee key absent', check: { status: 200, body: { feedback: [] } }, expected: 'keep' },
    { label: 'reviewee undefined-ish', check: { status: 200, body: { reviewee: 0 } }, expected: 'keep' },
    // conflicting
    { label: 'error status with null reviewee', check: { status: 503, body: { reviewee: null } }, expected: 'keep' },
  ];

  for (const { label, check, expected } of cases) {
    assert.equal(resolveStoredRevieweeDecision(check), expected, label);
  }
});
