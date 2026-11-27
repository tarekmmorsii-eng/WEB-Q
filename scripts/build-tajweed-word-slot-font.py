"""Build the two reviewed page 475 word slots with the local stop placement."""

import argparse
from copy import deepcopy
from hashlib import sha256
from io import BytesIO
from pathlib import Path

from fontTools import subset
from fontTools.ttLib import TTFont


V2_SHA256 = "d0cb9870d40c8427121c35249ac6cea44ab4fc071468e9ac8122c739b2ddff7d"
V4_SHA256 = "d4941e6467d0aabb595571ccff32c247a73e69371baf21d2013a705ab0f74aba"
ALLAH = 0xFCC9
JEEM = 0xFCCA
HAQ = 0xFCCB


def glyph_signature(font, name):
    coordinates, ends, flags = font["glyf"][name].getCoordinates(font["glyf"])
    return font["hmtx"][name], tuple(coordinates), tuple(ends), tuple(flag & 1 for flag in flags)


def paint_signature(font, name):
    return [
        (layer.colorID, glyph_signature(font, layer.name))
        for layer in font["COLR"].ColorLayers[name]
    ]


def palette_signature(font):
    palettes = font["CPAL"]
    return palettes.version, [[tuple(color) for color in palette] for palette in palettes.palettes]


def build_font(v2_source, v4_source):
    if sha256(v2_source).hexdigest() != V2_SHA256 or sha256(v4_source).hexdigest() != V4_SHA256:
        raise ValueError("Both sources must be the reviewed page 475 fonts.")

    v2 = TTFont(BytesIO(v2_source), recalcTimestamp=False)
    v4 = TTFont(BytesIO(v4_source), recalcTimestamp=False)
    v2_names = v2.getBestCmap()
    v4_names = v4.getBestCmap()
    local_jeem = v2_names[JEEM]
    v4_jeem, v4_haq = v4_names[HAQ], v4_names[JEEM]
    body_glyphs = {ALLAH: v4_names[ALLAH], HAQ: v4_haq}
    if (
        v2["head"].unitsPerEm != v4["head"].unitsPerEm
        or v2["hmtx"][local_jeem] != (0, -2320)
        or v4["hmtx"][v4_jeem] != (0, 766)
        or v4["hmtx"][v4_haq][0] != 4763
    ):
        raise ValueError("The sources do not have the reviewed word and stop metrics.")

    expected_jeem = glyph_signature(v2, local_jeem)
    expected_bodies = {
        code: (glyph_signature(v4, name), paint_signature(v4, name))
        for code, name in body_glyphs.items()
    }
    expected_palettes = palette_signature(v4)
    original_palettes = deepcopy(v4["CPAL"])

    # V4 puts the jeem in the following word's slot. Its native V2 drawing
    # uses negative bearing to sit above Allah within the same word span.
    stop = deepcopy(v2["glyf"][local_jeem])
    stop.removeHinting()
    v4["glyf"][v4_jeem] = stop
    v4["hmtx"][v4_jeem] = v2["hmtx"][local_jeem]
    del v4["COLR"].ColorLayers[v4_jeem]

    for table in v4["cmap"].tables:
        if table.isUnicode():
            table.cmap[JEEM], table.cmap[HAQ] = v4_jeem, v4_haq

    subsetter = subset.Subsetter()
    subsetter.populate(unicodes=[ALLAH, JEEM, HAQ])
    subsetter.subset(v4)
    # Preserve the source palette indices used by the rest of the page.
    v4["CPAL"] = original_palettes
    for code, name in body_glyphs.items():
        original_paints = expected_bodies[code][1]
        for layer, (color_index, _) in zip(v4["COLR"].ColorLayers[name], original_paints, strict=True):
            layer.colorID = color_index

    result = BytesIO()
    v4.save(result)
    result.seek(0)
    verified = TTFont(result)
    cmap = verified.getBestCmap()
    if set(cmap) != {ALLAH, JEEM, HAQ}:
        raise ValueError("The derived face must contain only the three reviewed glyph slots.")
    if (
        verified["head"].unitsPerEm != v2["head"].unitsPerEm
        or palette_signature(verified) != expected_palettes
        or glyph_signature(verified, cmap[JEEM]) != expected_jeem
        or cmap[JEEM] in verified["COLR"].ColorLayers
    ):
        raise ValueError("The original stop geometry, current color, or page palette changed.")
    for code, expected in expected_bodies.items():
        name = cmap[code]
        if (glyph_signature(verified, name), paint_signature(verified, name)) != expected:
            raise ValueError(f"The V4 outline, metrics, or color layers changed for U+{code:04X}.")
    return result.getvalue()


def main():
    parser = argparse.ArgumentParser(description=__doc__)
    parser.add_argument("v2_source", type=Path)
    parser.add_argument("v4_source", type=Path)
    parser.add_argument("output", type=Path)
    args = parser.parse_args()
    if args.output.resolve() in (args.v2_source.resolve(), args.v4_source.resolve()):
        parser.error("Source and output must be different files.")
    try:
        output = build_font(args.v2_source.read_bytes(), args.v4_source.read_bytes())
        args.output.write_bytes(output)
    except (OSError, ValueError) as error:
        parser.error(str(error))
    print(f"{sha256(output).hexdigest()}  {args.output}")


if __name__ == "__main__":
    main()
