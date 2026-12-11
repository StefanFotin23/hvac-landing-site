#!/usr/bin/env python3
"""Dates on the site that go stale — 2026-12-10.

Checks:
  * src/_data/energyPrices.js `asOf`: the example prices in the
    consumption calculator's "example cost" box. Due after 12 months (they
    are only an example; the result itself is in kWh).
  * `updated:` in the front matter of every Markdown page (guides,
    calculators, service pages): content older than 12 months is due for a
    read-through.

Prints a Markdown table. Exit code 1 when something is due, so the daily
monitor (.github/workflows/monitor.yml) opens its GitHub issue, which emails
the owner. Usage: python3 scripts/check_freshness.py [--today YYYY-MM-DD]
"""
import argparse
import datetime as dt
import pathlib
import re
import sys

ROOT = pathlib.Path(__file__).resolve().parent.parent
CONTENT_MAX_DAYS = 365


def main() -> int:
    ap = argparse.ArgumentParser()
    ap.add_argument("--today", help="pretend today is this date (tests)")
    args = ap.parse_args()
    today = dt.date.fromisoformat(args.today) if args.today else dt.date.today()

    rows, due = [], 0
    prices = (ROOT / "src/_data/energyPrices.js").read_text(encoding="utf-8")
    m = re.search(r'asOf:\s*"(\d{4}-\d{2}-\d{2})"', prices)
    if not m:
        rows.append(("src/_data/energyPrices.js", "-", "**lipsește asOf**"))
        due += 1
    else:
        since = dt.date.fromisoformat(m.group(1))
        age = (today - since).days
        if age > CONTENT_MAX_DAYS:
            state = f"**{age} zile**: uită-te la prețurile din exemplu (curent/gaz)"
            due += 1
        else:
            state = f"OK ({age} zile)"
        rows.append(("Prețuri din exemplul de cost (energyPrices.js)", since.isoformat(), state))

    for path in sorted((ROOT / "src").rglob("*.md")):
        text = path.read_text(encoding="utf-8")
        fm = re.match(r"---\n(.*?)\n---", text, re.S)
        if not fm:
            continue
        u = re.search(r'^updated:\s*"?(\d{4}-\d{2}-\d{2})"?', fm.group(1), re.M)
        if not u:
            continue
        age = (today - dt.date.fromisoformat(u.group(1))).days
        if age > CONTENT_MAX_DAYS:
            rows.append((str(path.relative_to(ROOT)), u.group(1), f"**{age} zile**: recitește și actualizează `updated`"))
            due += 1

    print("### Date de actualizat\n")
    print("| Ce | Data | Stare |\n|---|---|---|")
    for r in rows:
        print(f"| {r[0]} | {r[1]} | {r[2]} |")
    print()
    print(f"{due} de actualizat." if due else "Nimic de actualizat.")
    return 1 if due else 0


if __name__ == "__main__":
    sys.exit(main())
