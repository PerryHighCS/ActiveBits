export const REVEAL_SYNC_PROTOCOL_VERSION = '2.2.0'

/**
 * Oldest reveal-iframe-sync runtime ActiveBits supports. 2.2.0 added
 * `syncInstructorPosition`, which the SyncDeck student host sends to students
 * who stepped back from the instructor; older runtimes ignore it.
 */
export const REVEAL_SYNC_PROTOCOL_MIN_VERSION = '2.2.0'

export interface RevealSyncProtocolCompatibility {
  compatible: boolean
  expectedVersion: string
  receivedVersion: string | null
  reason: 'compatible' | 'missing-version' | 'invalid-version' | 'major-mismatch' | 'below-minimum-version'
}

interface ParsedProtocolVersion {
  major: number
  minor: number
}

function parseProtocolVersion(value: string): ParsedProtocolVersion | null {
  const match = /^(\d+)\.(\d+)(?:\.\d+)?(?:[-+].*)?$/.exec(value.trim())
  if (!match) {
    return null
  }
  return { major: Number(match[1]), minor: Number(match[2]) }
}

const SUPPORTED = parseProtocolVersion(REVEAL_SYNC_PROTOCOL_VERSION) as ParsedProtocolVersion
const MINIMUM = parseProtocolVersion(REVEAL_SYNC_PROTOCOL_MIN_VERSION) as ParsedProtocolVersion

/**
 * Whether a reveal-sync envelope version can interoperate with this host: the
 * same major version, at or above REVEAL_SYNC_PROTOCOL_MIN_VERSION. Callers log
 * incompatible versions; they do not drop the message.
 */
export function assessRevealSyncProtocolCompatibility(version: unknown): RevealSyncProtocolCompatibility {
  if (typeof version !== 'string') {
    return {
      compatible: false,
      expectedVersion: REVEAL_SYNC_PROTOCOL_VERSION,
      receivedVersion: null,
      reason: 'missing-version',
    }
  }

  const received = parseProtocolVersion(version)
  if (received == null) {
    return {
      compatible: false,
      expectedVersion: REVEAL_SYNC_PROTOCOL_VERSION,
      receivedVersion: version,
      reason: 'invalid-version',
    }
  }

  if (received.major !== SUPPORTED.major) {
    return {
      compatible: false,
      expectedVersion: REVEAL_SYNC_PROTOCOL_VERSION,
      receivedVersion: version,
      reason: 'major-mismatch',
    }
  }

  if (received.minor < MINIMUM.minor) {
    return {
      compatible: false,
      expectedVersion: REVEAL_SYNC_PROTOCOL_VERSION,
      receivedVersion: version,
      reason: 'below-minimum-version',
    }
  }

  return {
    compatible: true,
    expectedVersion: REVEAL_SYNC_PROTOCOL_VERSION,
    receivedVersion: version,
    reason: 'compatible',
  }
}
