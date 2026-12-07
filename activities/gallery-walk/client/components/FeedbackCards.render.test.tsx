import test from 'node:test'
import assert from 'node:assert/strict'
import * as React from 'react'
import { JSDOM } from 'jsdom'

;(globalThis as { React?: typeof React }).React = React

function installDomEnvironment() {
  const dom = new JSDOM('<!doctype html><html><body></body></html>', { url: 'http://localhost/' })
  const previousWindow = globalThis.window
  const previousDocument = globalThis.document
  const previousNavigatorDescriptor = Object.getOwnPropertyDescriptor(globalThis, 'navigator')
  const previousHTMLElement = globalThis.HTMLElement
  const previousNode = globalThis.Node
  ;(globalThis as { window?: Window & typeof globalThis }).window = dom.window as unknown as Window & typeof globalThis
  ;(globalThis as { document?: Document }).document = dom.window.document
  Object.defineProperty(globalThis, 'navigator', { configurable: true, writable: true, value: dom.window.navigator })
  globalThis.HTMLElement = dom.window.HTMLElement
  globalThis.Node = dom.window.Node
  return () => {
    globalThis.document?.body?.replaceChildren()
    dom.window.close()
    ;(globalThis as { window?: Window & typeof globalThis }).window = previousWindow
    ;(globalThis as { document?: Document }).document = previousDocument
    globalThis.HTMLElement = previousHTMLElement
    globalThis.Node = previousNode
    if (previousNavigatorDescriptor) {
      Object.defineProperty(globalThis, 'navigator', previousNavigatorDescriptor)
    } else {
      delete (globalThis as { navigator?: Navigator }).navigator
    }
  }
}

void test('FeedbackCards keeps a stable hook order across loading, empty and loaded renders', async () => {
  const restoreDom = installDomEnvironment()
  try {
    const testingLibrary = await import('@testing-library/react')
    const { default: FeedbackCards } = await import('./FeedbackCards.js')
    const entries = [
      { id: 'f1', message: 'Great colors', fromNameSnapshot: 'Rae', createdAt: 1 },
      { id: 'f2', message: 'Clear diagram', fromNameSnapshot: 'Bo', createdAt: 2 },
    ]

    const rendered = testingLibrary.render(<FeedbackCards isLoading entries={[]} />)
    try {
      assert.ok(rendered.queryByText('Loading feedback…'))

      // Every transition between the early-return states and the card list must
      // render cleanly; hooks must not sit behind the early returns.
      rendered.rerender(<FeedbackCards entries={entries} />)
      assert.ok(rendered.queryByText('Great colors'))
      assert.ok(rendered.queryByText('Clear diagram'))

      rendered.rerender(<FeedbackCards entries={[]} />)
      assert.ok(rendered.queryByText('No feedback yet.'))

      rendered.rerender(<FeedbackCards entries={entries.slice(0, 1)} />)
      assert.ok(rendered.queryByText('Great colors'))
      assert.equal(rendered.queryByText('Clear diagram'), null)
    } finally {
      rendered.unmount()
      testingLibrary.cleanup()
    }
  } finally {
    restoreDom()
  }
})
