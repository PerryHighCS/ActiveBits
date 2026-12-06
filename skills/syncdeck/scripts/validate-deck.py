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

The deck is read with an HTML parser, so commented-out markup and script text
are never counted as slides, and attribute quoting and character references
are handled as a browser would.

Checks:
    - Balanced <section> open/close tags (each leaf pair = one slide)
    - Every data-activity-options value is a JSON object (the runtime's
      JSON.parse rejects NaN/Infinity and replaces non-objects with {})
    - Required structural elements present: a .reveal .slides container,
      an element with id="storyboard",
      initSyncDeckReveal, standaloneHosting, revealOverrides
    - <section> tags nest properly: no closing tag before its opening tag,
      none left open (a self-closing <section/> stays open, as in browsers)
    - Slides, slide numbers and activity positions count only the sections
      inside .reveal .slides, as the runtime does
    - No two activities share an effective instance key. A slide's key is its
      trimmed data-activity-instance-key, or, when that is absent or blank,
      the {activityId}:{h}:{v} key the runtime derives from its position.
    - "<!-- SLIDE NN · ... -->" comments match the flattened position of the
      <section> they precede. This mirrors Reveal's slideNumber 'c/t'
      counter, which counts every leaf <section> in document order,
      including nested vertical-stack children — a stack's children simply
      appear later in that same flattened sequence, so no separate h/v
      notation is needed for the comment to stay accurate. A stack's wrapper
      <section> is not a slide of its own, so a comment above a wrapper
      takes the number of the stack's first child.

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


class DeckParser(HTMLParser):
    """Collect the markup facts the checks need, with source offsets.

    Slides are the <section> elements inside the `.reveal .slides` container,
    as in the runtime; sections elsewhere still count for the nesting check.

    section_events: (offset, is_closing) for every live <section> tag.
    slide_events:   the same, for slide sections only.
    stray_closes:   offsets of </section> tags with no open section.
    has_slides_container: a `.slides` element inside a `.reveal` element.
    comments:       (start_offset, end_offset, text) for every live comment.
    activity_options: (offset, value) for every data-activity-options
                    attribute, value decoded (None when the attribute is bare).
    activities:     (offset, effective_instance_key) for every slide section
                    with a non-blank data-activity-id, keyed as the runtime
                    keys it ({activityId}:{h}:{v}, h and v counted among
                    slide sections).
    has_storyboard: an element carries id="storyboard" (any quoting).
    """

    def __init__(self, html):
        super().__init__(convert_charrefs=True)
        self._line_starts = [0] + [m.end() for m in re.finditer('\n', html)]
        self.section_events = []
        self.slide_events = []
        self.stray_closes = []
        self.has_slides_container = False
        # Open .reveal / .slides elements: [tag, kind, same_tag_depth, opener].
        # The depth counts same-named tags opened inside, so the container's
        # own closing tag can be told apart from a nested one; opener ties
        # the entries of one element (it may be both .reveal and .slides).
        self._containers = []
        self._tag_serial = 0
        self._open_sections = []  # per open <section>: is it a slide?
        self.comments = []
        self.activity_options = []
        self.activities = []
        self.has_storyboard = False
        self.depth = 0  # open <section> count; 0 after a balanced deck
        self._h = -1    # index of the current top-level slide section
        self._v = -1    # index of the current child within that slide
        self.feed(html)
        self.close()

    def _offset(self):
        line, col = self.getpos()
        return self._line_starts[line - 1] + col

    def handle_starttag(self, tag, attrs):
        offset = self._offset()
        attr_map = dict(attrs)
        if attr_map.get('id') == 'storyboard':
            self.has_storyboard = True
        if 'data-activity-options' in attr_map:
            self.activity_options.append((offset, attr_map['data-activity-options']))
        self._open_container(tag, (attr_map.get('class') or '').split())
        if tag != 'section':
            return
        self.section_events.append((offset, False))
        self.depth += 1
        is_slide = self._in_slides()
        self._open_sections.append(is_slide)
        if not is_slide:
            return
        self.slide_events.append((offset, False))
        slide_depth = sum(self._open_sections)
        if slide_depth == 1:
            self._h, self._v = self._h + 1, -1
        elif slide_depth == 2:
            self._v += 1
        activity_id = (attr_map.get('data-activity-id') or '').strip()
        if activity_id:
            explicit_key = (attr_map.get('data-activity-instance-key') or '').strip()
            key = explicit_key or f'{activity_id}:{self._h}:{max(self._v, 0)}'
            self.activities.append((offset, key))

    def handle_startendtag(self, tag, attrs):
        # Browsers ignore the slash on a non-void element: <section/> opens a
        # section that still needs its closing tag. Void elements have no
        # closing tag either way.
        self.handle_starttag(tag, attrs)

    def handle_endtag(self, tag):
        self._close_container(tag)
        if tag != 'section':
            return
        offset = self._offset()
        if self.depth == 0:
            self.stray_closes.append(offset)
            return
        self.section_events.append((offset, True))
        self.depth -= 1
        if self._open_sections.pop():
            self.slide_events.append((offset, True))

    def _in_slides(self):
        return any(c[1] == 'slides' for c in self._containers)

    def _open_container(self, tag, classes):
        self._tag_serial += 1
        for container in self._containers:
            if container[0] == tag:
                container[2] += 1
        if 'reveal' in classes:
            self._containers.append([tag, 'reveal', 0, self._tag_serial])
        if 'slides' in classes and any(c[1] == 'reveal' for c in self._containers):
            self._containers.append([tag, 'slides', 0, self._tag_serial])
            self.has_slides_container = True

    def _close_container(self, tag):
        same = [c for c in self._containers if c[0] == tag]
        if not same:
            return
        if same[-1][2] == 0:
            # The innermost container itself closes: drop its entries.
            opener = same[-1][3]
            self._containers = [c for c in self._containers if c[3] != opener]
        for container in self._containers:
            if container[0] == tag:
                container[2] -= 1

    def handle_comment(self, data):
        start = self._offset()
        self.comments.append((start, start + len('<!--') + len(data) + len('-->'), data))


def _reject_json_constant(name):
    """json.loads accepts NaN and ±Infinity; JSON.parse in the runtime does not."""
    raise ValueError(f'{name} is not valid JSON')


def leaf_section_starts(parsed):
    """Offsets of leaf sections: an opening tag whose next section tag closes
    it. Wrappers of vertical stacks are not slides, and neither is an opening
    tag that is never closed. Only slide sections count. (Stray closing tags
    are not recorded, so each closing event closes the most recent open
    section.)"""
    events = parsed.slide_events
    return [pos for (pos, closing), nxt in zip(events, events[1:] + [(None, False)])
            if not closing and nxt[1]]


def section_nesting_errors(html, parsed):
    """Errors for <section> tags that do not nest: a closing tag with no open
    section, or sections never closed. Slide numbers are meaningless, and
    --renumber refuses to run, while any are present."""
    errors = [f'Unbalanced <section> tags: </section> at line {line_of(html, offset)} '
              'closes no open section' for offset in parsed.stray_closes]
    if parsed.depth:
        errors.append(f'Unbalanced <section> tags: {parsed.depth} section(s) never closed')
    return errors


def check_slide_numbering(html, parsed=None):
    """Find every '<!-- ... SLIDE NN ... -->' comment and compare NN against
    the 1-based rank, in document order, of the leaf <section> it precedes
    (a vertical stack's wrapper section is skipped, as Reveal skips it).

    Returns (comments, mismatches): comments is every SLIDE-comment found
    (each a dict with comment_number/expected_number/line/offset/width);
    mismatches is the subset whose comment_number is wrong.
    """
    parsed = parsed or DeckParser(html)
    section_starts = leaf_section_starts(parsed)
    comments = []
    for start, end, text in parsed.comments:
        num_match = re.search(r'\bSLIDE\s+(\d+)\b', text)
        if not num_match:
            continue
        # The first section starting at or after the comment's end; a
        # section that touches the comment counts the same as one after
        # whitespace.
        idx = bisect.bisect_left(section_starts, end)
        expected_number = idx + 1 if idx < len(section_starts) else None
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
    opens = sum(1 for _, closing in parsed.section_events if not closing)
    nesting_errors = section_nesting_errors(html, parsed)
    errors.extend(nesting_errors)
    if not nesting_errors:
        oks.append(f'Slides: {len(leaf_section_starts(parsed))} ({opens} <section> tags)')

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
    if parsed.has_slides_container:
        oks.append('.reveal .slides container')
    else:
        errors.append('Missing required element: a .slides element inside a .reveal element')
    if parsed.has_storyboard:
        oks.append('#storyboard element')
    else:
        errors.append('Missing required element: an element with id="storyboard"')
    for pattern in ('initSyncDeckReveal', 'standaloneHosting', 'revealOverrides'):
        if pattern in html:
            oks.append(pattern)
        else:
            errors.append(f'Missing required element: {pattern} (pattern: {pattern!r})')

    # ── Activity instance keys ─────────────────────────────────────────
    # Sessions are stored under the effective key (explicit override or the
    # derived {activityId}:{h}:{v}), so any two activities with the same
    # effective key share one session, whichever way each key was made.
    lines_by_key = {}
    for offset, key in parsed.activities:
        lines_by_key.setdefault(key, []).append(line_of(html, offset))
    duplicates = {k: lines for k, lines in lines_by_key.items() if len(lines) > 1}
    for key, lines in sorted(duplicates.items()):
        errors.append(
            f'Duplicate activity instance key {key!r} (lines {", ".join(map(str, lines))}): '
            'these activities would share one session'
        )
    if not duplicates:
        oks.append(f'Activities: {len(parsed.activities)}, all with distinct instance keys')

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
        nesting_errors = section_nesting_errors(html, parsed)
        if nesting_errors:
            for e in nesting_errors:
                print(f'ERR {e}', file=sys.stderr)
            print('ERR Fix the <section> nesting before renumbering; nothing was changed.', file=sys.stderr)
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
