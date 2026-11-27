"""Build the page 60 wasla color face from the reviewed local QCF V2 font."""

import argparse
from hashlib import sha256
from io import BytesIO
from pathlib import Path

from fontTools import subset
from fontTools.colorLib.builder import buildCOLR, buildCPAL
from fontTools.pens.recordingPen import RecordingPen, replayRecording
from fontTools.pens.ttGlyphPen import TTGlyphPen
from fontTools.ttLib import TTFont


SOURCE_SHA256 = "5382d0cea919eac14803cd467099e12dcda9e5ed84ff745660c3978944dbe49b"
WORD_CODE = 0xFC57
WASLA_CONTOURS = (0, 1, 4)
PALETTES = [
    [(159 / 255, 165 / 255, 165 / 255, 1)],
    [(145 / 255, 153 / 255, 153 / 255, 1)],
]


def contours(font, glyph_name):
    pen = RecordingPen()
    font.getGlyphSet()[glyph_name].draw(pen)
    paths = []
    path = []
    for command in pen.value:
        path.append(command)
        if command[0] == "closePath":
            paths.append(path)
            path = []
    if path:
        raise ValueError("The reviewed glyph must contain only closed contours.")
    return paths


def add_layer(font, glyph_name, advance, paths):
    glyph_order = list(font.getGlyphOrder())
    pen = TTGlyphPen(None)
    for path in paths:
        replayRecording(path, pen)
    glyph = pen.glyph()
    font["glyf"][glyph_name] = glyph
    font.setGlyphOrder(glyph_order + [glyph_name])
    font["hmtx"][glyph_name] = (advance, min(x for x, _ in glyph.coordinates))


def build_font(source):
    if sha256(source).hexdigest() != SOURCE_SHA256:
        raise ValueError("Source must be the reviewed local QCF V2 page 60 WOFF2.")

    font = TTFont(BytesIO(source), recalcTimestamp=False)
    word = font.getBestCmap()[WORD_CODE]
    original_paths = contours(font, word)
    if len(original_paths) != 8:
        raise ValueError("The reviewed page 60 glyph must have eight contours.")
    word_metrics = font["hmtx"][word]
    units_per_em = font["head"].unitsPerEm
    vertical_metrics = (font["hhea"].ascent, font["hhea"].descent, font["hhea"].lineGap)

    # Keep the inner and outer wasla paths together and include the alif stem.
    gray = [original_paths[index] for index in WASLA_CONTOURS]
    ink = [path for index, path in enumerate(original_paths) if index not in WASLA_CONTOURS]
    layers = [("waslaInk", 0xFFFF, ink), ("waslaGray", 0, gray)]
    for name, _, paths in layers:
        add_layer(font, name, word_metrics[0], paths)
    font["COLR"] = buildCOLR({word: [(name, color) for name, color, _ in layers]}, version=0)
    font["CPAL"] = buildCPAL(PALETTES)

    subsetter = subset.Subsetter()
    subsetter.populate(unicodes=[WORD_CODE])
    subsetter.subset(font)
    result = BytesIO()
    font.save(result)
    result.seek(0)

    verified = TTFont(result)
    cmap = verified.getBestCmap()
    if set(cmap) != {WORD_CODE}:
        raise ValueError("The trial face must map only the original word code.")
    original = cmap[WORD_CODE]
    if (
        verified["head"].unitsPerEm != units_per_em
        or (verified["hhea"].ascent, verified["hhea"].descent, verified["hhea"].lineGap) != vertical_metrics
        or verified["hmtx"][original] != word_metrics
        or contours(verified, original) != original_paths
    ):
        raise ValueError("The word's metrics or original outlines changed.")
    for layer, (_, color, paths) in zip(verified["COLR"].ColorLayers[original], layers, strict=True):
        if layer.colorID != color or contours(verified, layer.name) != paths:
            raise ValueError("A color layer differs from its reviewed original contours.")
    return result.getvalue()


def main():
    parser = argparse.ArgumentParser(description=__doc__)
    parser.add_argument("source", type=Path, help="Path to public/fonts/v2/p60.woff2")
    parser.add_argument("output", type=Path, help="Path for the generated trial WOFF2")
    args = parser.parse_args()
    if args.source.resolve() == args.output.resolve():
        parser.error("Source and output must be different files.")
    try:
        output = build_font(args.source.read_bytes())
    except (OSError, ValueError) as error:
        parser.error(str(error))
    args.output.write_bytes(output)
    print(f"{sha256(output).hexdigest()}  {args.output}")


if __name__ == "__main__":
    main()
