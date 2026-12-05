import assert from 'node:assert/strict'
import test from 'node:test'
import {
  REVEAL_SYNC_PROTOCOL_VERSION,
  assessRevealSyncProtocolCompatibility,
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

void test('assessRevealSyncProtocolCompatibility decision table', () => {
  const cases: Array<[unknown, string, string]> = [
    ['2.2.0', 'compatible', 'minimum supported version'],
    ['2.2.7', 'compatible', 'later patch'],
    ['2.10.0', 'compatible', 'two-digit minor compares numerically'],
    ['2.2', 'compatible', 'major.minor only'],
    ['2.2.0-beta.1', 'compatible', 'prerelease suffix'],
    [' 2.3.1 ', 'compatible', 'surrounding whitespace'],
    ['2.1.9', 'below-minimum-version', 'runtime without syncInstructorPosition'],
    ['2.0.0', 'below-minimum-version', 'older runtime'],
    ['1.9.0', 'major-mismatch', 'older major'],
    ['3.0.0', 'major-mismatch', 'newer major'],
    ['', 'invalid-version', 'empty'],
    ['latest', 'invalid-version', 'not a version'],
    ['2', 'invalid-version', 'major only'],
    [null, 'missing-version', 'missing'],
    [220, 'missing-version', 'not a string'],
  ]
  for (const [version, reason, name] of cases) {
    const result = assessRevealSyncProtocolCompatibility(version)
    assert.equal(result.reason, reason, name)
    assert.equal(result.compatible, reason === 'compatible', name)
  }
})
