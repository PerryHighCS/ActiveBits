import assert from 'node:assert/strict'
import test from 'node:test'
import {
  REVEAL_SYNC_PROTOCOL_VERSION,
  assessRevealSyncProtocolCompatibility,
  supportsInstructorPositionSync,
} from './revealSyncProtocol.js'

void test('assessRevealSyncProtocolCompatibility accepts matching major versions', () => {
  const result = assessRevealSyncProtocolCompatibility(REVEAL_SYNC_PROTOCOL_VERSION)

  assert.equal(result.compatible, true)
  assert.equal(result.reason, 'compatible')
})

void test('assessRevealSyncProtocolCompatibility accepts same major with different minor and patch', () => {
  const result = assessRevealSyncProtocolCompatibility('2.7.19')

  assert.equal(result.compatible, true)
  assert.equal(result.reason, 'compatible')
})

void test('assessRevealSyncProtocolCompatibility rejects missing version values', () => {
  const result = assessRevealSyncProtocolCompatibility(undefined)

  assert.equal(result.compatible, false)
  assert.equal(result.reason, 'missing-version')
})

void test('assessRevealSyncProtocolCompatibility rejects invalid semver strings', () => {
  const result = assessRevealSyncProtocolCompatibility('v2')

  assert.equal(result.compatible, false)
  assert.equal(result.reason, 'invalid-version')
})

void test('assessRevealSyncProtocolCompatibility rejects major mismatches', () => {
  const result = assessRevealSyncProtocolCompatibility('3.0.0')

  assert.equal(result.compatible, false)
  assert.equal(result.reason, 'major-mismatch')
})

void test('supportsInstructorPositionSync decision table', () => {
  const cases: Array<[unknown, boolean, string]> = [
    ['2.2.0', true, 'first supporting version'],
    ['2.2.7', true, 'later patch'],
    ['2.10.0', true, 'two-digit minor compares numerically'],
    ['2.2', true, 'major.minor only'],
    ['2.2.0-beta.1', true, 'prerelease suffix'],
    [' 2.3.1 ', true, 'surrounding whitespace'],
    ['2.1.9', false, 'older minor'],
    ['2.0.0', false, 'older runtime'],
    ['1.9.0', false, 'older major'],
    ['3.0.0', false, 'unsupported major'],
    ['', false, 'empty'],
    ['latest', false, 'not a version'],
    [null, false, 'missing'],
    [220, false, 'not a string'],
  ]
  for (const [version, expected, name] of cases) {
    assert.equal(supportsInstructorPositionSync(version), expected, name)
  }
})
