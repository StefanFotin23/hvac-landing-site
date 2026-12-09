#!/usr/bin/env python3
"""Turn photos straight from a phone into web-ready site images.

    python3 scripts/prepare_photos.py FOLDER_OR_FILES... [--max 1600]

For every JPG/PNG given (or found in the given folders) it writes
src/assets/<name>.jpg, where <name> is the file name in lowercase, without
diacritics or spaces ("Pompă căldură Vădeni.jpg" -> pompa-caldura-vadeni.jpg):

- turned the right way up (phones store rotation as a tag, not in pixels);
- at most --max pixels on the long side (default 1600: sharp in the product
  modal, ~10x lighter than a 4000 px phone photo);
- converted to sRGB (phones shoot in Display P3; without converting, colours
  look washed out once the profile is dropped);
- with ALL metadata removed: GPS location (a photo taken at a client's house
  carries its address), phone model, date, owner name;
- JPEG quality 82, progressive.

Then it runs optimize_images.py, which adds the lighter AVIF version.
An existing file with the same name is not overwritten unless --force.

iPhone HEIC photos: set Camera > Formats > "Most Compatible" (JPEG), or
export them as JPEG first; Pillow cannot read HEIC without extra packages.

Needs Pillow (pip install Pillow).
"""
import argparse
import io
import os
import re
import subprocess
import sys
import unicodedata
from pathlib import Path

from PIL import Image, ImageCms, ImageOps

ROOT = Path(__file__).resolve().parent.parent
ASSETS = ROOT / "src" / "assets"
EXTS = {".jpg", ".jpeg", ".png"}


def slug(name):
    s = unicodedata.normalize("NFKD", name).encode("ascii", "ignore").decode()
    s = re.sub(r"[^a-z0-9]+", "-", s.lower()).strip("-")
    return s or "poza"


def to_srgb(im):
    icc = im.info.get("icc_profile")
    if not icc:
        return im.convert("RGB")
    try:
        src = ImageCms.ImageCmsProfile(io.BytesIO(icc))
        dst = ImageCms.createProfile("sRGB")
        return ImageCms.profileToProfile(im.convert("RGB"), src, dst, outputMode="RGB")
    except (ImageCms.PyCMSError, OSError):
        return im.convert("RGB")


def prepare(src, max_side, force):
    out = ASSETS / f"{slug(src.stem)}.jpg"
    if out.exists() and not force:
        print(f"skip  {src.name}: {out.name} already exists (use --force to replace it)")
        return None
    with Image.open(src) as im:
        im = ImageOps.exif_transpose(im)
        im = to_srgb(im)
        if max(im.size) > max_side:
            im.thumbnail((max_side, max_side), Image.LANCZOS)
        # A new image with no info dict: nothing from the original file
        # (EXIF, GPS, XMP, ICC, comments) is carried over.
        clean = Image.new("RGB", im.size)
        clean.paste(im)
        clean.save(out, "JPEG", quality=82, optimize=True, progressive=True)
    print(f"wrote {out.relative_to(ROOT)}: {clean.size[0]}x{clean.size[1]}, "
          f"{out.stat().st_size // 1024} KB (was {src.stat().st_size // 1024} KB), metadata removed")
    return out


def main():
    ap = argparse.ArgumentParser(description=__doc__.split("\n\n")[0])
    ap.add_argument("paths", nargs="+", help="photos, or folders of photos")
    ap.add_argument("--max", type=int, default=1600, help="longest side in pixels (default 1600)")
    ap.add_argument("--force", action="store_true", help="replace existing files with the same name")
    args = ap.parse_args()

    files = []
    for p in map(Path, args.paths):
        if p.is_dir():
            files += sorted(f for f in p.iterdir() if f.suffix.lower() in EXTS)
        elif p.suffix.lower() in EXTS:
            files.append(p)
        else:
            print(f"skip  {p}: not a JPG/PNG (HEIC: see the note at the top of this script)")
    written = [f for f in (prepare(f, args.max, args.force) for f in files) if f]
    if written:
        subprocess.run([sys.executable, str(ROOT / "scripts" / "optimize_images.py")], check=True)
    return 0


if __name__ == "__main__":
    sys.exit(main())
