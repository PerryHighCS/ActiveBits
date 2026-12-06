"""Tests for pptx-extract.py. Run: python3 -m unittest discover -s scripts/tests"""

import importlib.util
import io
import pathlib
import unittest
import zipfile

_SCRIPT = pathlib.Path(__file__).resolve().parents[1] / 'pptx-extract.py'
_spec = importlib.util.spec_from_file_location('pptx_extract', _SCRIPT)
pptx_extract = importlib.util.module_from_spec(_spec)
_spec.loader.exec_module(pptx_extract)

REL_NS = 'http://schemas.openxmlformats.org/package/2006/relationships'
REL_BASE = 'http://schemas.openxmlformats.org/officeDocument/2006/relationships/'
P_NS = 'http://schemas.openxmlformats.org/presentationml/2006/main'
R_NS = 'http://schemas.openxmlformats.org/officeDocument/2006/relationships'
A_NS = 'http://schemas.openxmlformats.org/drawingml/2006/main'


def rels(*entries):
    body = ''.join(
        f'<Relationship Id="{rid}" Type="{REL_BASE}{kind}" Target="{target}"'
        + (' TargetMode="External"' if external else '') + '/>'
        for rid, kind, target, external in entries
    )
    return f'<Relationships xmlns="{REL_NS}">{body}</Relationships>'


def text_part(root, text):
    return f'<{root} xmlns:p="{P_NS}" xmlns:a="{A_NS}"><a:t>{text}</a:t></{root}>'


def build_pptx(files):
    buffer = io.BytesIO()
    with zipfile.ZipFile(buffer, 'w') as z:
        for name, content in files.items():
            z.writestr(name, content)
    buffer.seek(0)
    return zipfile.ZipFile(buffer)


def reordered_deck():
    """Displayed order: slide3, slide1, slide2. Notes parts are numbered
    differently from the slides, and slide2 has none."""
    return {
        'ppt/presentation.xml': (
            f'<p:presentation xmlns:p="{P_NS}" xmlns:r="{R_NS}"><p:sldIdLst>'
            '<p:sldId id="256" r:id="rId9"/><p:sldId id="257" r:id="rId7"/><p:sldId id="258" r:id="rId8"/>'
            '</p:sldIdLst></p:presentation>'
        ),
        'ppt/_rels/presentation.xml.rels': rels(
            ('rId7', 'slide', 'slides/slide1.xml', False),
            ('rId8', 'slide', 'slides/slide2.xml', False),
            ('rId9', 'slide', '/ppt/slides/slide3.xml', False),
            ('rId1', 'slideMaster', 'slideMasters/slideMaster1.xml', False),
        ),
        'ppt/slides/slide1.xml': text_part('p:sld', 'Second shown'),
        'ppt/slides/slide2.xml': text_part('p:sld', 'Third shown'),
        'ppt/slides/slide3.xml': text_part('p:sld', 'First shown'),
        'ppt/slides/_rels/slide1.xml.rels': rels(
            ('rId1', 'notesSlide', '../notesSlides/notesSlide2.xml', False),
            ('rId2', 'image', '../media/image5.png', False),
            ('rId3', 'image', 'https://example.com/remote.png', True),
        ),
        'ppt/slides/_rels/slide3.xml.rels': rels(
            ('rId1', 'notesSlide', '../notesSlides/notesSlide1.xml', False),
        ),
        'ppt/notesSlides/notesSlide1.xml': text_part('p:notes', 'Notes for first'),
        'ppt/notesSlides/notesSlide2.xml': text_part('p:notes', 'Notes for second'),
    }


class ReadSlidesTest(unittest.TestCase):
    def test_slides_follow_displayed_order_and_their_own_notes(self):
        with build_pptx(reordered_deck()) as z:
            slides = pptx_extract.read_slides(z)
        self.assertEqual(
            [(s['path'], s['text'], s['notes'], s['images']) for s in slides],
            [
                ('ppt/slides/slide3.xml', 'First shown', 'Notes for first', []),
                ('ppt/slides/slide1.xml', 'Second shown', 'Notes for second', ['image5.png']),
                ('ppt/slides/slide2.xml', 'Third shown', '', []),
            ],
        )

    def test_strict_open_xml_namespaces(self):
        strict_p = 'http://purl.oclc.org/ooxml/presentationml/main'
        strict_r = 'http://purl.oclc.org/ooxml/officeDocument/relationships'
        strict_a = 'http://purl.oclc.org/ooxml/drawingml/main'
        strict_rel = 'http://purl.oclc.org/ooxml/officeDocument/relationships/'
        files = {
            'ppt/presentation.xml': (
                f'<p:presentation xmlns:p="{strict_p}" xmlns:r="{strict_r}"><p:sldIdLst>'
                '<p:sldId id="256" r:id="rId2"/><p:sldId id="257" r:id="rId1"/>'
                '</p:sldIdLst></p:presentation>'
            ),
            'ppt/_rels/presentation.xml.rels': (
                f'<Relationships xmlns="{REL_NS}">'
                f'<Relationship Id="rId1" Type="{strict_rel}slide" Target="slides/slide1.xml"/>'
                f'<Relationship Id="rId2" Type="{strict_rel}slide" Target="slides/slide2.xml"/>'
                '</Relationships>'
            ),
            'ppt/slides/slide1.xml': f'<p:sld xmlns:p="{strict_p}" xmlns:a="{strict_a}"><a:t>Second</a:t></p:sld>',
            'ppt/slides/slide2.xml': f'<p:sld xmlns:p="{strict_p}" xmlns:a="{strict_a}"><a:t>First</a:t></p:sld>',
            'ppt/slides/_rels/slide2.xml.rels': (
                f'<Relationships xmlns="{REL_NS}">'
                f'<Relationship Id="rId1" Type="{strict_rel}notesSlide" Target="../notesSlides/notesSlide1.xml"/>'
                '</Relationships>'
            ),
            'ppt/notesSlides/notesSlide1.xml': f'<p:notes xmlns:p="{strict_p}" xmlns:a="{strict_a}"><a:t>Strict notes</a:t></p:notes>',
        }
        with build_pptx(files) as z:
            slides = pptx_extract.read_slides(z)
        self.assertEqual([(s['text'], s['notes']) for s in slides],
                         [('First', 'Strict notes'), ('Second', '')])

    def test_missing_presentation_part_falls_back_to_part_names(self):
        files = reordered_deck()
        del files['ppt/presentation.xml']
        files['ppt/slides/slide10.xml'] = text_part('p:sld', 'Tenth')
        with build_pptx(files) as z:
            paths = pptx_extract.slide_part_paths(z)
        self.assertEqual(paths, [f'ppt/slides/slide{n}.xml' for n in (1, 2, 3, 10)])

    def test_presentation_part_is_authoritative_when_readable(self):
        files = reordered_deck()
        files['ppt/presentation.xml'] = f'<p:presentation xmlns:p="{P_NS}"><p:sldIdLst/></p:presentation>'
        with build_pptx(files) as z:
            self.assertEqual(pptx_extract.slide_part_paths(z), [])

    def test_missing_presentation_rels_fall_back_when_slides_are_listed(self):
        print('[TEST] expecting a missing presentation relationships warning')
        files = reordered_deck()
        del files['ppt/_rels/presentation.xml.rels']
        with build_pptx(files) as z:
            self.assertEqual(pptx_extract.slide_part_paths(z),
                             [f'ppt/slides/slide{n}.xml' for n in (1, 2, 3)])
        files['ppt/presentation.xml'] = f'<p:presentation xmlns:p="{P_NS}"><p:sldIdLst/></p:presentation>'
        with build_pptx(files) as z:
            self.assertEqual(pptx_extract.slide_part_paths(z), [])

    def test_empty_presentation_ignores_malformed_rels(self):
        files = reordered_deck()
        files['ppt/presentation.xml'] = f'<p:presentation xmlns:p="{P_NS}"><p:sldIdLst/></p:presentation>'
        files['ppt/_rels/presentation.xml.rels'] = '<Relationships'
        with build_pptx(files) as z:
            self.assertEqual(pptx_extract.slide_part_paths(z), [])

    def test_unparseable_presentation_part_falls_back_to_part_names(self):
        print('[TEST] expecting an unreadable presentation.xml warning')
        for broken in ('ppt/presentation.xml', 'ppt/_rels/presentation.xml.rels'):
            with self.subTest(broken):
                files = reordered_deck()
                files[broken] = files[broken][:40]
                with build_pptx(files) as z:
                    self.assertEqual(pptx_extract.slide_part_paths(z),
                                     [f'ppt/slides/slide{n}.xml' for n in (1, 2, 3)])

    def test_media_members_skip_directory_entries(self):
        buffer = io.BytesIO()
        with zipfile.ZipFile(buffer, 'w') as z:
            z.writestr(zipfile.ZipInfo('ppt/media/'), '')
            z.writestr('ppt/media/image2.png', b'png')
            z.writestr('ppt/media/image1.jpeg', b'jpg')
        buffer.seek(0)
        with zipfile.ZipFile(buffer) as z:
            names = [info.filename for info in pptx_extract.media_members(z)]
        self.assertEqual(names, ['ppt/media/image1.jpeg', 'ppt/media/image2.png'])


if __name__ == '__main__':
    unittest.main()
