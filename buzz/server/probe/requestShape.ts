/**
 * Redacted request-shape description for the Agilix Buzz custom-question probe.
 *
 * Buzz's server may POST student and attempt data to a custom-question URL. These
 * helpers describe the *structure* of such a request (element, attribute, field and
 * key names plus lengths) without ever returning a value, so the result is safe to
 * write to logs. Every function is pure and bounded: input size is capped by the
 * caller's body limit and output size is capped here.
 *
 * Temporary diagnostic (see `.agent/plans/buzz-custom-question-probe.md`):
 * owner: Buzz CQ protocol discovery; cleanup: remove once the Buzz request/response
 * contract is recorded and a production custom-question endpoint replaces the probe.
 */

import {
  describeXml,
  MAX_DESCRIBED_DEPTH,
  MAX_DESCRIBED_ENTRIES,
  MAX_DESCRIBED_NAME_LENGTH,
  redactName,
  type XmlShape,
} from '../xmlShape.ts'

export { describeXml, MAX_DESCRIBED_DEPTH, MAX_DESCRIBED_ENTRIES, MAX_DESCRIBED_NAME_LENGTH, redactName }
export type { XmlElementShape, XmlShape } from '../xmlShape.ts'

export interface FormFieldShape {
  name: string
  count: number
  valueLength: number
  /** Present when the field value itself looks like XML (e.g. `request=<xml…>`). */
  xml?: XmlShape
}

export interface JsonPathShape {
  path: string
  type: string
  /** String length or array length; omitted for other types. */
  length?: number
}

export interface MultipartPartShape {
  name: string
  hasFilename: boolean
}

export type BodyShape =
  | { kind: 'empty'; length: 0 }
  | { kind: 'xml'; length: number; xml: XmlShape }
  | { kind: 'form'; length: number; fields: FormFieldShape[]; truncated: boolean }
  | { kind: 'json'; length: number; paths: JsonPathShape[]; truncated: boolean }
  | { kind: 'json-unparseable'; length: number }
  | { kind: 'multipart'; length: number; parts: MultipartPartShape[]; truncated: boolean }
  | { kind: 'text'; length: number }

function looksLikeXml(text: string): boolean {
  return /^\s*</.test(text)
}

/** Describe `application/x-www-form-urlencoded` fields: names, counts and value lengths. */
export function describeForm(text: string): { fields: FormFieldShape[]; truncated: boolean } {
  const fields = new Map<string, FormFieldShape>()
  let truncated = false
  for (const [rawName, value] of new URLSearchParams(text)) {
    const name = redactName(rawName)
    let field = fields.get(name)
    if (!field) {
      if (fields.size >= MAX_DESCRIBED_ENTRIES) {
        truncated = true
        continue
      }
      field = { name, count: 0, valueLength: 0 }
      fields.set(name, field)
    }
    field.count += 1
    field.valueLength += value.length
    if (!field.xml && looksLikeXml(value)) field.xml = describeXml(value)
  }
  return { fields: [...fields.values()], truncated }
}

/** Describe a parsed JSON value as a list of key paths with types and lengths. */
export function describeJson(value: unknown): { paths: JsonPathShape[]; truncated: boolean } {
  const paths = new Map<string, JsonPathShape>()
  let truncated = false

  const visit = (node: unknown, path: string, depth: number): void => {
    if (paths.size >= MAX_DESCRIBED_ENTRIES) {
      truncated = true
      return
    }
    const type = node === null ? 'null' : Array.isArray(node) ? 'array' : typeof node
    const key = `${path}:${type}`
    if (!paths.has(key)) {
      const shape: JsonPathShape = { path: path || '$', type }
      if (typeof node === 'string') shape.length = node.length
      if (Array.isArray(node)) shape.length = node.length
      paths.set(key, shape)
    }
    if (depth >= MAX_DESCRIBED_DEPTH) return
    if (Array.isArray(node)) {
      for (const item of node) visit(item, `${path}[]`, depth + 1)
    } else if (node !== null && typeof node === 'object') {
      for (const [childKey, child] of Object.entries(node)) {
        visit(child, path ? `${path}.${redactName(childKey)}` : redactName(childKey), depth + 1)
      }
    }
  }

  visit(value, '', 0)
  return { paths: [...paths.values()], truncated }
}

const MAX_MULTIPART_HEADER_LINE = 1024

/**
 * Split header parameters on `;` outside quoted strings, so a quoted filename such as
 * `"scan; name=x.png"` can never be read as another parameter. Linear, escape-aware.
 */
export function splitHeaderParameters(value: string): string[] {
  const params: string[] = []
  let current = ''
  let inQuotes = false
  for (let i = 0; i < value.length; i += 1) {
    const ch = value[i] as string
    if (inQuotes && ch === '\\' && i + 1 < value.length) {
      current += ch + (value[i + 1] as string)
      i += 1
    } else if (ch === '"') {
      inQuotes = !inQuotes
      current += ch
    } else if (ch === ';' && !inQuotes) {
      params.push(current)
      current = ''
    } else {
      current += ch
    }
  }
  params.push(current)
  return params
}

function unquoteHeaderValue(value: string): string {
  const trimmed = value.trim()
  if (trimmed.length >= 2 && trimmed.startsWith('"') && trimmed.endsWith('"')) return trimmed.slice(1, -1).replace(/\\(.)/g, '$1')
  return trimmed
}

/**
 * Describe multipart/form-data part names (and whether each part carries a filename).
 * Linear scan: only `Content-Disposition` lines up to 1 KiB are parsed, by splitting on `;`.
 */
export function describeMultipart(text: string): { parts: MultipartPartShape[]; truncated: boolean } {
  const parts: MultipartPartShape[] = []
  let truncated = false
  let lineStart = 0
  while (lineStart < text.length) {
    let lineEnd = text.indexOf('\n', lineStart)
    if (lineEnd === -1) lineEnd = text.length
    const lineLength = lineEnd - lineStart
    if (lineLength <= MAX_MULTIPART_HEADER_LINE) {
      const line = text.slice(lineStart, lineEnd).trim()
      if (line.toLowerCase().startsWith('content-disposition:')) {
        let name: string | null = null
        let hasFilename = false
        for (const rawParam of splitHeaderParameters(line.slice('content-disposition:'.length))) {
          const param = rawParam.trim()
          const lower = param.toLowerCase()
          if (lower.startsWith('name=')) name = unquoteHeaderValue(param.slice(5))
          else if (lower.startsWith('filename=') || lower.startsWith('filename*=')) hasFilename = true
        }
        if (name !== null) {
          if (parts.length >= MAX_DESCRIBED_ENTRIES) {
            truncated = true
            break
          }
          parts.push({ name: redactName(name), hasFilename })
        }
      }
    }
    lineStart = lineEnd + 1
  }
  return { parts, truncated }
}

/** Normalize a content type to its media type, dropping parameters such as a multipart boundary. */
export function normalizeContentType(contentType: string | undefined): string | null {
  if (!contentType) return null
  const mediaType = contentType.split(';')[0]?.trim().toLowerCase() ?? ''
  return mediaType ? mediaType.replace(/[^a-z0-9.+\-/]/g, '?').slice(0, 100) : null
}

/**
 * Describe a raw request body for logging without values.
 */
export function describeRequestBody(contentType: string | undefined, body: Buffer): BodyShape {
  const mediaType = normalizeContentType(contentType) ?? ''

  if (body.length === 0) return { kind: 'empty', length: 0 }
  const text = body.toString('utf8').replace(/^\uFEFF/, '')
  const length = body.length

  if (mediaType.includes('json')) {
    try {
      return { kind: 'json', length, ...describeJson(JSON.parse(text)) }
    } catch {
      return { kind: 'json-unparseable', length }
    }
  }
  if (mediaType === 'multipart/form-data') return { kind: 'multipart', length, ...describeMultipart(text) }
  if (mediaType === 'application/x-www-form-urlencoded') return { kind: 'form', length, ...describeForm(text) }
  if (mediaType.includes('xml') || looksLikeXml(text)) return { kind: 'xml', length, xml: describeXml(text) }
  if (/^[^=&\s<]+=/.test(text)) return { kind: 'form', length, ...describeForm(text) }
  return { kind: 'text', length }
}
