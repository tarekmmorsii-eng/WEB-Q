"""Prepare the reviewed reading assets from a local Mushaf Android release."""

import argparse
import base64
import hashlib
import json
from pathlib import Path
from zipfile import ZipFile


ROOT = Path(__file__).resolve().parents[1]
FONT_DIRECTORY = ROOT / "public/fonts/tajweed-juz1-font-trial"
TAFSIR_DIRECTORY = ROOT / "public/data/guide-tafsir/v2"
FONT_DIGESTS = json.loads((ROOT / "constants/tajweedFontIntegrity.json").read_text("utf-8"))
TAFSIR_EDITIONS = json.loads((ROOT / "constants/webTafsirEditions.json").read_text("utf-8"))
CORRECTED_FONTS = {
    "p60-tajweed-wasla-v2.woff2": "f4f00035a8a4725b055e2890c0e88ed0316940548809aefaa603bbf42ecf1cea",
    "p475-tajweed-word-slots-v4.woff2": "387764a150944f7823972a8e51bc399a6570fa9c8b97b5427bbd85c3dfe83922",
}


def checked_bytes(data: bytes, expected: str, name: str) -> bytes:
    if hashlib.sha256(data).hexdigest() != expected:
        raise ValueError(f"Asset differs from the reviewed edition: {name}")
    return data


def main() -> None:
    parser = argparse.ArgumentParser(description=__doc__)
    parser.add_argument("package", type=Path, help="Local Android 1.10 (19) AAB or matching APK")
    parser.add_argument("--reviewed-tafsir", type=Path, help="Optional content/tafsir/v2 from the reference worktree")
    args = parser.parse_args()

    if set(FONT_DIGESTS) != {str(page) for page in range(1, 605)}:
        raise ValueError("The font manifest must cover pages 1 through 604")
    fonts = {
        f"p{page}.woff2": base64.b64decode(integrity.removeprefix("sha256-"), validate=True).hex()
        for page, integrity in FONT_DIGESTS.items()
    }
    fonts.update(CORRECTED_FONTS)
    with ZipFile(args.package) as package:
        prefix = "base/assets/public/" if args.package.suffix.lower() == ".aab" else "assets/public/"
        font_data = {
            name: checked_bytes(package.read(prefix + "fonts/tajweed-juz1-font-trial/" + name), digest, name)
            for name, digest in fonts.items()
        }
        tafsir_data = {}
        for edition in TAFSIR_EDITIONS:
            language = edition["language"]
            name = language + ".json"
            if language in {"ar", "en"}:
                data = package.read(prefix + "data/guide-tafsir/v2/" + name)
            elif args.reviewed_tafsir:
                data = (args.reviewed_tafsir / name).read_bytes()
            else:
                continue
            tafsir_data[name] = checked_bytes(data, edition["sha256"], name)

    for directory, assets in ((FONT_DIRECTORY, font_data), (TAFSIR_DIRECTORY, tafsir_data)):
        directory.mkdir(parents=True, exist_ok=True)
        for name, data in assets.items():
            (directory / name).write_bytes(data)

    languages = [name.removesuffix(".json") for name in tafsir_data]
    (TAFSIR_DIRECTORY / "local-editions.json").write_text(json.dumps(languages), encoding="utf-8")
    print(f"Prepared {len(font_data)} verified fonts and {len(tafsir_data)} verified tafsir editions.")


if __name__ == "__main__":
    main()
