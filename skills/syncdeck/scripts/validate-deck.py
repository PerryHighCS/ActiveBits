#!/usr/bin/env python3
"""
validate-deck.py — Validate a SyncDeck/Reveal.js HTML presentation.

Usage:
    python3 validate-deck.py <path-or-url>
    python3 validate-deck.py <path> --renumber

    # File path
    python3 validate-deck.py Decks/CSP/Algorithms/my-deck.html

    # Dev-server URL (run `npm run dev` first)
    python3 validate-deck.py http://127.0.0.1:4173/CSP/Algorithms/my-deck.html

    # Auto-fix drifted "SLIDE NN" comment numbers (local file only)
    python3 validate-deck.py Decks/CSP/Algorithms/my-deck.html --renumber

The deck is read into an element tree with an HTML parser, so commented-out
markup, script text and <template> contents are never counted, attribute
quoting and character references are handled as a browser would, and slides
are found as the runtime finds them: the first `.reveal` element is the
wrapper, its first `.slides` descendant is the container, horizontal slides
are the container's `> section` children, and a stack's vertical slides are
its `> section` children. Sections with data-visibility="hidden" are removed
first, as Reveal removes them (unless showHiddenSlides is on).

Checks:
    - <section> tags nest properly: every section is closed by its own
      </section>, and no </section> appears without an open section. A
      self-closing <section/> stays open, as in browsers.
    - The slide structure is one the validator models exactly:
        - every section inside a top-level slide is a direct vertical child
          with no sections of its own (Reveal supports
          .slides > section > section);
        - there is only one .slides element;
        - shuffle is not configured (Reveal would reorder the slides);
        - no slides are hidden if a <script> mentions showHiddenSlides (the
          validator cannot tell whether they are shown).
      Configuration (shuffle, showHiddenSlides and the required setup calls)
      is read from live <script> text only, not comments or templates.
      --renumber refuses decks that fail this or the nesting check.
    - Every data-activity-options value is a JSON object (the runtime's
      JSON.parse rejects NaN/Infinity and replaces non-objects with {})
    - Required structural elements present: a .slides element inside a
      separate .reveal element, an element with id="storyboard",
      initSyncDeckReveal, standaloneHosting, revealOverrides
    - No two activities share an effective instance key. A slide's key is its
      trimmed data-activity-instance-key, or, when that is absent or blank,
      the {activityId}:{h}:{v} key the runtime derives from its position.
    - "<!-- SLIDE NN · ... -->" comments inside .reveal .slides match the
      number Reveal's slideNumber 'c/t' counter shows for the slide they
      precede. That counter counts every slide in document order, including
      vertical-stack children — a stack's children simply appear later in
      that same flattened sequence, so no separate h/v notation is needed for
      the comment to stay accurate — and skips slides marked
      data-visibility="uncounted". A stack's wrapper <section> is not a slide
      of its own, so a comment above a wrapper takes the number of the
      stack's first child. SLIDE comments outside the slides container are
      not checked.

--renumber rewrites every drifted "SLIDE NN" comment in place to match its
section's true flattened position and leaves all other comment text alone.
It's a no-op if numbering is already correct. Decks that don't use the
SLIDE-comment convention at all are skipped silently (no error, no warning).

Exit code:
    0 — all checks passed (warnings allowed)
    1 — one or more errors found
"""

import sys
import re
import json
import bisect
import argparse
from html.parser import HTMLParser


def load_html(source):
    if source.startswith('http://') or source.startswith('https://'):
        import urllib.request
        with urllib.request.urlopen(source) as resp:
            return resp.read().decode('utf-8')
    with open(source, encoding='utf-8') as f:
        return f.read()


def line_of(html, offset):
    return html.count('\n', 0, offset) + 1


VOID_ELEMENTS = frozenset(
    'area base br col embed hr img input link meta source track wbr'.split())
# Opening one of these closes a <p> open in button scope (with anything
# opened inside it), as in browsers, so an unclosed paragraph does not adopt
# the section that follows it.
CLOSES_P = frozenset(
    'address article aside blockquote details div dl fieldset figcaption figure '
    'footer form h1 h2 h3 h4 h5 h6 header hr main menu nav ol p pre section '
    'table ul'.split())
# Elements that bound "button scope" in the HTML parsing algorithm: a <p>
# outside one of these is not closed by a block start tag inside it.
BUTTON_SCOPE_BOUNDARIES = frozenset(
    'applet button caption html marquee object table td template th'.split())


# String.prototype.trim() strips ECMAScript WhiteSpace and LineTerminator
# characters, a different set from Python's str.strip() (which keeps U+FEFF
# and strips U+001C-U+001F and U+0085).
JS_WHITESPACE = ('\t\n\x0b\x0c\r \xa0\u1680\u2000\u2001\u2002\u2003\u2004\u2005\u2006'
                 '\u2007\u2008\u2009\u200a\u2028\u2029\u202f\u205f\u3000\ufeff')


def js_trim(value):
    return (value or '').strip(JS_WHITESPACE)


class Element:
    __slots__ = ('tag', 'attrs', 'classes', 'start', 'end', 'closed', 'parent', 'children',
                 'inert', 'removed')

    def __init__(self, tag, attrs, start, parent, inert=False):
        self.tag = tag
        self.attrs = attrs
        # Class tokens are separated by ASCII whitespace only.
        self.classes = re.split(r'[\t\n\f\r ]+', (attrs.get('class') or '').strip('\t\n\f\r '))
        self.start = start
        self.end = None       # offset where the element ends
        self.closed = False   # ended by its own closing tag
        self.parent = parent
        self.children = []
        self.inert = inert    # inside a <template>: not part of the live document
        self.removed = False  # removed by Reveal at init (hidden slide)

    def ancestors(self):
        node = self.parent
        while node is not None:
            yield node
            node = node.parent

    def child_sections(self):
        return [c for c in self.children if c.tag == 'section' and not c.removed]

    def is_live(self):
        """Part of the presentation Reveal runs: not template content, and not
        inside a slide Reveal removed."""
        return not any(e.inert or e.tag == 'template' or e.removed
                       for e in (self, *self.ancestors()))

    def live_descendant_sections(self):
        return [e for e in self.descendants() if e.tag == 'section' and e.is_live()]

    def descendants(self):
        for child in self.children:
            yield child
            yield from child.descendants()


class DeckParser(HTMLParser):
    """Build the deck's element tree and collect the facts the checks need.

    elements:     every element, in document order.
    stray_closes: offsets of </section> tags with no open section.
    comments:     (start_offset, end_offset, text, owner) for every comment
                  outside script text; owner is the element containing it.
    activity_options: (offset, value) for every data-activity-options
                  attribute, value decoded (None when the attribute is bare).
    has_storyboard: a live element carries id="storyboard" (any quoting).
    script_text:  the text of every live <script> element, joined. Checks
                  for deck configuration read this, so commented-out or
                  template examples do not count.

    Element ends follow the browser: a closing tag ends the innermost open
    element with that name and everything opened inside it; a closing tag
    with no open element of that name is ignored.
    """

    def __init__(self, html):
        super().__init__(convert_charrefs=True)
        self._line_starts = [0] + [m.end() for m in re.finditer('\n', html)]
        self.root = Element('#document', {}, 0, None)
        self._open = [self.root]
        self.elements = []
        self.stray_closes = []
        self.comments = []
        self.activity_options = []
        self.has_storyboard = False
        self._scripts = []
        self.feed(html)
        self.close()
        for element in self._open[1:]:
            element.end = len(html)
        self.script_text = '\n'.join(self._scripts)
        self.wrapper = next((e for e in self.elements
                             if 'reveal' in e.classes and not e.inert), None)
        self.hidden_sections = []
        if self.wrapper is not None:
            self._remove_hidden_slides()

    def _remove_hidden_slides(self):
        """Mirror Reveal's init: each section[data-visibility="hidden"] in the
        wrapper is removed, or its parent section when it is the only child."""
        self.hidden_sections = [e for e in self.wrapper.descendants()
                                if e.tag == 'section' and not e.inert
                                and e.attrs.get('data-visibility') == 'hidden']
        for section in self.hidden_sections:
            parent = section.parent
            # Reveal checks the parent's child count as it stands at this
            # step, after earlier removals.
            if parent.tag == 'section' and sum(not c.removed for c in parent.children) == 1:
                parent.removed = True
            else:
                section.removed = True

    def _offset(self):
        line, col = self.getpos()
        return self._line_starts[line - 1] + col

    def _pop_to(self, index, offset):
        for element in self._open[index:]:
            element.end = offset
        del self._open[index:]

    def handle_starttag(self, tag, attrs):
        offset = self._offset()
        attr_map = {}
        for name, value in attrs:
            attr_map.setdefault(name, value)  # browsers keep the first of repeated attributes
        inert = any(e.tag == 'template' for e in self._open)
        if attr_map.get('id') == 'storyboard' and not inert:
            self.has_storyboard = True
        if 'data-activity-options' in attr_map:
            self.activity_options.append((offset, attr_map['data-activity-options']))
        if tag in CLOSES_P:
            self._close_p_in_button_scope(offset)
        element = Element(tag, attr_map, offset, self._open[-1], inert)
        self._open[-1].children.append(element)
        self.elements.append(element)
        if tag not in VOID_ELEMENTS:
            self._open.append(element)

    def _close_p_in_button_scope(self, offset):
        for index in range(len(self._open) - 1, 0, -1):
            tag = self._open[index].tag
            if tag == 'p':
                self._pop_to(index, offset)
                return
            if tag in BUTTON_SCOPE_BOUNDARIES:
                return

    def handle_startendtag(self, tag, attrs):
        # Browsers ignore the slash on a non-void element: <section/> opens a
        # section that still needs its closing tag.
        self.handle_starttag(tag, attrs)

    def handle_endtag(self, tag):
        offset = self._offset()
        for index in range(len(self._open) - 1, 0, -1):
            if self._open[index].tag == tag:
                self._open[index].closed = True
                self._pop_to(index, offset)
                return
        if tag == 'section':
            self.stray_closes.append(offset)

    def handle_data(self, data):
        current = self._open[-1]
        if current.tag == 'script' and not current.inert:
            self._scripts.append(data)

    def handle_comment(self, data):
        start = self._offset()
        self.comments.append((start, start + len('<!--') + len(data) + len('-->'), data,
                              self._open[-1]))


def slides_container(parsed):
    """The runtime's slides container: the first `.slides` descendant of the
    first `.reveal` element, or None (the runtime throws without one)."""
    if parsed.wrapper is None:
        return None
    return next((e for e in parsed.wrapper.descendants()
                 if 'slides' in e.classes and not e.inert), None)


def deck_slides(parsed):
    """The deck's slides in Reveal order, as (element, h, v) tuples, after
    hidden slides are removed.

    Horizontal slides are the container's direct <section> children; a
    horizontal slide with direct <section> children is a stack, and its
    children are the slides. Sections anywhere else are not slides.
    """
    container = slides_container(parsed)
    if container is None:
        return []
    slides = []
    for h, horizontal in enumerate(container.child_sections()):
        verticals = horizontal.child_sections()
        if verticals:
            slides.extend((vertical, h, v) for v, vertical in enumerate(verticals))
        else:
            slides.append((horizontal, h, 0))
    return slides


def section_nesting_errors(html, parsed):
    """Errors for <section> tags that do not nest: a closing tag with no open
    section, or a section not ended by its own closing tag (left open, or
    ended implicitly by an ancestor's closing tag). Slide numbers are
    meaningless, and --renumber refuses to run, while any are present."""
    errors = [f'Unbalanced <section> tags: </section> at line {line_of(html, offset)} '
              'closes no open section' for offset in parsed.stray_closes]
    unclosed = [e for e in parsed.elements if e.tag == 'section' and not e.closed]
    if unclosed:
        lines = ', '.join(str(line_of(html, e.start)) for e in unclosed)
        errors.append(f'Unbalanced <section> tags: {len(unclosed)} section(s) never closed '
                      f'(opened at line {lines})')
    return errors


def slide_model_errors(html, parsed):
    """Errors for decks whose slide positions the validator cannot model
    exactly: bad <section> nesting, a section inside a slide that is not a
    direct vertical child of a top-level slide, more than one .slides
    element, shuffling, or hidden slides when showHiddenSlides may be on.
    Slide numbers and derived activity keys are unreliable, and --renumber
    refuses to run, while any are present."""
    errors = section_nesting_errors(html, parsed)
    container = slides_container(parsed)
    # Reveal treats any section inside a horizontal slide as part of its stack
    # (for numbering and v indexes), but navigates only direct children. The
    # two agree only when every such section is a direct child with no
    # sections of its own.
    for horizontal in (container.child_sections() if container else []):
        verticals = set(horizontal.child_sections())
        for nested in horizontal.live_descendant_sections():
            if nested not in verticals:
                errors.append(f'Unsupported slide structure: <section> at line {line_of(html, nested.start)} '
                              'is inside a slide but is not a direct vertical child of a top-level '
                              'slide; Reveal supports only .slides > section > section')
    if container is not None:
        for extra in parsed.wrapper.descendants():
            if extra is not container and 'slides' in extra.classes and extra.is_live():
                errors.append(f'Unsupported slide structure: another .slides element at line '
                              f'{line_of(html, extra.start)}; Reveal and SyncDeck select '
                              '.slides > section across the whole .reveal element')
    if (re.search(r'\bshuffle\b["\']?\s*:(?!\s*false\b)', parsed.script_text)
            or any('data-shuffle' in e.attrs and e.is_live() for e in parsed.elements)):
        errors.append('Unsupported slide structure: the deck configures shuffle, so Reveal '
                      'reorders slides and their positions do not follow the source')
    if parsed.hidden_sections and 'showHiddenSlides' in parsed.script_text:
        errors.append('Unsupported slide structure: the deck hides slides with '
                      'data-visibility="hidden" and mentions showHiddenSlides, so the '
                      'validator cannot tell which slides Reveal shows')
    return errors


def reveal_slide_numbers(parsed):
    """{slide element: the number Reveal's 'c' counter shows on it}: the count
    of counted slides before it, plus one unless the slide itself is
    data-visibility="uncounted" (Reveal adds 0 for those). A top-level
    slide with the stack class is shown but never counted for later slides."""
    numbers, counted = {}, 0
    container = slides_container(parsed)
    for slide, _, _ in deck_slides(parsed):
        if slide.attrs.get('data-visibility') == 'uncounted':
            numbers[slide] = counted
            continue
        numbers[slide] = counted + 1
        # Reveal never counts a top-level slide with the stack class toward
        # later slides, even one with no children.
        if not (slide.parent is container and 'stack' in slide.classes):
            counted += 1
    return numbers


def deck_activities(parsed):
    """(offset, effective_instance_key) for every slide with a non-blank
    data-activity-id, keyed as the runtime keys it."""
    activities = []
    for slide, h, v in deck_slides(parsed):
        activity_id = js_trim(slide.attrs.get('data-activity-id'))
        if activity_id:
            explicit_key = js_trim(slide.attrs.get('data-activity-instance-key'))
            activities.append((slide.start, explicit_key or f'{activity_id}:{h}:{v}'))
    return activities


def _reject_json_constant(name):
    """json.loads accepts NaN and ±Infinity; JSON.parse in the runtime does not."""
    raise ValueError(f'{name} is not valid JSON')


def check_slide_numbering(html, parsed=None):
    """Find every '<!-- ... SLIDE NN ... -->' comment and compare NN against
    the slide it precedes (a vertical stack's wrapper section is skipped, as
    Reveal skips it).

    The number is the one Reveal shows for that slide (see
    reveal_slide_numbers).

    Returns (comments, mismatches): comments is every SLIDE-comment found
    (each a dict with comment_number/expected_number/line/offset/width);
    mismatches is the subset whose comment_number is wrong. A comment outside
    the live slides container (including one in <template> content or in a
    removed slide), or after its last slide, has expected_number None.
    Slides not ended by their own closing tag are not numbered; the nesting
    check reports them.
    """
    parsed = parsed or DeckParser(html)
    container = slides_container(parsed)
    numbers = reveal_slide_numbers(parsed)
    slides = [slide for slide, _, _ in deck_slides(parsed) if slide.closed]
    slide_starts = [slide.start for slide in slides]
    comments = []
    for start, end, text, owner in parsed.comments:
        num_match = re.search(r'\bSLIDE\s+(\d+)\b', text)
        if not num_match:
            continue
        # Only comments in the live part of the container are slide labels;
        # comments in <template> content or a removed slide are not.
        inside = (container is not None and owner.is_live()
                  and (owner is container or container in owner.ancestors()))
        # The first slide starting at or after the comment's end; a slide
        # that touches the comment counts the same as one after whitespace.
        idx = bisect.bisect_left(slide_starts, end)
        expected_number = numbers[slides[idx]] if inside and idx < len(slides) else None
        comments.append({
            'comment_number': int(num_match.group(1)),
            'expected_number': expected_number,
            'line': line_of(html, start),
            'offset': start + len('<!--') + num_match.start(1),
            'width': len(num_match.group(1)),
        })
    mismatches = [
        c for c in comments
        if c['expected_number'] is not None and c['comment_number'] != c['expected_number']
    ]
    return comments, mismatches


def renumber_slides(html, mismatches):
    """Rewrite drifted 'SLIDE NN' numbers in place. Returns new html."""
    for m in sorted(mismatches, key=lambda c: c['offset'], reverse=True):
        new_text = f"{m['expected_number']:02d}"
        start, end = m['offset'], m['offset'] + m['width']
        html = html[:start] + new_text + html[end:]
    return html


def validate(html):
    """Run every check. Returns (oks, warnings, errors), lists of messages."""
    parsed = DeckParser(html)
    oks, warnings, errors = [], [], []

    # ── Slide count ────────────────────────────────────────────────────
    model_errors = slide_model_errors(html, parsed)
    errors.extend(model_errors)
    if not model_errors:
        oks.append(f'Slides: {len(deck_slides(parsed))}')

    # ── Activity options JSON ──────────────────────────────────────────
    oks.append(f'Activity option blocks: {len(parsed.activity_options)}')
    for idx, (offset, raw) in enumerate(parsed.activity_options, 1):
        where = f'activity-options block {idx} (line {line_of(html, offset)})'
        if raw is None:
            errors.append(f'Empty {where}: the attribute has no value')
            continue
        try:
            options = json.loads(raw, parse_constant=_reject_json_constant)
        except (json.JSONDecodeError, ValueError) as e:
            errors.append(f'Invalid JSON in {where}: {e}')
            continue
        if not isinstance(options, dict):
            # The runtime keeps only a JSON object; anything else becomes {}.
            errors.append(f'Invalid {where}: expected a JSON object, got {type(options).__name__}')

    # ── Required structural elements ───────────────────────────────────
    if slides_container(parsed) is not None:
        oks.append('.reveal .slides container')
    else:
        errors.append('Missing required element: a .slides element inside a .reveal element')
    if parsed.has_storyboard:
        oks.append('#storyboard element')
    else:
        errors.append('Missing required element: an element with id="storyboard"')
    for pattern in ('initSyncDeckReveal', 'standaloneHosting', 'revealOverrides'):
        if pattern in parsed.script_text:
            oks.append(pattern)
        else:
            errors.append(f'Missing required element: {pattern} (pattern: {pattern!r})')

    # ── Activity instance keys ─────────────────────────────────────────
    # Sessions are stored under the effective key (explicit override or the
    # derived {activityId}:{h}:{v}), so any two activities with the same
    # effective key share one session, whichever way each key was made.
    lines_by_key = {}
    activities = deck_activities(parsed)
    for offset, key in activities:
        lines_by_key.setdefault(key, []).append(line_of(html, offset))
    duplicates = {k: lines for k, lines in lines_by_key.items() if len(lines) > 1}
    for key, lines in sorted(duplicates.items()):
        errors.append(
            f'Duplicate activity instance key {key!r} (lines {", ".join(map(str, lines))}): '
            'these activities would share one session'
        )
    if not duplicates:
        oks.append(f'Activities: {len(activities)}, all with distinct instance keys')

    # ── Slide comment numbering ────────────────────────────────────────
    comments, mismatches = check_slide_numbering(html, parsed)
    if comments:
        if mismatches:
            for m in mismatches:
                errors.append(
                    f"Slide comment numbering: line {m['line']} says SLIDE {m['comment_number']:02d} "
                    f"but its <section> is actually slide {m['expected_number']} in document order "
                    f"(run with --renumber to fix)"
                )
        else:
            oks.append(f'Slide comment numbering ({len(comments)} comments)')

    return oks, warnings, errors


def main():
    parser = argparse.ArgumentParser(
        description='Validate (and optionally renumber) a SyncDeck/Reveal.js presentation.')
    parser.add_argument('source', help='Local file path or dev-server URL')
    parser.add_argument('--renumber', action='store_true',
                         help='Rewrite drifted "SLIDE NN" comment numbers in place (local files only).')
    args = parser.parse_args()

    source = args.source
    try:
        html = load_html(source)
    except Exception as e:
        print(f'ERR Could not load "{source}": {e}', file=sys.stderr)
        sys.exit(1)

    if args.renumber:
        if source.startswith('http://') or source.startswith('https://'):
            print('ERR --renumber requires a local file path, not a URL.', file=sys.stderr)
            sys.exit(1)
        parsed = DeckParser(html)
        model_errors = slide_model_errors(html, parsed)
        if model_errors:
            for e in model_errors:
                print(f'ERR {e}', file=sys.stderr)
            print('ERR Fix the slide structure before renumbering; nothing was changed.', file=sys.stderr)
            sys.exit(1)
        _, mismatches = check_slide_numbering(html, parsed)
        if not mismatches:
            print('OK  Slide comment numbering already correct. Nothing to renumber.')
            sys.exit(0)
        for m in sorted(mismatches, key=lambda c: c['offset']):
            print(f"Renumbering line {m['line']}: SLIDE {m['comment_number']:02d} -> SLIDE {m['expected_number']:02d}")
        with open(source, 'w', encoding='utf-8') as f:
            f.write(renumber_slides(html, mismatches))
        print(f'Renumbered {len(mismatches)} slide comment(s) in {source}.')
        sys.exit(0)

    oks, warnings, errors = validate(html)
    for ok in oks:
        print(f'OK  {ok}')

    # ── Summary ────────────────────────────────────────────────────────
    print()
    for w in warnings:
        print(f'WRN {w}')
    for e in errors:
        print(f'ERR {e}')

    if not errors and not warnings:
        print('All checks passed.')
    elif not errors:
        print(f'No errors. {len(warnings)} warning(s) above.')
    else:
        print(f'{len(errors)} error(s) found.')
        sys.exit(1)


if __name__ == '__main__':
    main()
