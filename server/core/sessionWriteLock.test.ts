import assert from 'node:assert/strict'
import test from 'node:test'
import {
  detachFromSessionWriteLocks,
  getActiveSessionWriteLockCount,
  isSessionWriteLockHeld,
  withSessionWriteLock,
} from './sessionWriteLock.js'

const tick = () => new Promise<void>((resolve) => setImmediate(resolve))

void test('overlapping read-modify-write spans for one session do not lose updates', async () => {
  const store: { students: string[] } = { students: [] }
  const register = (name: string) => withSessionWriteLock('s1', async () => {
    const copy = structuredClone(store)
    await tick()
    copy.students.push(name)
    await tick()
    store.students = copy.students
  })

  await Promise.all(Array.from({ length: 10 }, (_, index) => register(`student-${index}`)))

  assert.equal(store.students.length, 10)
  assert.equal(getActiveSessionWriteLockCount(), 0)
})

void test('spans for one session run in call order and one at a time', async () => {
  const events: string[] = []
  let running = 0
  const span = (label: string) => withSessionWriteLock('s-order', async () => {
    running += 1
    assert.equal(running, 1, `${label} overlapped another span`)
    events.push(`start:${label}`)
    await tick()
    events.push(`end:${label}`)
    running -= 1
  })

  await Promise.all([span('a'), span('b'), span('c')])

  assert.deepEqual(events, ['start:a', 'end:a', 'start:b', 'end:b', 'start:c', 'end:c'])
})

void test('different sessions do not wait for each other', async () => {
  let releaseFirst!: () => void
  const firstHeld = new Promise<void>((resolve) => {
    releaseFirst = resolve
  })
  const first = withSessionWriteLock('s-a', async () => {
    await firstHeld
  })

  let secondRan = false
  await withSessionWriteLock('s-b', async () => {
    secondRan = true
  })

  assert.equal(secondRan, true)
  releaseFirst()
  await first
})

void test('nested spans for a held session run immediately instead of deadlocking', async () => {
  const result = await withSessionWriteLock('s-nested', async () => {
    assert.equal(isSessionWriteLockHeld('s-nested'), true)
    return await withSessionWriteLock('s-nested', async () => 'inner')
  })

  assert.equal(result, 'inner')
  assert.equal(isSessionWriteLockHeld('s-nested'), false)
})

void test('a timer started inside a span does not hold the lock after the span ends', async () => {
  let timerSawHeld: boolean | null = null
  let timerFired!: () => void
  const fired = new Promise<void>((resolve) => {
    timerFired = resolve
  })

  await withSessionWriteLock('s-timer', async () => {
    setTimeout(() => {
      timerSawHeld = isSessionWriteLockHeld('s-timer')
      timerFired()
    }, 0)
  })
  await fired

  assert.equal(timerSawHeld, false)
})

void test('a timer started inside a span waits for the lock like any other writer', async () => {
  const events: string[] = []
  const timerSpans: Promise<void>[] = []
  let releaseSecond!: () => void
  const secondHeld = new Promise<void>((resolve) => {
    releaseSecond = resolve
  })

  await withSessionWriteLock('s-timer-wait', async () => {
    setTimeout(() => {
      timerSpans.push(withSessionWriteLock('s-timer-wait', async () => {
        events.push('timer')
      }))
    }, 0)
  })
  const second = withSessionWriteLock('s-timer-wait', async () => {
    events.push('second:start')
    await secondHeld
    events.push('second:end')
  })
  await new Promise<void>((resolve) => setTimeout(resolve, 5))
  releaseSecond()
  await second
  assert.equal(timerSpans.length, 1)
  await Promise.all(timerSpans)

  assert.deepEqual(events, ['second:start', 'second:end', 'timer'])
})

void test('a rejected span releases the lock and propagates its error', async () => {
  console.info('[TEST] a span that throws must release the session write lock')
  await assert.rejects(
    withSessionWriteLock('s-reject', async () => {
      throw new Error('write failed')
    }),
    /write failed/,
  )

  const after = await withSessionWriteLock('s-reject', async () => 'next')
  assert.equal(after, 'next')
  assert.equal(getActiveSessionWriteLockCount(), 0)
})

void test('a detached timer that fires while its span still holds the lock waits for the owner', async () => {
  const events: string[] = []
  const detachedSpans: Promise<void>[] = []
  let timerFired!: () => void
  const fired = new Promise<void>((resolve) => {
    timerFired = resolve
  })

  await withSessionWriteLock('s-detached', async () => {
    setTimeout(detachFromSessionWriteLocks(() => {
      assert.equal(isSessionWriteLockHeld('s-detached'), false)
      detachedSpans.push(withSessionWriteLock('s-detached', async () => {
        events.push('timer')
      }))
      timerFired()
    }), 0)
    events.push('owner:start')
    await fired
    await tick()
    events.push('owner:end')
  })
  await Promise.all(detachedSpans)

  assert.deepEqual(events, ['owner:start', 'owner:end', 'timer'])
})

void test('without detaching, a timer firing inside an active span inherits the held lock', async () => {
  // Documents why detached writers must use detachFromSessionWriteLocks.
  let inheritedHeld: boolean | null = null
  let timerFired!: () => void
  const fired = new Promise<void>((resolve) => {
    timerFired = resolve
  })
  await withSessionWriteLock('s-inherit', async () => {
    setTimeout(() => {
      inheritedHeld = isSessionWriteLockHeld('s-inherit')
      timerFired()
    }, 0)
    await fired
  })
  assert.equal(inheritedHeld, true)
})
