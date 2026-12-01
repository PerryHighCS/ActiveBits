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

export const MAX_DESCRIBED_ENTRIES = 200
export const MAX_DESCRIBED_NAME_LENGTH = 64
export const MAX_DESCRIBED_DEPTH = 24

export interface XmlElementShape {
  path: string
  count: number
  attributes: string[]
  /** Total non-whitespace text + CDATA characters directly inside this element path. */
  textLength: number
}

export interface XmlShape {
  rootElement: string | null
  elements: XmlElementShape[]
  cdataSections: number
  truncated: boolean
}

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

/**
 * Redact and normalize an element/attribute/field/key name for logging.
 * Names that look like identifiers (all digits, long hex/uuid) are replaced, other
 * characters outside a conservative name alphabet are masked, and length is capped.
 */
export function redactName(name: string): string {
  const trimmed = name.trim()
  if (trimmed.length === 0) return '#empty'
  if (/^\d+$/.test(trimmed)) return '#digits'
  if (/^[0-9a-f-]{16,}$/i.test(trimmed)) return '#id'
  const masked = trimmed.replace(/[^A-Za-z0-9_:.\-[\]]/g, '?')
  return masked.length > MAX_DESCRIBED_NAME_LENGTH
    ? `${masked.slice(0, MAX_DESCRIBED_NAME_LENGTH)}~`
    : masked
}

/** Find the index of the `>` closing a tag, skipping `>` inside quoted attribute values. */
function findTagEnd(text: string, from: number): number {
  let quote: string | null = null
  for (let i = from; i < text.length; i += 1) {
    const ch = text[i]
    if (quote) {
      if (ch === quote) quote = null
    } else if (ch === '"' || ch === "'") {
      quote = ch
    } else if (ch === '>') {
      return i
    }
  }
  return -1
}

const TAG_NAME_PATTERN = /^[^\s/>]+/
const ATTRIBUTE_PATTERN = /([^\s="'/]+)(?:\s*=\s*(?:"[^"]*"|'[^']*'|[^\s"'>]+))?/g

/**
 * Describe the element structure of an XML (or XML-ish) document: unique element
 * paths, their attribute names, occurrence counts and text lengths. Values are never
 * returned. The scanner is linear in the input size and tolerant of malformed input.
 */
export function describeXml(text: string): XmlShape {
  const stack: string[] = []
  // Open-element count per name: a closing tag scans the stack only when its name is open,
  // and the stack then shrinks, so scanning cost is bounded by the pushes (no quadratic
  // blow-up on runs of unmatched closing tags).
  const openCounts = new Map<string, number>()
  const adjustOpen = (name: string, delta: number): void => {
    const next = (openCounts.get(name) ?? 0) + delta
    if (next > 0) openCounts.set(name, next)
    else openCounts.delete(name)
  }
  const entries = new Map<string, { count: number; attributes: Set<string>; textLength: number }>()
  let rootElement: string | null = null
  let cdataSections = 0
  let truncated = false

  const currentPath = (): string => stack.slice(0, MAX_DESCRIBED_DEPTH).join('/')
  const addText = (length: number): void => {
    if (length <= 0 || stack.length === 0) return
    const entry = entries.get(currentPath())
    if (entry) entry.textLength += length
  }

  let i = 0
  while (i < text.length) {
    const lt = text.indexOf('<', i)
    if (lt === -1) {
      addText(text.slice(i).trim().length)
      break
    }
    addText(text.slice(i, lt).trim().length)

    if (text.startsWith('<!--', lt)) {
      const end = text.indexOf('-->', lt + 4)
      i = end === -1 ? text.length : end + 3
      continue
    }
    if (text.startsWith('<![CDATA[', lt)) {
      cdataSections += 1
      const end = text.indexOf(']]>', lt + 9)
      addText((end === -1 ? text.length : end) - (lt + 9))
      i = end === -1 ? text.length : end + 3
      continue
    }
    if (text.startsWith('<?', lt) || text.startsWith('<!', lt)) {
      const end = text.indexOf('>', lt + 2)
      i = end === -1 ? text.length : end + 1
      continue
    }

    const end = findTagEnd(text, lt + 1)
    if (end === -1) break
    const tagBody = text.slice(lt + 1, end)
    i = end + 1

    if (tagBody.startsWith('/')) {
      const closingName = redactName(tagBody.slice(1))
      if (openCounts.has(closingName)) {
        const matchIndex = stack.lastIndexOf(closingName)
        for (const removed of stack.splice(matchIndex)) adjustOpen(removed, -1)
      }
      continue
    }

    const nameMatch = TAG_NAME_PATTERN.exec(tagBody)
    if (!nameMatch) continue
    const name = redactName(nameMatch[0])
    const selfClosing = tagBody.trimEnd().endsWith('/')
    if (rootElement === null && stack.length === 0) rootElement = name

    stack.push(name)
    adjustOpen(name, 1)
    const path = currentPath()
    let entry = entries.get(path)
    if (!entry) {
      if (entries.size >= MAX_DESCRIBED_ENTRIES) {
        truncated = true
      } else {
        entry = { count: 0, attributes: new Set(), textLength: 0 }
        entries.set(path, entry)
      }
    }
    if (entry) {
      entry.count += 1
      const attributeSource = tagBody.slice(nameMatch[0].length)
      for (const match of attributeSource.matchAll(ATTRIBUTE_PATTERN)) {
        if (entry.attributes.size >= MAX_DESCRIBED_ENTRIES) {
          truncated = true
          break
        }
        entry.attributes.add(redactName(match[1] ?? ''))
      }
    }
    if (selfClosing) {
      stack.pop()
      adjustOpen(name, -1)
    }
  }

  return {
    rootElement,
    elements: [...entries].map(([path, entry]) => ({
      path,
      count: entry.count,
      attributes: [...entry.attributes].sort(),
      textLength: entry.textLength,
    })),
    cdataSections,
    truncated,
  }
}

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
        for (const rawParam of line.slice('content-disposition:'.length).split(';')) {
          const param = rawParam.trim()
          const lower = param.toLowerCase()
          if (lower.startsWith('name=')) name = param.slice(5).replace(/^"|"$/g, '')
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
