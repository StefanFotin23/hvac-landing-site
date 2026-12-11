#!/usr/bin/env python3
"""Make lighter AVIF/WebP siblings for the site's images.

    python3 scripts/optimize_images.py

Writes only siblings that do not exist yet. After replacing an image,
delete its old .avif/.webp siblings and run the script again.

Each JPG/PNG in src/assets/ keeps its original as the fallback that every
browser can show. Next to it this script writes, when they are clearly
smaller:

  photo.jpg  -> photo.avif   (AVIF, quality 50, at most 1200 px wide)
  logo.png   -> logo.webp    (WebP, lossless or quality 90, whichever is smaller)
  chart.png  -> chart.avif   (opaque PNG at least 600 px wide: AVIF too,
                              plus the WebP; small logos and badges stay
                              WebP-only, AVIF blurs their lettering)

The build (.eleventy.js, "picture-sources") then serves them through
<picture>: AVIF to browsers that support it (Chrome 85+, Safari 16+,
Firefox 93+), WebP next (Safari 14+), the original JPG/PNG to the rest.
So adding an image is: drop the JPG/PNG in src/assets/, run this script,
commit the new files. Templates need no change.

A sibling is kept only if it is at least 10% smaller than the best file a
browser would otherwise get; otherwise no file is written, so nothing
changes for that image. Hero images (made separately, with mobile crops)
and icons are left alone.

Phones (2026-12-11): an image wider than 800 px also gets an 800 px copy
of each sibling (photo-800.avif, photo-800.webp). The build offers both
widths in the <source srcset>, so a phone (about 360-430 CSS px at 2x)
downloads the 800 px one and a desktop the full one.

Needs Pillow 11.3 or newer (AVIF support built in).
"""
import io
import sys
from pathlib import Path

from PIL import Image

ASSETS = Path(__file__).resolve().parent.parent / "src" / "assets"
SKIP_PREFIXES = ("hero-", "icon-", "favicon", "apple-touch-icon", "og-image", "anpc-")  # anpc-: official ANPC files, served unaltered
MAX_WIDTH = 1200          # cards show at most ~400 CSS px; 3x screens need ~1200
AVIF_QUALITY = 50         # visually identical to the JPG at card and modal sizes
MIN_SAVING = 0.10
SMALL_WIDTH = 800         # phones: ~400 CSS px at 2x; must match .eleventy.js


def encode_avif(im):
    im = im.convert("RGB")
    if im.width > MAX_WIDTH:
        im = im.resize((MAX_WIDTH, round(im.height * MAX_WIDTH / im.width)), Image.LANCZOS)
    buf = io.BytesIO()
    im.save(buf, "AVIF", quality=AVIF_QUALITY, speed=4)
    return buf.getvalue()


def encode_webp(im):
    im = im.convert("RGBA")
    out = []
    for kw in (dict(lossless=True, method=6), dict(quality=90, alpha_quality=100, method=6)):
        buf = io.BytesIO()
        im.save(buf, "WEBP", **kw)
        out.append(buf.getvalue())
    return min(out, key=len)


def encode_small(im, fmt):
    """The SMALL_WIDTH copy of a sibling, in the same format."""
    rgba = fmt == "WEBP" and has_alpha(im)
    im = im.convert("RGBA" if rgba else "RGB")
    im = im.resize((SMALL_WIDTH, round(im.height * SMALL_WIDTH / im.width)), Image.LANCZOS)
    buf = io.BytesIO()
    if fmt == "AVIF":
        im.save(buf, "AVIF", quality=AVIF_QUALITY, speed=4)
    else:
        im.save(buf, "WEBP", quality=82, method=6)
    return buf.getvalue()


def write_small_copies(src, im):
    if im.width <= SMALL_WIDTH * 1.15:
        return
    for ext, fmt in ((".avif", "AVIF"), (".webp", "WEBP")):
        full = src.with_suffix(ext)
        small = src.with_name(src.stem + f"-{SMALL_WIDTH}" + ext)
        if not full.exists() or small.exists():
            continue
        data = encode_small(im, fmt)
        if len(data) >= full.stat().st_size * (1 - MIN_SAVING):
            print(f"skip  {small.name}: not 10% under {full.name}")
            continue
        small.write_bytes(data)
        print(f"wrote {small.name}: {len(data)//1024} KB ({full.name}: {full.stat().st_size//1024} KB)")


def has_alpha(im):
    if im.mode == "P":
        im = im.convert("RGBA")
    if im.mode in ("RGBA", "LA") or (im.mode == "P" and "transparency" in im.info):
        return im.convert("RGBA").getextrema()[3][0] < 255
    return False


def plan(src):
    """Yield (sibling path, encoder) pairs for one source image, best format last."""
    im = Image.open(src)
    im.load()
    if src.suffix.lower() == ".png":
        yield src.with_suffix(".webp"), encode_webp
        if im.width >= 600 and not has_alpha(im):
            yield src.with_suffix(".avif"), encode_avif
    else:
        yield src.with_suffix(".avif"), encode_avif


def main():
    for src in sorted(ASSETS.glob("*")):
        if (src.suffix.lower() not in (".jpg", ".jpeg", ".png") or src.name.startswith(SKIP_PREFIXES)
                or src.stem.endswith(f"-{SMALL_WIDTH}")):
            continue
        im = Image.open(src)
        im.load()
        # The file a browser gets when it lacks the next format: the original,
        # or an existing WebP sibling made by an earlier pass.
        best = src.stat().st_size
        webp = src.with_suffix(".webp")
        if src.suffix.lower() != ".png" and webp.exists():
            best = min(best, webp.stat().st_size)
        for out, encoder in plan(src):
            if out.exists():
                best = min(best, out.stat().st_size)
                continue
            data = encoder(im)
            if len(data) > best * (1 - MIN_SAVING):
                print(f"skip  {out.name}: {len(data)//1024} KB, not 10% under {best//1024} KB")
                continue
            out.write_bytes(data)
            print(f"wrote {out.name}: {len(data)//1024} KB (was {best//1024} KB)")
            best = len(data)
        write_small_copies(src, im)
    return 0


if __name__ == "__main__":
    sys.exit(main())
