#!/usr/bin/env python3
"""Social preview images (Open Graph, 1200x630) for every page — 2026-12-10.

    pip install Pillow PyYAML
    python3 scripts/make_og_images.py            # write missing cards
    python3 scripts/make_og_images.py --force    # redraw all

When a link to caloric.ro is pasted into WhatsApp, Facebook or Messenger,
the app shows this picture. Without a card of its own every page showed the
same home-page image. For each page this writes src/assets/og/<slug>.jpg:
the page title in large type, a short kicker above it, the logo, and
"caloric.ro · Brăila" with the phone number. base.njk uses the card when it
exists (filter ogImageFor in .eleventy.js), the default image otherwise;
check_site.py warns about an indexable page without its card.

Pages and titles come from the templates' own front matter:
  ogTitle (or h1, or title without "| Caloric ..."), ogKicker (optional).
The home page keeps its own designed image (src/assets/og-image.jpg).

Fonts: Inter (SIL Open Font License), from the system or --font-dir.
"""
import argparse
import os
import re
import sys
from pathlib import Path

import yaml
from PIL import Image, ImageDraw, ImageFont

ROOT = Path(__file__).resolve().parent.parent
SRC = ROOT / "src"
OUT = SRC / "assets" / "og"
W, H = 1200, 630
ICE_950, ICE_900, ICE_300, EMBER = (15, 26, 46), (30, 47, 77), (147, 211, 253), (253, 87, 15)
FONT_DIRS = ["/usr/share/fonts/opentype/inter", "/usr/share/fonts/truetype/inter", str(ROOT / "scripts" / "fonts")]

# Directories whose pages get their URL from a directory data file, not
# from a permalink in front matter: directory -> (URL prefix, default kicker).
DIRECTORY_PAGES = {
    "servicii": ("/servicii/", "Servicii Caloric"),
    "ghiduri": ("/ghiduri/", "Ghid Caloric"),
}


def font(name, size, dirs):
    for d in dirs:
        p = Path(d) / name
        if p.exists():
            return ImageFont.truetype(str(p), size)
    sys.exit(f"Font {name} not found in {dirs}; pass --font-dir")


def front_matter(path):
    text = path.read_text(encoding="utf-8")
    m = re.match(r"^---\n(.*?)\n---\n", text, re.S)
    if not m:
        return None
    try:
        return yaml.safe_load(m.group(1)) or {}
    except yaml.YAMLError:
        return None


def pages():
    """(url, title, kicker) for every indexable page with a title."""
    for path in sorted(SRC.glob("*.njk")) + sorted(SRC.glob("*.md")) + sorted(SRC.glob("*/*.md")) + sorted(SRC.glob("*/*.njk")):
        fm = front_matter(path)
        if not fm or fm.get("noindex") or fm.get("eleventyExcludeFromCollections"):
            continue
        if path.parent.name in DIRECTORY_PAGES:
            prefix, kicker = DIRECTORY_PAGES[path.parent.name]
            url = prefix if path.stem == "index" else f"{prefix}{path.stem}/"
        else:
            permalink = str(fm.get("permalink") or "")
            if not permalink.endswith("index.html") or "{" in permalink:
                continue
            url = "/" + permalink[: -len("index.html")]
            kicker = "Caloric Brăila"
        if url == "/":
            continue  # the home page has its own designed image
        title = fm.get("ogTitle") or fm.get("h1") or re.sub(r"\s*\|\s*Caloric.*$", "", str(fm.get("title") or ""))
        if title:
            yield url, str(title), str(fm.get("ogKicker") or kicker)


def slug_for(url):
    return url.strip("/").replace("/", "-") or "acasa"


def wrap(draw, text, fnt, width):
    lines, line = [], ""
    for word in text.split():
        trial = f"{line} {word}".strip()
        if draw.textlength(trial, font=fnt) <= width:
            line = trial
        else:
            lines.append(line)
            line = word
    lines.append(line)
    return lines


def card(title, kicker, dirs):
    img = Image.new("RGB", (W, H), ICE_950)
    d = ImageDraw.Draw(img)
    # soft diagonal band and an accent bar
    d.polygon([(W * 0.55, 0), (W, 0), (W, H), (W * 0.78, H)], fill=ICE_900)
    d.rectangle([80, 120, 92, 186], fill=EMBER)
    logo = Image.open(SRC / "assets" / "icon-512.png").convert("RGBA").resize((96, 96), Image.LANCZOS)
    img.paste(logo, (W - 80 - 96, 64), logo)
    d.text((112, 128), kicker.upper(), font=font("Inter-SemiBold.otf", 30, dirs), fill=ICE_300)
    size = 76
    while True:
        f = font("Inter-ExtraBold.otf", size, dirs)
        lines = wrap(d, title, f, W - 112 - 160)
        if len(lines) <= 3 or size <= 52:
            break
        size -= 6
    y = 205
    for line in lines[:4]:
        d.text((80, y), line, font=f, fill=(255, 255, 255))
        y += int(size * 1.18)
    d.line([(80, H - 112), (W - 80, H - 112)], fill=(46, 66, 102), width=2)
    small = font("Inter-SemiBold.otf", 30, dirs)
    d.text((80, H - 88), "caloric.ro  ·  Brăila, din 1995", font=small, fill=(219, 239, 254))
    site = (SRC / "_data" / "site.js").read_text(encoding="utf-8")
    phone = re.search(r'phone:\s*"([^"]+)"', site).group(1).replace("+40 ", "0")
    d.text((W - 80 - d.textlength(phone, font=small), H - 88), phone, font=small, fill=EMBER)
    return img


def main():
    ap = argparse.ArgumentParser()
    ap.add_argument("--force", action="store_true")
    ap.add_argument("--font-dir", action="append", default=[])
    args = ap.parse_args()
    dirs = args.font_dir + FONT_DIRS
    OUT.mkdir(parents=True, exist_ok=True)
    for url, title, kicker in pages():
        out = OUT / f"{slug_for(url)}.jpg"
        if out.exists() and not args.force:
            continue
        card(title, kicker, dirs).save(out, "JPEG", quality=86, optimize=True, progressive=True)
        print(f"wrote {out.relative_to(ROOT)}  {url}  {title}")
    return 0


if __name__ == "__main__":
    sys.exit(main())
