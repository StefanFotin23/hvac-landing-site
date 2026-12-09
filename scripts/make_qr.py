#!/usr/bin/env python3
"""Print-ready QR codes for the short links in src/_data/shortLinks.json.

    pip install segno
    python3 scripts/make_qr.py

For every entry with a "qr" note it writes marketing/qr/<slug>.svg (vector,
for the printer) and marketing/qr/<slug>.png (2000 px, for Word/Canva),
encoding https://caloric.ro/<slug>. The code points at the short link, not
at its target, so the target can change later without reprinting.

Error correction Q (25% of the code can be dirty or covered and it still
scans), the standard 4-module white margin, black on white: the most
readable combination on paper, stickers and phone cameras.
"""
import json
import os
import sys

import segno

ROOT = os.path.dirname(os.path.dirname(os.path.abspath(__file__)))
BASE_URL = "https://caloric.ro"
OUT = os.path.join(ROOT, "marketing", "qr")


def main():
    with open(os.path.join(ROOT, "src", "_data", "shortLinks.json"), encoding="utf-8") as fh:
        links = json.load(fh)
    os.makedirs(OUT, exist_ok=True)
    for link in links:
        if not link.get("qr"):
            continue
        url = f"{BASE_URL}/{link['slug']}"
        qr = segno.make(url, error="q", micro=False, boost_error=False)
        modules = qr.symbol_size(scale=1, border=4)[0]
        svg = os.path.join(OUT, f"{link['slug']}.svg")
        png = os.path.join(OUT, f"{link['slug']}.png")
        qr.save(svg, scale=10, border=4, dark="#000000", light="#ffffff", xmldecl=False, svgns=True, title=url)
        qr.save(png, scale=max(1, 2000 // modules), border=4, dark="#000000", light="#ffffff")
        print(f"{link['slug']}: {url} -> version {qr.version}, {modules}x{modules} modules ({link['qr']})")
    return 0


if __name__ == "__main__":
    sys.exit(main())
