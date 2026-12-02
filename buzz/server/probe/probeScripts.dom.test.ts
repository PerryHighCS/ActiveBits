import test from 'node:test'
import assert from 'node:assert/strict'
import { readFileSync } from 'node:fs'
import { JSDOM } from 'jsdom'

/** Runs a probe definition's inline script in jsdom with a stub `window.CQ`, as Buzz's frame does. */
function runProbe(file: 'probe-a.xml' | 'probe-b.xml', answer: unknown): { sent: string[]; el: <T extends HTMLElement>(name: string) => T } {
  const xml = readFileSync(new URL(`./${file}`, import.meta.url), 'utf8')
  const body = xml.slice(xml.indexOf('<![CDATA[') + 9, xml.indexOf(']]>')).split('$QUESTIONID$').join('5')
  const scriptStart = body.indexOf('<script>')
  const scriptEnd = body.lastIndexOf('</script>')
  const dom = new JSDOM(`<!doctype html><body>${body.slice(0, scriptStart)}</body>`, { runScripts: 'outside-only' })
  const sent: string[] = []
  ;(dom.window as unknown as Record<string, unknown>).CQ = {
    getInfo: () => ({ mode: 'Active', question: {}, submission: { answer, attempt: {} }, response: {} }),
    setAnswer: (_id: string, value: string) => { sent.push(value) },
  }
  dom.window.eval(body.slice(scriptStart + '<script>'.length, scriptEnd))
  return {
    sent,
    el: <T extends HTMLElement>(name: string) => {
      const found = dom.window.document.getElementById(`bcqs-${name}-5`)
      assert.ok(found, name)
      return found as T
    },
  }
}

const LARGE = `BCQS1;${'x'.repeat(30_000)}`

void test('probe A: an unchanged Save keeps a large saved answer that was not loaded into the box', () => {
  const run = runProbe('probe-a.xml', `1|${LARGE}`)
  const text = run.el<HTMLTextAreaElement>('text')
  assert.equal(text.value, '')
  assert.match(text.placeholder, /not loaded/)
  run.el<HTMLSelectElement>('score').value = '1'
  run.el<HTMLButtonElement>('save').click()
  assert.deepEqual(run.sent, [`1|${LARGE}`])

  text.value = 'replacement'
  text.dispatchEvent(new text.ownerDocument.defaultView!.Event('input'))
  run.el<HTMLButtonElement>('save').click()
  assert.equal(run.sent[1], '1|replacement', 'typing replaces the unloaded answer')
})

void test('probe B: an unchanged Save keeps a large saved answer; grade controls keep its data', () => {
  const run = runProbe('probe-b.xml', LARGE)
  const text = run.el<HTMLTextAreaElement>('text')
  assert.equal(text.value, '')
  run.el<HTMLButtonElement>('save').click()
  assert.deepEqual(run.sent, [LARGE])
  run.el<HTMLInputElement>('grade').value = '2'
  run.el<HTMLButtonElement>('setgrade').click()
  assert.equal(run.sent[1], `2|${LARGE}`)
})

void test('probes still restore a short saved answer, including an empty one', () => {
  assert.equal(runProbe('probe-a.xml', '1|').el<HTMLTextAreaElement>('text').value, '')
  assert.equal(runProbe('probe-a.xml', 'hello').el<HTMLTextAreaElement>('text').value, 'hello')
  assert.equal(runProbe('probe-b.xml', 'hello').el<HTMLTextAreaElement>('text').value, 'hello')
})
