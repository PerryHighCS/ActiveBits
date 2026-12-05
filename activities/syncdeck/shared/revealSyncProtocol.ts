export const REVEAL_SYNC_PROTOCOL_VERSION = '2.1.0'

export interface RevealSyncProtocolCompatibility {
  compatible: boolean
  expectedVersion: string
  receivedVersion: string | null
  reason: 'compatible' | 'missing-version' | 'invalid-version' | 'major-mismatch'
}

const REVEAL_SYNC_PROTOCOL_MAJOR = Number(REVEAL_SYNC_PROTOCOL_VERSION.split('.')[0])

function parseSemverMajor(value: string): number | null {
  const trimmed = value.trim()
  if (trimmed.length === 0) {
    return null
  }

  const [major] = trimmed.split('.')
  if (!major || !/^\d+$/.test(major)) {
    return null
  }

  const parsed = Number(major)
  return Number.isFinite(parsed) ? parsed : null
}

export function assessRevealSyncProtocolCompatibility(version: unknown): RevealSyncProtocolCompatibility {
  if (typeof version !== 'string') {
    return {
      compatible: false,
      expectedVersion: REVEAL_SYNC_PROTOCOL_VERSION,
      receivedVersion: null,
      reason: 'missing-version',
    }
  }

  const receivedMajor = parseSemverMajor(version)
  if (receivedMajor == null) {
    return {
      compatible: false,
      expectedVersion: REVEAL_SYNC_PROTOCOL_VERSION,
      receivedVersion: version,
      reason: 'invalid-version',
    }
  }

  if (REVEAL_SYNC_PROTOCOL_MAJOR !== receivedMajor) {
    return {
      compatible: false,
      expectedVersion: REVEAL_SYNC_PROTOCOL_VERSION,
      receivedVersion: version,
      reason: 'major-mismatch',
    }
  }

  return {
    compatible: true,
    expectedVersion: REVEAL_SYNC_PROTOCOL_VERSION,
    receivedVersion: version,
    reason: 'compatible',
  }
}

/** First reveal-iframe-sync runtime version that accepts `syncInstructorPosition`. */
export const INSTRUCTOR_POSITION_SYNC_MIN_VERSION = '2.2.0'

/**
 * True when a deck that announced `version` (the reveal-sync envelope version of
 * its `ready` message) accepts the `syncInstructorPosition` command: version
 * 2.2.0 or later within the supported major version. Missing or malformed
 * versions are treated as older runtimes.
 */
export function supportsInstructorPositionSync(version: unknown): boolean {
  if (typeof version !== 'string') {
    return false
  }
  const match = /^(\d+)\.(\d+)(?:\.\d+)?(?:[-+].*)?$/.exec(version.trim())
  if (!match) {
    return false
  }
  const major = Number(match[1])
  const minor = Number(match[2])
  return major === REVEAL_SYNC_PROTOCOL_MAJOR && minor >= 2
}
