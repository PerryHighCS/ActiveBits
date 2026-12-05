import { acceptEntryParticipant } from 'activebits-server/core/acceptedEntryParticipants.js'
import assert from 'node:assert/strict'
import test from 'node:test'
import { connectSyncDeckStudent, restoreRevokedChildParticipantRecords } from './studentParticipants.js'

void test('connectSyncDeckStudent updates an existing student by participantId', () => {
  const session = {
    data: {
      students: [{
        studentId: 'student-1',
        name: 'Old Name',
        joinedAt: 100,
        lastSeenAt: 110,
        lastIndices: null,
        lastStudentStateAt: null,
      }],
    },
  }

  const result = connectSyncDeckStudent(session, 'student-1', 220)

  assert.equal(result?.isNew, false)
  assert.equal(result?.participantId, 'student-1')
  assert.equal(session.data.students[0]?.name, 'Old Name')
  assert.equal(session.data.students[0]?.joinedAt, 100)
  assert.equal(session.data.students[0]?.lastSeenAt, 220)
})

void test('connectSyncDeckStudent creates a new student from accepted entry when participantId is unknown to the student list', () => {
  const session: {
    data: {
      students: Array<{
        studentId: string
        name: string
        joinedAt: number
        lastSeenAt: number
        lastIndices: { h: number; v: number; f: number } | null
        lastStudentStateAt: number | null
      }>
    }
  } = {
    data: {
      students: [],
    },
  }
  acceptEntryParticipant(session as never, {
    participantId: 'participant-1',
    displayName: 'Ada Lovelace',
  }, 123)

  const result = connectSyncDeckStudent(session, 'participant-1', 456)

  assert.equal(result?.isNew, true)
  assert.equal(result?.participantId, 'participant-1')
  assert.equal(session.data.students.length, 1)
  assert.equal(session.data.students[0]?.name ?? null, 'Ada Lovelace')
})

void test('connectSyncDeckStudent returns null when participantId is missing', () => {
  const session = {
    data: {
      students: [],
    },
  }

  const result = connectSyncDeckStudent(session, null, 456)

  assert.equal(result, null)
  assert.equal(session.data.students.length, 0)
})

void test('connectSyncDeckStudent returns null when participantId has no accepted-entry record and no existing student', () => {
  const session = {
    data: {
      students: [],
    },
  }

  const result = connectSyncDeckStudent(session, 'missing-student', 456)

  assert.equal(result, null)
  assert.equal(session.data.students.length, 0)
})

void test('restoreRevokedChildParticipantRecords decision table', () => {
  const original = {
    data: {
      acceptedEntryParticipants: {
        'student-1': { participantId: 'student-1', displayName: 'Ada', acceptedAt: 1 },
        'student-2': { participantId: 'student-2', displayName: 'Grace', acceptedAt: 2 },
      },
      participantAuthTokens: { 'token-a': 'student-1', 'token-b': 'student-2' },
      entryParticipants: {
        'entry-a': { participantId: 'student-1', displayName: 'Ada' },
        'entry-b': { participantId: 'student-2', displayName: 'Grace' },
      },
    },
  }
  const revoked = () => ({
    data: {
      acceptedEntryParticipants: {
        'student-2': { participantId: 'student-2', displayName: 'Grace', acceptedAt: 2 },
      },
      participantAuthTokens: { 'token-b': 'student-2' },
      entryParticipants: { 'entry-b': { participantId: 'student-2', displayName: 'Grace' } },
    },
  })

  const cases: Array<{ name: string; current: () => { data: Record<string, unknown> }; expectChanged: boolean; check: (data: Record<string, unknown>) => void }> = [
    {
      name: 'restores only the participant\'s revoked records',
      current: revoked,
      expectChanged: true,
      check: (data) => assert.deepEqual(data, original.data),
    },
    {
      name: 'keeps a later change from another writer',
      current: () => {
        const next = revoked()
        ;(next.data.acceptedEntryParticipants as Record<string, unknown>)['student-3'] = { participantId: 'student-3', displayName: 'Katherine', acceptedAt: 3 }
        return next
      },
      expectChanged: true,
      check: (data) => {
        const accepted = data.acceptedEntryParticipants as Record<string, unknown>
        assert.notEqual(accepted['student-1'], undefined)
        assert.notEqual(accepted['student-3'], undefined)
      },
    },
    {
      name: 'restores nothing once the participant was accepted again with a new token',
      current: () => {
        const next = revoked()
        ;(next.data.acceptedEntryParticipants as Record<string, unknown>)['student-1'] = { participantId: 'student-1', displayName: 'Ada (rejoined)', acceptedAt: 9 }
        ;(next.data.participantAuthTokens as Record<string, unknown>)['token-new'] = 'student-1'
        return next
      },
      expectChanged: false,
      check: (data) => {
        assert.equal(((data.acceptedEntryParticipants as Record<string, { displayName: string }>)['student-1'])?.displayName, 'Ada (rejoined)')
        assert.deepEqual(data.participantAuthTokens, { 'token-b': 'student-2', 'token-new': 'student-1' }, 'the old token stays revoked')
        assert.deepEqual(Object.keys(data.entryParticipants as object), ['entry-b'])
      },
    },
    {
      name: 'restores nothing once the participant holds only a new pending entry token',
      current: () => {
        const next = revoked()
        ;(next.data.entryParticipants as Record<string, unknown>)['entry-new'] = { participantId: 'student-1', displayName: 'Ada' }
        return next
      },
      expectChanged: false,
      check: (data) => {
        assert.equal((data.acceptedEntryParticipants as Record<string, unknown>)['student-1'], undefined)
        assert.deepEqual(data.participantAuthTokens, { 'token-b': 'student-2' })
        assert.deepEqual(Object.keys(data.entryParticipants as object).sort(), ['entry-b', 'entry-new'])
      },
    },
    {
      name: 'restores into a child whose containers were removed',
      current: () => ({ data: {} }),
      expectChanged: true,
      check: (data) => {
        assert.deepEqual(Object.keys(data.acceptedEntryParticipants as object), ['student-1'])
        assert.deepEqual(data.participantAuthTokens, { 'token-a': 'student-1' })
        assert.deepEqual(Object.keys(data.entryParticipants as object), ['entry-a'])
      },
    },
    {
      name: 'restores nothing when nothing was revoked',
      current: () => structuredClone(original),
      expectChanged: false,
      check: (data) => assert.deepEqual(data, original.data),
    },
  ]

  for (const testCase of cases) {
    const current = testCase.current()
    assert.equal(restoreRevokedChildParticipantRecords(current, original, 'student-1'), testCase.expectChanged, testCase.name)
    testCase.check(current.data)
  }
  assert.equal(restoreRevokedChildParticipantRecords({ data: null }, original, 'student-1'), false, 'non-object data is left alone')
})
