/**
 * Buzz screenshot-response custom question (browser script).
 *
 * Inlined into the `<custom>` definition body by `buzz/questions/screenshot/index.ts`
 * after Node's `stripTypeScriptTypes`, so it must stay erasable-only TypeScript with no
 * imports or exports. Buzz replaces `$QUESTIONID$` with the per-question div id and runs
 * this inside a `sandbox="allow-scripts"` srcdoc frame that provides `window.CQ`.
 *
 * Screenshots are added with the file picker or by dragging files onto the question.
 * Pasting is deliberately not supported, matching the AP Personalized Project Reference.
 *
 * Answer format (see buzz/README.md and
 * .agent/knowledge/data-contracts.md):
 *   `[<points>|]ABSHOT1:{"v":1,"images":[{"src":"data:image/...;base64,...","width":W,"height":H}]}`
 * Students never write a score prefix. Teachers (definition served with
 * `data-grading="teacher"`) can set `<points>|` without changing the data.
 */

interface CqQuestionInfo {
  mode?: string
  submission?: { answer?: unknown }
  response?: { pointspossible?: unknown; pointsassigned?: unknown }
}

interface CqApi {
  getInfo(id: string): CqQuestionInfo | null | undefined
  setAnswer(id: string, answer: string): void
}

interface ScreenshotImage {
  src: string
  width: number
  height: number
}

interface ParsedScreenshotAnswer {
  score: number | null
  /** The answer text after any score prefix, preserved exactly for grading. */
  data: string
  images: ScreenshotImage[]
  /** True when a non-empty answer is not in a format this component can display. */
  unreadable: boolean
}

/** Reply to an assessment template's `{ type: 'abshot-print-request', v: 1 }`. */
interface PrintHandoffReply {
  type: 'abshot-print-images'
  v: 1
  images: ScreenshotImage[]
  /** The teacher's grade line, or null in the student view. */
  grade: string | null
}

/** Asks an assessment template to show the lightbox over the Buzz page. */
interface LightboxOpenRequest {
  type: 'abshot-lightbox-open'
  v: 1
  index: number
  images: ScreenshotImage[]
}

interface ScreenshotQuestionHooks {
  parseAnswer: (raw: unknown) => ParsedScreenshotAnswer
  serializeAnswer: (images: ScreenshotImage[], score: number | null) => string
}

;(function screenshotQuestion(): void {
  const QUESTION_ID = '$QUESTIONID$'
  const FORMAT_PREFIX = 'ABSHOT1:'
  /** Hard cap for reading saved answers; matches SCREENSHOT_MAX_OPTION.max on the server. */
  const ABSOLUTE_MAX_IMAGES = 6
  /** Per-question limit from the definition (`data-max-images`, server option `max`). */
  const configuredMax = Number(document.getElementById(`abshot-${QUESTION_ID}`)?.dataset.maxImages)
  const MAX_IMAGES = Number.isInteger(configuredMax) && configuredMax >= 1 && configuredMax <= ABSOLUTE_MAX_IMAGES ? configuredMax : 3
  /** Buzz round-trips at least 2 MiB per answer (PROTOCOL §0.5); keep headroom. */
  const MAX_ANSWER_CHARS = 1_900_000
  const MAX_IMAGE_CHARS = Math.floor(MAX_ANSWER_CHARS / MAX_IMAGES) - 256
  /** JSON around one image entry (`{"src":"","width":…,"height":…},`), with headroom. */
  const IMAGE_JSON_OVERHEAD = 96
  /** Below this, no useful screenshot fits; refuse instead of shrinking to a smudge. */
  const MIN_IMAGE_CHARS = 20_000
  const imageCount = (n: number): string => `${n} image${n === 1 ? '' : 's'}`
  const MAX_DIMENSION = 1600
  const SCORE_PREFIX = /^(\d+(?:\.\d+)?)\|/
  const IMAGE_DATA_URL = /^data:image\/(?:png|jpeg|webp|gif);base64,[A-Za-z0-9+/]+={0,2}$/
  const ACCEPTED_TYPES = ['image/png', 'image/jpeg', 'image/webp', 'image/gif']
  const PRINT_REQUEST = 'abshot-print-request'
  const PRINT_REPLY = 'abshot-print-images'
  const PRINT_READY = 'abshot-print-ready'
  /** From an assessment template: it hosts this question (compact layout, page-level lightbox). */
  const HOST_HELLO = 'abshot-host'
  const LIGHTBOX_OPEN = 'abshot-lightbox-open'
  const LIGHTBOX_CLOSED = 'abshot-lightbox-closed'
  /**
   * Buzz grows a frame but never shrinks it, so the answering view starts compact and only takes
   * its fixed 500px (room for the in-frame lightbox) when no template has answered by then.
   */
  const HOST_WAIT_MS = 1500

  function isFiniteNumber(value: unknown): value is number {
    return typeof value === 'number' && Number.isFinite(value)
  }

  function toImage(value: unknown): ScreenshotImage | null {
    if (value === null || typeof value !== 'object') return null
    const candidate = value as Record<string, unknown>
    const { src, width, height } = candidate
    if (typeof src !== 'string' || !IMAGE_DATA_URL.test(src)) return null
    if (!isFiniteNumber(width) || !isFiniteNumber(height) || width <= 0 || height <= 0) return null
    return { src, width, height }
  }

  function parseAnswer(raw: unknown): ParsedScreenshotAnswer {
    if (typeof raw !== 'string' || raw.length === 0) return { score: null, data: '', images: [], unreadable: false }
    const scoreMatch = SCORE_PREFIX.exec(raw)
    const score = scoreMatch ? Number(scoreMatch[1]) : null
    const data = scoreMatch ? raw.slice(scoreMatch[0].length) : raw
    if (data.length === 0) return { score, data, images: [], unreadable: false }
    if (!data.startsWith(FORMAT_PREFIX)) return { score, data, images: [], unreadable: true }
    try {
      const parsed: unknown = JSON.parse(data.slice(FORMAT_PREFIX.length))
      const list = parsed !== null && typeof parsed === 'object' ? (parsed as { images?: unknown }).images : undefined
      if (!Array.isArray(list)) return { score, data, images: [], unreadable: true }
      const images: ScreenshotImage[] = []
      // Read up to the hard cap, not the configured limit: lowering `max` later must not
      // hide or drop screenshots a student already submitted.
      for (const item of list.slice(0, ABSOLUTE_MAX_IMAGES)) {
        const image = toImage(item)
        if (image) images.push(image)
      }
      return { score, data, images, unreadable: images.length !== list.length }
    } catch {
      return { score, data, images: [], unreadable: true }
    }
  }

  function serializeData(images: ScreenshotImage[]): string {
    return images.length === 0 ? '' : FORMAT_PREFIX + JSON.stringify({ v: 1, images })
  }

  function serializeAnswer(images: ScreenshotImage[], score: number | null): string {
    return withScore(serializeData(images), score)
  }

  function withScore(data: string, score: number | null): string {
    return score === null ? data : `${formatScore(score)}|${data}`
  }

  function formatScore(score: number): string {
    return String(Math.round(score * 100) / 100)
  }

  // Expose the pure helpers for tests running this script in a simulated frame.
  const hooksHost = window as unknown as { __abshotTestHooks?: ScreenshotQuestionHooks }
  if (hooksHost.__abshotTestHooks === null) hooksHost.__abshotTestHooks = { parseAnswer, serializeAnswer }

  const rootElement = document.getElementById(`abshot-${QUESTION_ID}`)
  if (!rootElement) return
  const root: HTMLElement = rootElement
  const find = <T extends Element>(name: string): T | null => root.querySelector<T>(`[data-abshot="${name}"]`)

  const cq = (window as unknown as { CQ?: CqApi }).CQ
  const status = find<HTMLElement>('status')
  const list = find<HTMLElement>('images')
  const count = find<HTMLElement>('count')
  const controls = find<HTMLElement>('controls')
  const fileInput = find<HTMLInputElement>('file')
  const gradePanel = find<HTMLElement>('grade')
  const gradeInput = find<HTMLInputElement>('grade-points')
  const gradeMax = find<HTMLElement>('grade-max')
  const gradeSave = find<HTMLButtonElement>('grade-save')
  const gradeClear = find<HTMLButtonElement>('grade-clear')
  const gradeCurrent = find<HTMLElement>('grade-current')
  const lightbox = find<HTMLDialogElement>('lightbox')
  const lightboxImage = find<HTMLImageElement>('lightbox-image')
  const lightboxView = find<HTMLElement>('lightbox-view')
  const lightboxTitle = find<HTMLElement>('lightbox-title')
  const lightboxPrev = find<HTMLButtonElement>('lightbox-prev')
  const lightboxNext = find<HTMLButtonElement>('lightbox-next')
  const lightboxClose = find<HTMLButtonElement>('lightbox-close')

  function setStatus(message: string, isError = false): void {
    if (!status) return
    status.textContent = message
    status.classList.toggle('abshot-error', isError)
  }

  let info: CqQuestionInfo | null = null
  try {
    info = cq ? cq.getInfo(QUESTION_ID) ?? null : null
  } catch {
    info = null
  }
  if (!cq || !info) setStatus('This question could not connect to Buzz. Reload the page and try again.', true)

  const mode = typeof info?.mode === 'string' ? info.mode : 'Active'
  // Editing and grading need the saved answer from getInfo: without it, a change could
  // overwrite an answer this frame never saw. The connection error stays visible.
  const connected = Boolean(cq) && info !== null
  const editable = mode === 'Active' && connected
  const isTeacherView = root.dataset.grading === 'teacher'
  const pointsPossible = isFiniteNumber(info?.response?.pointspossible) ? info.response.pointspossible : null

  let current = parseAnswer(info?.submission?.answer)
  let images = current.images.slice()
  let busy = false
  let lightboxIndex = -1
  /** Target origin of the assessment template hosting this question, or null when standalone. */
  let hostTarget: string | null = null
  /** Set by the print handoff below; resends the template's copy after a grade change. */
  let afterGradeChange: () => void = () => undefined

  root.dataset.mode = mode
  root.classList.toggle('abshot-readonly', !editable)
  if (controls) controls.hidden = !editable

  function save(answer: string): boolean {
    if (!cq) return false
    try {
      cq.setAnswer(QUESTION_ID, answer)
      current = parseAnswer(answer)
      return true
    } catch {
      setStatus('Buzz did not accept the change. Reload the page and try again.', true)
      return false
    }
  }

  /**
   * Print must never draw a screenshot larger than it was shown on screen: Buzz sizes the frame
   * from the screen layout and never shrinks it, so anything taller on paper would print past
   * the frame over the next question. Record each full-size image's screen width for the print
   * stylesheet (`--abshot-screen-width`), never while print layout is active.
   */
  const printMedia = typeof window.matchMedia === 'function' ? window.matchMedia('print') : null
  function recordScreenWidths(): void {
    if (printMedia?.matches === true || !list || list.classList.contains('abshot-thumbnails')) return
    list.querySelectorAll<HTMLImageElement>('.abshot-figure > img').forEach((img) => {
      const width = Math.floor(img.getBoundingClientRect().width)
      if (width > 0) img.style.setProperty('--abshot-screen-width', `${width}px`)
    })
  }

  function render(): void {
    if (list) {
      list.replaceChildren()
      list.classList.toggle('abshot-thumbnails', editable)
      images.forEach((image, index) => {
        const figure = document.createElement('figure')
        figure.className = 'abshot-figure'
        const img = document.createElement('img')
        img.src = image.src
        img.alt = `Image ${index + 1} of ${images.length}`
        img.width = image.width
        img.height = image.height
        if (editable) {
          // While answering, show thumbnails that open a lightbox; Review/Print show full size.
          const view = document.createElement('button')
          view.type = 'button'
          view.className = 'abshot-thumb'
          view.dataset.index = String(index)
          view.setAttribute('aria-label', `View image ${index + 1} of ${images.length} full size`)
          view.setAttribute('aria-haspopup', 'dialog')
          view.addEventListener('click', () => openLightbox(index))
          view.append(img)
          figure.append(view)
        } else {
          img.addEventListener('load', recordScreenWidths)
          figure.append(img)
        }
        if (editable) {
          // Red circle with a trash can in the thumbnail's top-right corner.
          const remove = document.createElement('button')
          remove.type = 'button'
          remove.className = 'abshot-remove'
          remove.append(trashIcon())
          remove.setAttribute('aria-label', `Remove image ${index + 1}`)
          remove.title = `Remove image ${index + 1}`
          remove.disabled = busy
          remove.addEventListener('click', () => removeImage(index))
          figure.append(remove)
        }
        list.append(figure)
      })
      if (images.length === 0 && !editable) {
        const empty = document.createElement('p')
        empty.className = 'abshot-empty'
        empty.textContent = current.unreadable ? 'This answer could not be displayed.' : 'No images were submitted.'
        list.append(empty)
      } else if (images.length > 0 && current.unreadable) {
        // Never let a teacher grade a partial rendering without knowing images are missing.
        const partial = document.createElement('p')
        partial.className = 'abshot-empty abshot-partial'
        partial.textContent = 'Some images in this answer could not be displayed.'
        list.append(partial)
      }
    }
    if (count) count.textContent = `${images.length} of ${imageCount(MAX_IMAGES)} added.`
    // Print CSS divides the frame height among the images (see screenshotQuestion.css).
    root.dataset.imageCount = String(images.length)
    const full = images.length >= MAX_IMAGES
    if (fileInput) fileInput.disabled = full || busy
    root.setAttribute('aria-busy', String(busy))
    renderGrade()
  }

  function showLightboxImage(index: number): void {
    const image = images[index]
    if (!image || !lightboxImage) return
    lightboxIndex = index
    lightboxImage.src = image.src
    lightboxImage.alt = `Image ${index + 1} of ${images.length}`
    lightboxImage.width = image.width
    lightboxImage.height = image.height
    if (lightboxTitle) lightboxTitle.textContent = `Image ${index + 1} of ${images.length}`
    const single = images.length < 2
    if (lightboxPrev) lightboxPrev.hidden = single
    if (lightboxNext) lightboxNext.hidden = single
    if (lightboxView) {
      lightboxView.scrollTop = 0
      lightboxView.scrollLeft = 0
    }
    reserveLightboxSpace()
  }

  /**
   * The dialog is positioned out of flow, so it does not add to the page height Buzz's wrapper
   * measures to size the frame. While it is open, reserve in-flow height down to its bottom so
   * Buzz grows the frame instead of clipping it (normally a no-op: the answering view is already
   * 500px, the lightbox's height).
   */
  function reserveLightboxSpace(): void {
    if (!lightbox?.open) return
    const rootTop = root.getBoundingClientRect().top + window.scrollY
    const bottom = lightbox.getBoundingClientRect().bottom + window.scrollY
    const needed = Math.ceil(bottom - rootTop + 8)
    if (needed > (parseFloat(root.style.minHeight) || 0)) root.style.minHeight = `${needed}px`
  }

  /**
   * The lightbox covers the whole (500px) answering frame, or, inside an assessment template,
   * the template shows it over the whole Buzz page instead.
   */
  function openLightbox(index: number): void {
    if (hostTarget !== null) {
      const request: LightboxOpenRequest = {
        type: LIGHTBOX_OPEN,
        v: 1,
        index,
        images: images.map(({ src, width, height }) => ({ src, width, height })),
      }
      window.parent.postMessage(request, hostTarget)
      return
    }
    if (!lightbox) return
    showLightboxImage(index)
    if (typeof lightbox.showModal === 'function') lightbox.showModal()
    else lightbox.setAttribute('open', '')
    reserveLightboxSpace()
    lightboxClose?.focus()
  }

  function closeLightbox(): void {
    if (!lightbox) return
    if (typeof lightbox.close === 'function') lightbox.close()
    else lightbox.removeAttribute('open')
  }

  function stepLightbox(delta: number): void {
    if (images.length === 0) return
    showLightboxImage((lightboxIndex + delta + images.length) % images.length)
  }

  /** Inline trash-can icon (lid, handle, body with two slots), decorative: the button is labelled. */
  function trashIcon(): SVGSVGElement {
    const svg = document.createElementNS('http://www.w3.org/2000/svg', 'svg')
    svg.setAttribute('viewBox', '0 0 24 24')
    svg.setAttribute('width', '14')
    svg.setAttribute('height', '14')
    svg.setAttribute('aria-hidden', 'true')
    svg.setAttribute('focusable', 'false')
    const path = document.createElementNS('http://www.w3.org/2000/svg', 'path')
    path.setAttribute('fill', 'currentColor')
    path.setAttribute('fill-rule', 'evenodd')
    path.setAttribute('d', 'M9 2h6l1 2h4v2.5H4V4h4l1-2zM5.5 8h13l-1.2 14H6.7L5.5 8zm4 2.5v9h1.8v-9H9.5zm3.2 0v9h1.8v-9h-1.8z')
    svg.append(path)
    return svg
  }

  function removeImage(index: number): void {
    if (!editable || busy) return
    const next = images.filter((_image, i) => i !== index)
    if (save(serializeAnswer(next, null))) {
      images = next
      setStatus('')
      render()
    }
  }

  function loadBitmap(file: Blob): Promise<ImageBitmap> {
    if (typeof createImageBitmap !== 'function') return Promise.reject(new Error('Image decoding is not supported in this browser.'))
    return createImageBitmap(file)
  }

  /** Downscale to MAX_DIMENSION, then try PNG, WebP and JPEG, shrinking until it fits the budget. */
  async function encodeImage(file: Blob, budgetChars: number): Promise<ScreenshotImage> {
    const bitmap = await loadBitmap(file)
    try {
      let scale = Math.min(1, MAX_DIMENSION / Math.max(bitmap.width, bitmap.height))
      for (let attempt = 0; attempt < 6; attempt += 1) {
        const width = Math.max(1, Math.round(bitmap.width * scale))
        const height = Math.max(1, Math.round(bitmap.height * scale))
        const canvas = document.createElement('canvas')
        canvas.width = width
        canvas.height = height
        const context = canvas.getContext('2d')
        if (!context) throw new Error('This browser cannot process images.')
        context.fillStyle = '#ffffff'
        context.fillRect(0, 0, width, height)
        context.drawImage(bitmap, 0, 0, width, height)
        const encodings: Array<[string, number | undefined]> = [
          ['image/png', undefined],
          ['image/webp', 0.92],
          ['image/webp', 0.8],
          ['image/jpeg', 0.9],
          ['image/jpeg', 0.75],
        ]
        for (const [type, quality] of encodings) {
          const src = canvas.toDataURL(type, quality)
          // Browsers that cannot encode a type fall back to PNG; skip those duplicates.
          if (!src.startsWith(`data:${type};`)) continue
          if (src.length <= budgetChars && IMAGE_DATA_URL.test(src)) return { src, width, height }
        }
        scale *= 0.75
      }
      throw new Error('This image is too large even after shrinking it. Try cropping it.')
    } finally {
      bitmap.close()
    }
  }

  function isAcceptedImage(file: File): boolean {
    return ACCEPTED_TYPES.includes(file.type)
  }

  async function addFiles(files: File[]): Promise<void> {
    if (!editable || busy) return
    const accepted = files.filter(isAcceptedImage)
    const rejected = files.length - accepted.length
    const room = MAX_IMAGES - images.length
    if (room <= 0) {
      setStatus(`This question allows ${imageCount(MAX_IMAGES)}. Remove one before adding another.`, true)
      return
    }
    if (accepted.length === 0) {
      setStatus('Only PNG, JPEG, WebP or GIF images can be added.', true)
      return
    }
    busy = true
    render()
    const next = images.slice()
    const problems: string[] = []
    for (const file of accepted.slice(0, room)) {
      // Each image gets its share of the budget, but never more than the answer has left:
      // saved images may have been encoded under a different `max`.
      const remaining = MAX_ANSWER_CHARS - serializeAnswer(next, null).length - IMAGE_JSON_OVERHEAD
      const budget = Math.min(MAX_IMAGE_CHARS, remaining)
      if (budget < MIN_IMAGE_CHARS) {
        problems.push('There is no room left in this answer for another image. Remove an image first.')
        break
      }
      setStatus(`Processing image ${next.length + 1}...`)
      try {
        next.push(await encodeImage(file, budget))
      } catch (error) {
        problems.push(error instanceof Error ? error.message : 'An image could not be processed.')
      }
    }
    busy = false
    if (next.length !== images.length && serializeAnswer(next, null).length > MAX_ANSWER_CHARS) {
      // Defensive: never save past the answer budget; keep the existing images.
      setStatus('These images are too large to save together. Remove an image or add a smaller one.', true)
      render()
      return
    }
    if (next.length !== images.length) {
      if (!save(serializeAnswer(next, null))) {
        // save() already reported the error; keep the previous images and that message.
        render()
        return
      }
      images = next
    }
    const notes: string[] = []
    if (accepted.length > room) notes.push(`Only ${imageCount(room)} more fit (this question allows ${imageCount(MAX_IMAGES)}).`)
    if (rejected > 0) notes.push('Some files were skipped because they are not PNG, JPEG, WebP or GIF images.')
    notes.push(...problems)
    if (notes.length > 0) setStatus(notes.join(' '), true)
    else setStatus('')
    render()
  }

  function gradeSummary(): string {
    return current.score === null
      ? 'Not graded yet.'
      : `Current grade: ${formatScore(current.score)}${pointsPossible === null ? '' : ` / ${formatScore(pointsPossible)}`}.`
  }

  function renderGrade(): void {
    if (!gradePanel) return
    gradePanel.hidden = !isTeacherView || !connected
    if (gradeMax) gradeMax.textContent = pointsPossible === null ? '' : `/ ${formatScore(pointsPossible)}`
    if (gradeInput && pointsPossible !== null) gradeInput.max = String(pointsPossible)
    if (gradeCurrent) gradeCurrent.textContent = gradeSummary()
    // While an image is being processed its upload will save the answer without a score, so a
    // grade saved meanwhile would be silently lost: grading waits for processing to finish.
    if (gradeSave) gradeSave.disabled = busy
    if (gradeClear) gradeClear.disabled = busy || current.score === null
  }

  function saveGrade(): void {
    if (!gradeInput) return
    const text = gradeInput.value.trim()
    const points = Number(text)
    if (text === '' || !Number.isFinite(points) || points < 0 || (pointsPossible !== null && points > pointsPossible)) {
      setStatus(`Enter a score from 0 to ${pointsPossible === null ? 'the points possible' : formatScore(pointsPossible)}.`, true)
      return
    }
    if (save(withScore(current.data, points))) {
      setStatus(`Grade set to ${formatScore(points)}. Save the grading in Buzz if it asks.`)
      render()
      afterGradeChange()
    }
  }

  function clearGrade(): void {
    if (save(current.data)) {
      setStatus('Grade cleared.')
      render()
      afterGradeChange()
    }
  }

  function isFileDrag(event: DragEvent): boolean {
    return Array.from(event.dataTransfer?.types ?? []).includes('Files')
  }

  if (editable) {
    fileInput?.addEventListener('change', () => {
      const files = Array.from(fileInput.files ?? [])
      fileInput.value = ''
      void addFiles(files)
    })
  }
  // The whole frame is the drop target. Files dropped anywhere else would make the browser
  // try to open them in place of the question, so file drags are always cancelled and only
  // the answering view adds them. The dashed outline shows only during a drag.
  let dragDepth = 0
  document.addEventListener('dragenter', (event) => {
    if (!isFileDrag(event)) return
    event.preventDefault()
    dragDepth += 1
    if (editable) root.classList.add('abshot-dragover')
  })
  document.addEventListener('dragover', (event) => {
    if (!isFileDrag(event)) return
    event.preventDefault()
    if (event.dataTransfer) event.dataTransfer.dropEffect = editable ? 'copy' : 'none'
  })
  document.addEventListener('dragleave', (event) => {
    if (!isFileDrag(event)) return
    dragDepth = Math.max(0, dragDepth - 1)
    if (dragDepth === 0) root.classList.remove('abshot-dragover')
  })
  document.addEventListener('drop', (event) => {
    if (!isFileDrag(event)) return
    event.preventDefault()
    dragDepth = 0
    root.classList.remove('abshot-dragover')
    if (editable) void addFiles(Array.from(event.dataTransfer?.files ?? []))
  })
  if (lightbox) {
    lightboxClose?.addEventListener('click', closeLightbox)
    lightboxPrev?.addEventListener('click', () => stepLightbox(-1))
    lightboxNext?.addEventListener('click', () => stepLightbox(1))
    lightbox.addEventListener('keydown', (event) => {
      // Inside the scrollable image area, arrow keys scroll it; elsewhere they switch images.
      if (lightboxView && event.target instanceof Node && lightboxView.contains(event.target)) return
      if (event.key === 'ArrowLeft') stepLightbox(-1)
      else if (event.key === 'ArrowRight') stepLightbox(1)
      else if (event.key === 'Escape' && typeof lightbox.showModal !== 'function') closeLightbox()
    })
    // A click on the backdrop targets the dialog itself, outside its content box.
    lightbox.addEventListener('click', (event) => {
      if (event.target !== lightbox) return
      const box = lightbox.getBoundingClientRect()
      const inside = event.clientX >= box.left && event.clientX <= box.right && event.clientY >= box.top && event.clientY <= box.bottom
      if (!inside) closeLightbox()
    })
    lightboxImage?.addEventListener('load', reserveLightboxSpace)
    lightbox.addEventListener('close', () => {
      // Buzz never shrinks the frame, but drop the reservation so the content height is honest.
      root.style.minHeight = ''
      const opener = list?.querySelector<HTMLButtonElement>(`button.abshot-thumb[data-index="${lightboxIndex}"]`)
      opener?.focus()
    })
  }
  if (isTeacherView) {
    if (gradeInput && current.score !== null) gradeInput.value = formatScore(current.score)
    gradeSave?.addEventListener('click', saveGrade)
    gradeClear?.addEventListener('click', clearGrade)
  }
  if (current.unreadable && editable) {
    setStatus('Your saved answer could not be displayed. Adding an image will replace it.', true)
  }
  render()
  recordScreenWidths()
  window.addEventListener('resize', () => {
    recordScreenWidths()
    reserveLightboxSpace()
  })
  if (typeof ResizeObserver === 'function' && list) new ResizeObserver(recordScreenWidths).observe(list)

  /**
   * Print handoff (data-contracts "Buzz screenshot print handoff"). Chrome prints a frame as
   * one block cut at page edges, so an assessment template on the Buzz page can ask for the
   * screenshots and print them itself as ordinary images, which move to the next page whole.
   * Only the frame's own parent is answered, only in read-only views (the answer cannot change
   * underneath the copy), and only with images that passed `parseAnswer` validation. An
   * unreadable answer is not handed over, so the frame keeps printing its own note.
   *
   * Every frame announces itself (`abshot-print-ready`, no data) when it loads, so a template
   * greets and asks frames that load late too. Once asked, the frame resends the handoff after
   * every grade change, so a printed grade is never stale. A template's `abshot-host` greeting
   * keeps the answering view compact and moves the lightbox to the template page.
   */
  const handoffAvailable = (): boolean => !editable && connected && !current.unreadable
  let handoffTarget: string | null = null

  function sendPrintHandoff(): void {
    if (handoffTarget === null || !handoffAvailable()) return
    const reply: PrintHandoffReply = {
      type: PRINT_REPLY,
      v: 1,
      images: images.map(({ src, width, height }) => ({ src, width, height })),
      grade: isTeacherView ? gradeSummary() : null,
    }
    window.parent.postMessage(reply, handoffTarget)
  }
  afterGradeChange = sendPrintHandoff

  // Buzz's page has a real origin; an opaque (sandboxed) parent can only be addressed with '*'.
  const replyTarget = (origin: string): string => (origin === 'null' || origin === '' ? '*' : origin)

  function useFixedHeight(): void {
    if (hostTarget === null) root.classList.add('abshot-fixed-height')
  }

  if (window.parent === window) {
    useFixedHeight()
  } else {
    const hostTimer = editable ? window.setTimeout(useFixedHeight, HOST_WAIT_MS) : 0
    window.addEventListener('message', (event: MessageEvent<unknown>) => {
      if (event.source !== window.parent) return
      const message = event.data as { type?: unknown; v?: unknown; index?: unknown } | null
      if (typeof message !== 'object' || message === null || message.v !== 1) return
      if (message.type === PRINT_REQUEST) {
        handoffTarget = replyTarget(event.origin)
        sendPrintHandoff()
      } else if (message.type === HOST_HELLO && hostTarget === null && !root.classList.contains('abshot-fixed-height')) {
        // A template answered before the fixed height was applied: stay compact, use its lightbox.
        window.clearTimeout(hostTimer)
        hostTarget = replyTarget(event.origin)
        root.classList.add('abshot-hosted')
      } else if (message.type === LIGHTBOX_CLOSED && hostTarget !== null && typeof message.index === 'number') {
        list?.querySelector<HTMLButtonElement>(`.abshot-thumb[data-index="${String(Math.trunc(message.index))}"]`)?.focus()
      }
    })
    // Data-free announcement, so a template can greet and ask frames that load late too.
    window.parent.postMessage({ type: PRINT_READY, v: 1 }, '*')
  }
})()
