import test from 'node:test'
import assert from 'node:assert/strict'
import { mkdtempSync, rmSync, writeFileSync } from 'node:fs'
import os from 'node:os'
import path from 'node:path'
import { pathToFileURL } from 'node:url'
import express from 'express'
import { registerBuzzIntegration, resolveBuzzEntry } from './buzzIntegration.js'

void test('resolveBuzzEntry finds buzz/server/index.ts from source and compiled locations', () => {
  const fromSource = resolveBuzzEntry()
  assert.ok(fromSource !== null && fromSource.endsWith(path.join('buzz', 'server', 'index.ts')))
  const serverDir = path.resolve(path.dirname(fromSource), '..', '..', 'server')
  const fromDist = resolveBuzzEntry(pathToFileURL(path.join(serverDir, 'dist', 'integrations', 'buzzIntegration.js')).href)
  assert.equal(fromDist, fromSource)
})

void test('registerBuzzIntegration registers the real Buzz routes', async () => {
  const app = express()
  const logs: Array<Record<string, unknown>> = []
  const result = await registerBuzzIntegration(app, resolveBuzzEntry(), (entry) => logs.push(entry))
  assert.equal(result.status, 'registered')
  assert.deepEqual(logs.at(-1), { component: 'buzz-integration', event: 'registered' })
})

void test('registerBuzzIntegration reports missing and broken integrations without throwing', async (t) => {
  console.log('[TEST] expecting buzz-integration missing and load-failed entries')
  const dir = mkdtempSync(path.join(os.tmpdir(), 'buzz-integration-'))
  t.after(() => rmSync(dir, { recursive: true, force: true }))
  const broken = path.join(dir, 'index.mjs')
  writeFileSync(broken, 'export const nothing = 1\n')
  const logs: Array<Record<string, unknown>> = []
  assert.deepEqual(await registerBuzzIntegration(express(), null, (entry) => logs.push(entry)), { status: 'missing' })
  const failed = await registerBuzzIntegration(express(), broken, (entry) => logs.push(entry))
  assert.equal(failed.status, 'failed')
  assert.deepEqual(logs.map((entry) => entry.event), ['missing', 'load-failed'])
})
