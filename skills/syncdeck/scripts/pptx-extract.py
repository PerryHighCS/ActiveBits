#!/usr/bin/env python3
"""
pptx-extract.py — Extract slide text, notes, image refs, and media from a .pptx file.

Usage:
    python3 pptx-extract.py <path-to.pptx>
    python3 pptx-extract.py <path-to.pptx> --extract-media
    python3 pptx-extract.py <path-to.pptx> --extract-media --out-dir MyAssets/

Flags:
    --extract-media     Write all embedded media files to disk.
    --out-dir DIR       Destination for extracted media (default: <pptx-stem>-assets/).

Output (stdout):
    Per-slide summary: text content, image references, and speaker notes.
    With --extract-media: list of extracted filenames.

Slides are listed in the presentation's displayed order (the sldIdLst of
ppt/presentation.xml), and each slide's notes come from its own notesSlide
relationship, so reordered decks and renumbered parts are reported correctly.

Typical workflow when converting a PPTX to a SyncDeck HTML deck:
    1. Run with --extract-media to pull out images and understand slide content.
    2. Use the per-slide output to plan which slides need timers, diagrams, or
       activity embeds, and which images are worth reusing.
    3. Copy the output directory next to the HTML file and reference the images
       with relative paths (e.g. MyAssets/image3.png).
"""

import os
import sys
import re
import posixpath
import zipfile
import xml.etree.ElementTree as ET
import argparse

# Transitional and Strict Open XML use different namespace URIs for the
# same vocabularies; a .pptx may use either family.
NS_A = ('{http://schemas.openxmlformats.org/drawingml/2006/main}',
        '{http://purl.oclc.org/ooxml/drawingml/main}')
NS_P = ('{http://schemas.openxmlformats.org/presentationml/2006/main}',
        '{http://purl.oclc.org/ooxml/presentationml/main}')
NS_R = ('{http://schemas.openxmlformats.org/officeDocument/2006/relationships}',
        '{http://purl.oclc.org/ooxml/officeDocument/relationships}')
REL_TYPE_SLIDE = '/slide'
REL_TYPE_NOTES = '/notesSlide'
REL_TYPE_IMAGE = '/image'


def _texts(xml_content):
    """Return all non-empty text runs from a PPTX XML file, joined by spaces."""
    root = ET.fromstring(xml_content)
    parts = []
    for t in (e for e in root.iter() if e.tag in {ns + 't' for ns in NS_A}):
        if t.text and t.text.strip():
            parts.append(t.text.strip())
    return ' '.join(parts)


def _rels_path(part_path):
    """The relationships part of a package part, e.g. ppt/_rels/presentation.xml.rels."""
    directory, name = posixpath.split(part_path)
    return posixpath.join(directory, '_rels', name + '.rels')


def _read_rels(z, part_path):
    """Return the part's internal relationships as {rId: (type, target_part)}.

    Targets are resolved to package paths; external targets are skipped.
    """
    rels_path = _rels_path(part_path)
    if rels_path not in z.namelist():
        return {}
    root = ET.fromstring(z.read(rels_path))
    base = posixpath.dirname(part_path)
    rels = {}
    for rel in root:
        if rel.get('TargetMode') == 'External':
            continue
        target = rel.get('Target', '')
        if target.startswith('/'):
            resolved = target.lstrip('/')
        else:
            resolved = posixpath.normpath(posixpath.join(base, target))
        rels[rel.get('Id')] = (rel.get('Type', ''), resolved)
    return rels


def slide_part_paths(z):
    """Slide parts in displayed order, from the sldIdLst of ppt/presentation.xml.

    A readable presentation part is authoritative, even when it lists no
    slides: leftover slide parts it does not reference are not shown. The
    package falls back to the slideN part-name order when the presentation
    part is missing or unparseable, or when it lists slides but its
    relationships part, which maps them to slide parts, is missing or
    unparseable.
    """
    presentation = 'ppt/presentation.xml'
    names = set(z.namelist())
    if presentation not in names:
        return _slide_parts_by_name(names)
    try:
        root = ET.fromstring(z.read(presentation))
    except ET.ParseError as e:
        return _fallback(f'{presentation} is unreadable ({e})', names)
    sld_ids = [e for e in root.iter() if e.tag in {ns + 'sldId' for ns in NS_P}]
    if not sld_ids:
        return []
    if _rels_path(presentation) not in names:
        return _fallback(f'{presentation} lists slides but {_rels_path(presentation)} is missing', names)
    try:
        rels = _read_rels(z, presentation)
    except ET.ParseError as e:
        return _fallback(f'{_rels_path(presentation)} is unreadable ({e})', names)
    ordered = []
    for sld_id in sld_ids:
        rel = rels.get(next((sld_id.get(ns + 'id') for ns in NS_R if sld_id.get(ns + 'id')), None))
        if rel and rel[0].endswith(REL_TYPE_SLIDE) and rel[1] in names:
            ordered.append(rel[1])
    return ordered


def _fallback(reason, names):
    print(f'WARN {reason}; listing slides by part name', file=sys.stderr)
    return _slide_parts_by_name(names)


def _slide_parts_by_name(names):
    return sorted(
        (f for f in names if re.fullmatch(r'ppt/slides/slide\d+\.xml', f)),
        key=lambda p: int(re.search(r'(\d+)\.xml$', p).group(1)),
    )


def read_slides(z):
    """Return one dict per slide, in displayed order: path, text, images, notes."""
    names = set(z.namelist())
    slides = []
    for slide_path in slide_part_paths(z):
        rels = _read_rels(z, slide_path).values()
        images = [posixpath.basename(target) for rel_type, target in rels
                  if rel_type.endswith(REL_TYPE_IMAGE)]
        notes_parts = [target for rel_type, target in rels
                       if rel_type.endswith(REL_TYPE_NOTES) and target in names]
        slides.append({
            'path': slide_path,
            'text': _texts(z.read(slide_path)),
            'images': images,
            'notes': _texts(z.read(notes_parts[0])) if notes_parts else '',
        })
    return slides


def media_members(z):
    """Regular files under ppt/media/, sorted; directory entries excluded."""
    return sorted(
        (info for info in z.infolist()
         if info.filename.startswith('ppt/media/') and not info.is_dir()),
        key=lambda info: info.filename,
    )


def main():
    parser = argparse.ArgumentParser(
        description='Extract content from a PPTX file for SyncDeck conversion.'
    )
    parser.add_argument('pptx', help='Path to the .pptx file')
    parser.add_argument(
        '--extract-media',
        action='store_true',
        help='Write all embedded media files to disk',
    )
    parser.add_argument(
        '--out-dir',
        default=None,
        help='Directory for extracted media (default: <pptx-stem>-assets/)',
    )
    args = parser.parse_args()

    pptx_path = args.pptx
    stem = os.path.splitext(os.path.basename(pptx_path))[0]
    out_dir = args.out_dir or (stem + '-assets')

    with zipfile.ZipFile(pptx_path) as z:
        slides = read_slides(z)

        print(f'PPTX: {pptx_path}')
        print(f'Slides: {len(slides)}')
        print()

        for i, slide in enumerate(slides, 1):
            print(f'=== Slide {i} ===')
            if slide['text']:
                print(f"  Text:   {slide['text'][:500]}")
            else:
                print('  Text:   (none — possibly Nearpod embed or image-only slide)')
            if slide['images']:
                print(f"  Images: {slide['images']}")
            if slide['notes']:
                print(f"  Notes:  {slide['notes'][:300]}")
            print()

        if args.extract_media:
            media = media_members(z)
            os.makedirs(out_dir, exist_ok=True)
            print(f'Extracting {len(media)} media file(s) to {out_dir}/')
            for info in media:
                filename = os.path.basename(info.filename)
                out_path = os.path.join(out_dir, filename)
                with z.open(info) as src, open(out_path, 'wb') as dst:
                    dst.write(src.read())
                print(f'  {filename}')


if __name__ == '__main__':
    main()
