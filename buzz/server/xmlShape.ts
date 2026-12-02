/**
 * Value-free structure of XML documents: element paths, attribute names, counts and text
 * lengths, never values. Used by tests that check `<custom>` definitions (it was first written
 * for the protocol probe's redacted request logging, removed 2026-12-02). Linear in input size and tolerant of malformed input.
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
const isSpace = (ch: string): boolean => ch === ' ' || ch === '\t' || ch === '\n' || ch === '\r' || ch === '\f'

/**
 * Attribute names in a tag body (after the element name). Linear scanner: quoted text is
 * always skipped, and only a name *before* `=` or whitespace is reported. A `=` with no name
 * before it is malformed and stops the scan, so a value (quoted or not, e.g. `<r ="value"/>`
 * or `<r =value/>`) can never be read as a name.
 */
export function scanAttributeNames(source: string): string[] {
  const names: string[] = []
  let i = 0
  const skipQuoted = (): void => {
    const quote = source[i] as string
    const end = source.indexOf(quote, i + 1)
    i = end === -1 ? source.length : end + 1
  }
  while (i < source.length) {
    const ch = source[i] as string
    if (ch === '=') {
      break
    } else if (isSpace(ch) || ch === '/') {
      i += 1
    } else if (ch === '"' || ch === "'") {
      skipQuoted()
    } else {
      const start = i
      while (i < source.length && !isSpace(source[i] as string) && !'="\'/'.includes(source[i] as string)) i += 1
      names.push(source.slice(start, i))
      while (i < source.length && isSpace(source[i] as string)) i += 1
      if (source[i] === '=') {
        i += 1
        while (i < source.length && isSpace(source[i] as string)) i += 1
        if (source[i] === '"' || source[i] === "'") skipQuoted()
        else while (i < source.length && !isSpace(source[i] as string)) i += 1
      }
    }
  }
  return names
}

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
    if (text.startsWith('<?', lt)) {
      // Processing instructions end only at `?>`; their data may contain `>` or `<`.
      const end = text.indexOf('?>', lt + 2)
      i = end === -1 ? text.length : end + 2
      continue
    }
    if (text.startsWith('<!', lt)) {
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
      for (const attributeName of scanAttributeNames(attributeSource)) {
        if (entry.attributes.size >= MAX_DESCRIBED_ENTRIES) {
          truncated = true
          break
        }
        entry.attributes.add(redactName(attributeName))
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
