import { existsSync } from 'node:fs'
import path from 'node:path'
import { fileURLToPath, pathToFileURL } from 'node:url'
import type { Express } from 'express'

/**
 * Loads the optional Agilix Buzz integration from the `buzz/` workspace.
 *
 * The integration is TypeScript with `.ts` import specifiers and erasable syntax only, so
 * Node runs it directly (native type stripping) from both `server/server.ts` (tsx) and the
 * compiled `server/dist/server.js`, the same way activity server entries are loaded.
 * The server depends only on this small contract, not on Buzz internals.
 */

export interface BuzzIntegrationModule {
  registerBuzzRoutes(options: { app: Express }): void
}

export type BuzzIntegrationLoadResult =
  | { status: 'registered'; entry: string }
  | { status: 'missing' }
  | { status: 'failed'; reason: string }

/** `buzz/server/index.ts`, found from `server/integrations` or `server/dist/integrations`. */
export function resolveBuzzEntry(moduleUrl: string = import.meta.url): string | null {
  const moduleDir = path.dirname(fileURLToPath(moduleUrl))
  for (const up of [['..', '..'], ['..', '..', '..']]) {
    const candidate = path.resolve(moduleDir, ...up, 'buzz', 'server', 'index.ts')
    if (existsSync(candidate)) return candidate
  }
  return null
}

function isBuzzIntegrationModule(value: unknown): value is BuzzIntegrationModule {
  return typeof value === 'object' && value !== null
    && typeof (value as { registerBuzzRoutes?: unknown }).registerBuzzRoutes === 'function'
}

/**
 * Register the Buzz routes on `app`. Never throws: a missing or broken integration is
 * logged and the rest of ActiveBits keeps running. Call before app-wide body parsers.
 */
export async function registerBuzzIntegration(
  app: Express,
  entry: string | null = resolveBuzzEntry(),
  log: (entry: Record<string, unknown>) => void = (record) => console.log(JSON.stringify(record)),
): Promise<BuzzIntegrationLoadResult> {
  if (entry === null) {
    log({ component: 'buzz-integration', event: 'missing' })
    return { status: 'missing' }
  }
  try {
    const mod: unknown = await import(pathToFileURL(entry).href)
    if (!isBuzzIntegrationModule(mod)) throw new Error('buzz/server/index.ts does not export registerBuzzRoutes')
    mod.registerBuzzRoutes({ app })
    log({ component: 'buzz-integration', event: 'registered' })
    return { status: 'registered', entry }
  } catch (error) {
    const reason = error instanceof Error ? error.message : String(error)
    log({ component: 'buzz-integration', event: 'load-failed', reason })
    return { status: 'failed', reason }
  }
}
