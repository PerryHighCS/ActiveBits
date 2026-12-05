import { generateParticipantId } from 'activebits-server/core/participantIds.js'
import { connectAcceptedSessionParticipant } from 'activebits-server/core/acceptedSessionParticipants.js'
import { connectSessionParticipant, type SessionParticipantIdentity } from 'activebits-server/core/sessionParticipants.js'

export interface SyncDeckStudentParticipant {
  studentId: string
  name: string
  joinedAt: number
  lastSeenAt: number
  lastIndices: { h: number; v: number; f: number } | null
  lastStudentStateAt: number | null
}

interface SyncDeckParticipantAdapter extends SessionParticipantIdentity {
  source: SyncDeckStudentParticipant
}

interface SyncDeckSessionLike {
  data: {
    students: SyncDeckStudentParticipant[]
  }
}

function toAdapter(student: SyncDeckStudentParticipant): SyncDeckParticipantAdapter {
  return {
    id: student.studentId,
    name: student.name,
    lastSeen: student.lastSeenAt,
    source: student,
  }
}

function syncAdapterToSource(adapter: SyncDeckParticipantAdapter): void {
  adapter.source.studentId = adapter.id ?? adapter.source.studentId
  adapter.source.name = adapter.name
  adapter.source.lastSeenAt = typeof adapter.lastSeen === 'number' ? adapter.lastSeen : adapter.source.lastSeenAt
}

function createSyncDeckStudent(
  participantId: string,
  participantName: string,
  now: number,
): SyncDeckStudentParticipant {
  return {
    studentId: participantId,
    name: participantName,
    joinedAt: now,
    lastSeenAt: now,
    lastIndices: null,
    lastStudentStateAt: null,
  }
}

export function connectSyncDeckStudent(
  session: SyncDeckSessionLike,
  participantId: string | null,
  now = Date.now(),
): { participantId: string; student: SyncDeckStudentParticipant; isNew: boolean } | null {
  if (!participantId) {
    return null
  }

  const students = session.data.students
  const existingStudent = students.find((student) => student.studentId === participantId)
  if (existingStudent) {
    const adapters = students.map(toAdapter)
    const result = connectSessionParticipant({
      participants: adapters,
      participantId,
      participantName: existingStudent.name,
      now,
      createParticipant: (resolvedParticipantId, resolvedParticipantName, createdAt) =>
        toAdapter(createSyncDeckStudent(resolvedParticipantId, resolvedParticipantName, createdAt)),
      generateParticipantId,
    })

    syncAdapterToSource(result.participant)
    if (result.isNew) {
      students.push(result.participant.source)
    }

    return {
      participantId: result.participantId,
      student: result.participant.source,
      isNew: result.isNew,
    }
  }

  const adapters = students.map(toAdapter)
  const result = connectAcceptedSessionParticipant({
    session,
    participants: adapters,
    participantId,
    participantName: null,
    now,
    createParticipant: (resolvedParticipantId, resolvedParticipantName, createdAt) =>
      toAdapter(createSyncDeckStudent(resolvedParticipantId, resolvedParticipantName, createdAt)),
    generateParticipantId,
  })
  if (!result) {
    return null
  }

  syncAdapterToSource(result.participant)
  if (result.isNew) {
    students.push(result.participant.source)
  }

  return {
    participantId: result.participantId,
    student: result.participant.source,
    isNew: result.isNew,
  }
}

function asRecord(value: unknown): Record<string, unknown> | null {
  return value != null && typeof value === 'object' && !Array.isArray(value)
    ? value as Record<string, unknown>
    : null
}

/**
 * Compensates a failed participant return on one child session by re-adding only
 * the participant's records that the return revoked: its accepted-entry record,
 * its participant auth tokens and its pending entry tokens, copied from
 * `original` (the child as it was before the revocation). Everything else in
 * `current` is kept, so a change another writer committed after the revocation
 * survives.
 *
 * Restoring is all-or-nothing on the participant's authentication lifecycle: if
 * `current` holds any record for the participant (it rejoined, was accepted
 * again, or received a new entry token after the revocation), nothing is
 * restored. Re-adding the old records next to newer ones would make credentials
 * that were replaced or consumed after the revocation valid again. Returns true
 * when `current` changed.
 */
export function restoreRevokedChildParticipantRecords(
  current: { data: unknown },
  original: { data: unknown },
  participantId: string,
): boolean {
  const currentData = asRecord(current.data)
  const originalData = asRecord(original.data)
  if (!currentData || !originalData) {
    return false
  }

  const belongsToParticipant = {
    acceptedEntryParticipants: (key: string) => key === participantId,
    participantAuthTokens: (_token: string, ownerId: unknown) => ownerId === participantId,
    entryParticipants: (_token: string, values: unknown) => asRecord(values)?.participantId === participantId,
  } as const
  const fields = Object.keys(belongsToParticipant) as Array<keyof typeof belongsToParticipant>
  const currentHasParticipantRecord = fields.some((field) => Object.entries(asRecord(currentData[field]) ?? {})
    .some(([key, value]) => belongsToParticipant[field](key, value)))
  if (currentHasParticipantRecord) {
    return false
  }

  let changed = false
  const restoreEntries = (
    field: 'acceptedEntryParticipants' | 'participantAuthTokens' | 'entryParticipants',
    belongsToParticipant: (key: string, value: unknown) => boolean,
  ): void => {
    const originalEntries = asRecord(originalData[field])
    if (!originalEntries) {
      return
    }
    for (const [key, value] of Object.entries(originalEntries)) {
      if (!belongsToParticipant(key, value)) {
        continue
      }
      const currentEntries = asRecord(currentData[field]) ?? {}
      if (Object.hasOwn(currentEntries, key)) {
        continue
      }
      currentData[field] = { ...currentEntries, [key]: structuredClone(value) }
      changed = true
    }
  }

  for (const field of fields) {
    restoreEntries(field, belongsToParticipant[field])
  }
  return changed
}
