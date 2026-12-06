"""Tests for validate-deck.py. Run: python3 -m unittest discover -s scripts/tests"""

import importlib.util
import pathlib
import unittest

_SCRIPT = pathlib.Path(__file__).resolve().parents[1] / 'validate-deck.py'
_spec = importlib.util.spec_from_file_location('validate_deck', _SCRIPT)
validate_deck = importlib.util.module_from_spec(_spec)
_spec.loader.exec_module(validate_deck)

REQUIRED = (
    '<div id="storyboard"></div>'
    '<script>initSyncDeckReveal({ standaloneHosting: true, revealOverrides: {} });</script>'
)


def deck(slides, head='', storyboard=REQUIRED):
    return (f'<html><body>{head}<div class="reveal"><div class="slides">{slides}</div></div>'
            f'{storyboard}</body></html>')


def numbering(html):
    comments, mismatches = validate_deck.check_slide_numbering(html)
    return [(c['comment_number'], c['expected_number']) for c in comments], mismatches


class SlideNumberingTest(unittest.TestCase):
    def test_only_sections_in_the_slides_container_count(self):
        html = deck('<!-- SLIDE 01 --><section>A</section><div class="note"><div>x</div></div>'
                    '<!-- SLIDE 02 --><section>B</section>',
                    head='<!-- SLIDE 09 --><section>Intro outside the deck</section>')
        found, _ = numbering(html)
        self.assertEqual(found, [(9, None), (1, 1), (2, 2)])

    def test_only_direct_child_sections_are_slides(self):
        cases = [
            ('section inside a wrapping div',
             '<div><section>Wrapped</section></div><!-- SLIDE 01 --><section>A</section>',
             [(1, 1)]),
            ('unclosed paragraph before a section',
             '<p>note<!-- SLIDE 01 --><section>A</section><!-- SLIDE 02 --><section>B</section>',
             [(1, 1), (2, 2)]),
            ('paragraph closed through an inline child',
             '<p><span>note<!-- SLIDE 01 --><section>A</section><!-- SLIDE 02 --><section>B</section>',
             [(1, 1), (2, 2)]),
            ('paragraph outside a button is not closed from inside it',
             '<!-- SLIDE 01 --><section>A</section><p><button>x<section>in button</section></button></p>'
             '<!-- SLIDE 02 --><section>B</section>',
             [(1, 1), (2, 2)]),
            ('sections inside a template are not slides',
             '<template><section>T</section></template><!-- SLIDE 01 --><section>A</section>',
             [(1, 1)]),
            ('hidden slide is removed',
             '<!-- SLIDE 01 --><section>A</section><section data-visibility="hidden">H</section>'
             '<!-- SLIDE 02 --><section>B</section>',
             [(1, 1), (2, 2)]),
            ('only hidden child removes its stack',
             '<section><section data-visibility="hidden">H</section></section>'
             '<!-- SLIDE 01 --><section><section>A</section><section data-visibility="hidden">H2</section></section>',
             [(1, 1)]),
            ('uncounted slide shows the count before it',
             '<!-- SLIDE 01 --><section>A</section><!-- SLIDE 01 --><section data-visibility="uncounted">U</section>'
             '<!-- SLIDE 02 --><section>B</section>',
             [(1, 1), (1, 1), (2, 2)]),
            ('childless .stack slide is shown but not counted',
             '<!-- SLIDE 01 --><section class="stack">A</section><!-- SLIDE 01 --><section>B</section>',
             [(1, 1), (1, 1)]),
            ('stack with only hidden children is removed',
             '<section><section data-visibility="hidden">H1</section><section data-visibility="hidden">H2</section></section>'
             '<!-- SLIDE 01 --><section>A</section>',
             [(1, 1)]),
            ('comments in a template or a removed slide are not labels',
             '<template><!-- SLIDE 99 --></template><section data-visibility="hidden"><!-- SLIDE 98 --></section>'
             '<!-- SLIDE 01 --><section>A</section>',
             [(99, None), (98, None), (1, 1)]),
        ]
        for description, slides, expected in cases:
            with self.subTest(description):
                found, _ = numbering(deck(slides))
                self.assertEqual(found, expected)

    def test_unsupported_structures(self):
        print('[TEST] expecting unsupported slide structure errors')
        cases = [
            ('section inside a vertical slide',
             '<section><section>A<section>inner</section></section></section>',
             ['Unsupported slide structure: <section> at line 1 is inside a slide but is not a direct '
              'vertical child of a top-level slide; Reveal supports only .slides > section > section']),
            ('section inside a vertical slide through a wrapper',
             '<section><section>A<div><section>X</section></div></section><section>B</section></section>',
             ['Unsupported slide structure: <section> at line 1 is inside a slide but is not a direct '
              'vertical child of a top-level slide; Reveal supports only .slides > section > section']),
            ('section inside a top-level slide through a wrapper',
             '<section>A<div><section>X</section></div></section>',
             ['Unsupported slide structure: <section> at line 1 is inside a slide but is not a direct '
              'vertical child of a top-level slide; Reveal supports only .slides > section > section']),
            ('template and hidden sections inside a slide are fine',
             '<section>A<template><section>T</section></template></section>'
             '<section><section>B</section><section data-visibility="hidden">H</section></section>', []),
            ('hidden slides with showHiddenSlides mentioned',
             '<section>A</section><section data-visibility="hidden">H</section>'
             '<script>Reveal.configure({ showHiddenSlides: true })</script>',
             ['Unsupported slide structure: the deck hides slides with data-visibility="hidden" and '
              'mentions showHiddenSlides, so the validator cannot tell which slides Reveal shows']),
            ('second .slides element',
             '<section>A</section></div><div class="slides"><section>B</section>',
             ['Unsupported slide structure: another .slides element at line 1; Reveal and SyncDeck '
              'select .slides > section across the whole .reveal element']),
            ('shuffle configured',
             '<section>A</section><script>initSyncDeckReveal({ revealOverrides: { shuffle: true } })</script>',
             ['Unsupported slide structure: the deck configures shuffle, so Reveal reorders slides '
              'and their positions do not follow the source']),
            ('shuffle only in an HTML comment is fine',
             '<section>A</section><!-- Reveal.configure({shuffle:true}) -->', []),
            ('shuffle only in a template script is fine',
             '<section>A</section><template><script>Reveal.configure({shuffle:true})</script></template>', []),
            ('data-shuffle only in a template is fine',
             '<section>A</section><template><div data-shuffle></div></template>', []),
            ('shuffle: false is fine',
             '<section>A</section><script>Reveal.configure({ shuffle: false })</script>', []),
            ('showHiddenSlides without hidden slides is fine',
             '<section>A</section><script>Reveal.configure({ showHiddenSlides: true })</script>', []),
        ]
        for description, slides, expected in cases:
            with self.subTest(description):
                self.assertEqual(validate_deck.validate(deck(slides))[2], expected)

    def test_renumber_leaves_outside_comments_alone(self):
        html = deck('<!-- SLIDE 03 --><section>A</section>', head='<!-- SLIDE 09 · not a slide -->')
        _, mismatches = validate_deck.check_slide_numbering(html)
        fixed = validate_deck.renumber_slides(html, mismatches)
        self.assertIn('<!-- SLIDE 09 · not a slide -->', fixed)
        self.assertIn('<!-- SLIDE 01 -->', fixed)

    def test_comment_numbers_follow_leaf_sections(self):
        cases = [
            # (description, slides markup, expected [(comment, expected)])
            ('whitespace between comment and section',
             '<!-- SLIDE 01 --> <section>A</section>\n<!-- SLIDE 02 -->\n<section>B</section>',
             [(1, 1), (2, 2)]),
            ('comment touching its section',
             '<!-- SLIDE 01 --><section>A</section><!-- SLIDE 02 --><section>B</section>',
             [(1, 1), (2, 2)]),
            ('commented-out section before the first slide',
             '<!-- <section>Old</section> --><!-- SLIDE 01 --><section>A</section>',
             [(1, 1)]),
            ('section inside script text',
             '<script>const t = "<section>x</section>";</script><!-- SLIDE 01 --><section>A</section>',
             [(1, 1)]),
            ('stack wrapper takes its first child number',
             '<!-- SLIDE 01 --><section>A</section>'
             '<!-- SLIDE 02 --><section><section>B1</section><!-- SLIDE 03 --><section>B2</section></section>',
             [(1, 1), (2, 2), (3, 3)]),
            ('drifted comment',
             '<!-- SLIDE 01 --><section>A</section><!-- SLIDE 05 --><section>B</section>',
             [(1, 1), (5, 2)]),
            ('unclosed final section is not a slide',
             '<!-- SLIDE 01 --><section>A</section><!-- SLIDE 05 --><section>B',
             [(1, 1), (5, None)]),
            ('unclosed wrapper around a closed child',
             '<!-- SLIDE 01 --><section><!-- SLIDE 01 --><section>A</section>',
             [(1, 1), (1, 1)]),
            ('self-closing section stays open',
             # <section/> wraps B, so B is the only slide.
             '<!-- SLIDE 01 --><section/><!-- SLIDE 02 --><section>B</section>',
             [(1, 1), (2, 1)]),
            ('comment after the last section',
             '<section>A</section><!-- SLIDE 09 -->',
             [(9, None)]),
        ]
        for description, slides, expected in cases:
            with self.subTest(description):
                found, _ = numbering(deck(slides))
                self.assertEqual(found, expected)

    def test_renumber_rewrites_only_drifted_numbers(self):
        html = deck('<!-- SLIDE 01 · Intro --><section>A</section><!-- SLIDE 7 · Body --><section>B</section>')
        _, mismatches = validate_deck.check_slide_numbering(html)
        fixed = validate_deck.renumber_slides(html, mismatches)
        self.assertIn('<!-- SLIDE 01 · Intro -->', fixed)
        self.assertIn('<!-- SLIDE 02 · Body -->', fixed)
        self.assertEqual(validate_deck.check_slide_numbering(fixed)[1], [])

    def test_renumber_offsets_survive_multiline_and_entities(self):
        html = deck('<p title="a &amp; b">x</p>\r\n<!--\n  SLIDE 3\n-->\n<section>A</section>')
        _, mismatches = validate_deck.check_slide_numbering(html)
        fixed = validate_deck.renumber_slides(html, mismatches)
        self.assertIn('<!--\n  SLIDE 01\n-->', fixed)


class RenumberCliTest(unittest.TestCase):
    def run_renumber(self, html):
        import subprocess, sys, tempfile, os
        with tempfile.TemporaryDirectory() as tmp:
            path = os.path.join(tmp, 'deck.html')
            with open(path, 'w', encoding='utf-8') as f:
                f.write(html)
            result = subprocess.run([sys.executable, str(_SCRIPT), path, '--renumber'],
                                    capture_output=True, text=True)
            with open(path, encoding='utf-8') as f:
                return result, f.read()

    def test_refuses_to_renumber_invalid_nesting(self):
        print('[TEST] expecting --renumber to refuse an unclosed section')
        html = deck('<!-- SLIDE 05 --><section>A')
        result, after = self.run_renumber(html)
        self.assertEqual(result.returncode, 1)
        self.assertIn('never closed', result.stderr)
        self.assertEqual(after, html)

    def test_refuses_to_renumber_unsupported_structure(self):
        print('[TEST] expecting --renumber to refuse a nested vertical slide')
        html = deck('<section><!-- SLIDE 05 --><section>A<section>x</section></section></section>')
        result, after = self.run_renumber(html)
        self.assertEqual(result.returncode, 1)
        self.assertIn('not a direct vertical child', result.stderr)
        self.assertEqual(after, html)

    def test_renumbers_valid_deck(self):
        result, after = self.run_renumber(deck('<!-- SLIDE 05 --><section>A</section>'))
        self.assertEqual(result.returncode, 0, result.stderr)
        self.assertIn('<!-- SLIDE 01 -->', after)


class ValidateTest(unittest.TestCase):
    def errors(self, html):
        return validate_deck.validate(html)[2]

    def test_valid_deck_passes(self):
        html = deck(
            '<section data-activity-id="quiz" data-activity-options=\'{"questions":[]}\'>Q</section>'
            '<section data-activity-id="poll" data-activity-options="{&quot;a&quot;:1}">P</section>'
        )
        oks, warnings, errors = validate_deck.validate(html)
        self.assertEqual((warnings, errors), ([], []))
        self.assertIn('Activity option blocks: 2', oks)
        self.assertIn('Slides: 2', oks)

    def test_activity_options_errors(self):
        cases = [
            ('truncated single-quoted JSON', '<section data-activity-options=\'{"questions":[]\'>Q</section>'),
            ('invalid double-quoted JSON', '<section data-activity-options="{bad}">Q</section>'),
            ('bare attribute', '<section data-activity-options>Q</section>'),
            ('NaN constant', '<section data-activity-options=\'{"limit":NaN}\'>Q</section>'),
            ('Infinity constant', '<section data-activity-options=\'{"limit":-Infinity}\'>Q</section>'),
            ('array instead of object', '<section data-activity-options=\'[1,2]\'>Q</section>'),
            ('null instead of object', '<section data-activity-options="null">Q</section>'),
        ]
        for description, slides in cases:
            with self.subTest(description):
                errors = self.errors(deck(slides))
                self.assertEqual(len(errors), 1, errors)
                self.assertIn('activity-options block 1', errors[0])

    def test_storyboard_accepts_any_quoting(self):
        tail = '<script>initSyncDeckReveal({ standaloneHosting: true, revealOverrides: {} });</script>'
        for markup in ('<div id="storyboard">', "<div id='storyboard'>", '<div id=storyboard>', '<div  id = "storyboard" >'):
            with self.subTest(markup):
                self.assertEqual(self.errors(deck('<section>A</section>', storyboard=markup + '</div>' + tail)), [])
        for inactive in ('<!-- <div id="storyboard"> -->', '<template><div id="storyboard"></div></template>'):
            with self.subTest(inactive):
                errors = self.errors(deck('<section>A</section>', storyboard=inactive + tail))
                self.assertEqual(errors, ['Missing required element: an element with id="storyboard"'])

    def test_setup_calls_must_be_live_script(self):
        print('[TEST] expecting missing setup-call errors')
        commented = ('<div id="storyboard"></div>'
                     '<!-- <script>initSyncDeckReveal({ standaloneHosting: true, revealOverrides: {} });</script> -->')
        self.assertEqual(self.errors(deck('<section>A</section>', storyboard=commented)), [
            "Missing required element: initSyncDeckReveal (pattern: 'initSyncDeckReveal')",
            "Missing required element: standaloneHosting (pattern: 'standaloneHosting')",
            "Missing required element: revealOverrides (pattern: 'revealOverrides')",
        ])

    def test_slides_container_is_required(self):
        print('[TEST] expecting missing .reveal .slides errors')
        for markup in ('<div class="slides"><section>A</section></div>',
                       '<div class="reveal"></div><div class="slides"><section>A</section></div>',
                       '<div class="reveal slides"><section>A</section></div>'):
            with self.subTest(markup):
                errors = validate_deck.validate(markup + REQUIRED)[2]
                self.assertEqual(errors, ['Missing required element: a .slides element inside a .reveal element'])
        nested = '<div class="reveal"><div class="wrap"><div class="slides"><section>A</section></div></div></div>'
        self.assertEqual(validate_deck.validate(nested + REQUIRED)[2], [])
        templated = ('<template><div class="reveal"><div class="slides"><section>T</section></div></div></template>'
                     '<div class="reveal"><div class="slides"><section data-activity-id="quiz"></section>'
                     '<section data-activity-id="poll" data-activity-instance-key="quiz:0:0"></section></div></div>')
        self.assertEqual(validate_deck.validate(templated + REQUIRED)[2],
                         ["Duplicate activity instance key 'quiz:0:0' (lines 1, 1): "
                          'these activities would share one session'])

    def test_instance_keys(self):
        share = 'these activities would share one session'
        cases = [
            ('derived keys only',
             "<section data-activity-id='quiz'>Q</section><section data-activity-id='quiz'>Q</section>", []),
            ('mixed quoting', '<section data-activity-id="quiz" data-activity-instance-key=\'q1\'>Q</section>', []),
            ('distinct explicit keys',
             '<section data-activity-id="a" data-activity-instance-key="k1"></section>'
             '<section data-activity-id="b" data-activity-instance-key="k2"></section>', []),
            ('derived keys in a vertical stack',
             '<section><section data-activity-id="quiz"></section><section data-activity-id="quiz"></section></section>', []),
            ('key on a non-activity element is ignored',
             '<section><div data-activity-instance-key="k1"></div></section>'
             '<section data-activity-id="a" data-activity-instance-key="k1"></section>', []),
            ('key on a section without an activity is ignored',
             '<section data-activity-instance-key="k1"></section>'
             '<section data-activity-id=" " data-activity-instance-key="k1"></section>'
             '<section data-activity-id="a" data-activity-instance-key="k1"></section>', []),
            ('duplicate explicit keys',
             '<section data-activity-id="a" data-activity-instance-key="k1"></section>\n'
             "<section data-activity-id='b' data-activity-instance-key='k1'></section>",
             [f"Duplicate activity instance key 'k1' (lines 1, 2): {share}"]),
            ('explicit keys equal after trimming',
             '<section data-activity-id="a" data-activity-instance-key="k1"></section>'
             '<section data-activity-id="b" data-activity-instance-key=" k1 "></section>',
             [f"Duplicate activity instance key 'k1' (lines 1, 1): {share}"]),
            ('blank explicit key falls back to the derived key',
             '<section data-activity-id="quiz" data-activity-instance-key="  "></section>'
             '<section data-activity-id="poll" data-activity-instance-key="quiz:0:0"></section>',
             [f"Duplicate activity instance key 'quiz:0:0' (lines 1, 1): {share}"]),
            ('explicit key equal to another activity\'s derived key',
             '<section data-activity-id="quiz"></section>'
             '<section data-activity-id="quiz" data-activity-instance-key="quiz:0:0"></section>',
             [f"Duplicate activity instance key 'quiz:0:0' (lines 1, 1): {share}"]),
            ('sections outside the slides container do not shift h',
             '<section data-activity-id="quiz"></section>'
             '<section data-activity-id="poll" data-activity-instance-key="quiz:0:0"></section>',
             [f"Duplicate activity instance key 'quiz:0:0' (lines 1, 1): {share}"],
             '<section>Intro</section><section data-activity-id="quiz"></section>'),
            ('section in a wrapping div does not shift h',
             '<div><section>Intro</section></div><section data-activity-id="quiz"></section>'
             '<section data-activity-id="poll" data-activity-instance-key="quiz:0:0"></section>',
             [f"Duplicate activity instance key 'quiz:0:0' (lines 1, 1): {share}"]),
            ('stack with only hidden children does not shift h',
             '<section><section data-visibility="hidden">H1</section><section data-visibility="hidden">H2</section></section>'
             '<section data-activity-id="quiz"></section>'
             '<section data-activity-id="poll" data-activity-instance-key="quiz:0:0"></section>',
             [f"Duplicate activity instance key 'quiz:0:0' (lines 1, 1): {share}"]),
            ('first of repeated attributes wins',
             '<section data-activity-id="quiz" data-activity-id="poll"></section>'
             '<section data-activity-id="x" data-activity-instance-key="quiz:0:0"></section>',
             [f"Duplicate activity instance key 'quiz:0:0' (lines 1, 1): {share}"]),
            ('keys trimmed as JavaScript trims them',
             '<section data-activity-id="a" data-activity-instance-key="q1"></section>'
             '<section data-activity-id="b" data-activity-instance-key="&#xFEFF;q1"></section>',
             [f"Duplicate activity instance key 'q1' (lines 1, 1): {share}"]),
            ('characters JavaScript does not trim stay in the key',
             '<section data-activity-id="a" data-activity-instance-key="q1"></section>'
             '<section data-activity-id="b" data-activity-instance-key="q1&#x85;"></section>', []),
            ('hidden slide does not shift h',
             '<section data-visibility="hidden">H</section><section data-activity-id="quiz"></section>'
             '<section data-activity-id="poll" data-activity-instance-key="quiz:0:0"></section>',
             [f"Duplicate activity instance key 'quiz:0:0' (lines 1, 1): {share}"]),
            ('derived key uses the stack child index',
             '<section></section><section><section></section><section data-activity-id="quiz"></section></section>'
             '<section data-activity-id="poll" data-activity-instance-key="quiz:1:1"></section>',
             [f"Duplicate activity instance key 'quiz:1:1' (lines 1, 1): {share}"]),
        ]
        for description, slides, expected, *head in cases:
            with self.subTest(description):
                oks, warnings, errors = validate_deck.validate(deck(slides, head=''.join(head)))
                self.assertEqual((warnings, errors), ([], expected))

    def test_section_nesting(self):
        print('[TEST] expecting unbalanced <section> errors')
        cases = [
            ('balanced stack', '<section><section>A</section><section>B</section></section>', []),
            ('never closed', '<section>A</section><section>B',
             ['Unbalanced <section> tags: 1 section(s) never closed (opened at line 1)']),
            ('self-closing section needs a closing tag', '<section/>',
             ['Unbalanced <section> tags: 1 section(s) never closed (opened at line 1)']),
            ('sections outside the deck still nest', '</div></div><section>',
             ['Unbalanced <section> tags: 1 section(s) never closed (opened at line 1)']),
            ('close before open, equal totals', '</section><section>A',
             ['Unbalanced <section> tags: </section> at line 1 closes no open section',
              'Unbalanced <section> tags: 1 section(s) never closed (opened at line 1)']),
        ]
        for description, slides, expected in cases:
            with self.subTest(description):
                self.assertEqual(self.errors(deck(slides)), expected)


if __name__ == '__main__':
    unittest.main()
