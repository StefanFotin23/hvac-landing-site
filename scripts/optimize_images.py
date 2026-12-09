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

Needs Pillow 11.3 or newer (AVIF support built in).
"""
import io
import sys
from pathlib import Path

from PIL import Image

ASSETS = Path(__file__).resolve().parent.parent / "src" / "assets"
SKIP_PREFIXES = ("hero-", "icon-", "favicon", "apple-touch-icon", "og-image")
MAX_WIDTH = 1200          # cards show at most ~400 CSS px; 3x screens need ~1200
AVIF_QUALITY = 50         # visually identical to the JPG at card and modal sizes
MIN_SAVING = 0.10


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
        if src.suffix.lower() not in (".jpg", ".jpeg", ".png") or src.name.startswith(SKIP_PREFIXES):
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
    return 0


if __name__ == "__main__":
    sys.exit(main())
