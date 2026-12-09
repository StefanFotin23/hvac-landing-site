#!/usr/bin/env python3
"""Keeps the long-term record of production metrics.

Every production audit (after each deploy, plus weekly) appends its numbers
to history.csv on the `quality-metrics` branch and regenerates README.md
there: one page that always shows the current state of the live site, the
change since the previous audit, and flags regressions. That branch is
never merged and never deployed; it is only a log.

    python3 scripts/metrics_history.py --history-dir metrics \
        --lighthouse reports/metrics-mobile.json reports/metrics-desktop.json \
        --smoke reports/smoke.json

Standard library only.
"""

import argparse
import csv
import json
import os
import sys
from datetime import datetime, timezone

FIELDS = ["date", "commit", "form_factor", "page", "performance", "accessibility", "best_practices", "seo",
          "lcp_ms", "fcp_ms", "tbt_ms", "cls", "si_ms", "bytes", "requests", "run_url"]

# What counts as a regression between two consecutive audits of the same
# page. Scores move a point or two between identical runs, so the score rule
# needs a margin; the lab metrics get both a relative and an absolute margin.
SCORE_DROP = 3
LCP_WORSE = (0.15, 200)    # +15% and +200 ms
CLS_WORSE = 0.02
BYTES_WORSE = 0.10         # +10% page weight

# Production thresholds, the same ones lighthouserc.production.json asserts.
THRESHOLDS = [
    ("Performance", ">= 95"), ("Accessibility", "= 100"), ("Best practices", "= 100"), ("SEO", "= 100"),
    ("LCP", "<= 2.5 s"), ("FCP", "<= 1.8 s"), ("TBT", "<= 150 ms"), ("CLS", "<= 0.02"),
]


def num(v):
    try:
        return float(v)
    except (TypeError, ValueError):
        return None


def rows_from_lighthouse(path):
    with open(path, encoding="utf-8") as fh:
        data = json.load(fh)
    date = data["generatedAt"][:16].replace("T", " ")
    for p in data["pages"]:
        s, m = p["scores"], p["metrics"]
        yield {
            "date": date,
            "commit": (data.get("commit") or "")[:7],
            "form_factor": data["formFactor"],
            "page": p["path"],
            "performance": s.get("performance"),
            "accessibility": s.get("accessibility"),
            "best_practices": s.get("best-practices"),
            "seo": s.get("seo"),
            "lcp_ms": m.get("lcp"),
            "fcp_ms": m.get("fcp"),
            "tbt_ms": m.get("tbt"),
            "cls": m.get("cls"),
            "si_ms": m.get("si"),
            "bytes": m.get("bytes"),
            "requests": m.get("requests"),
            "run_url": data.get("run") or "",
        }


def regressions(prev, cur):
    out = []
    for key, name in (("performance", "Performance"), ("accessibility", "Accessibility"),
                      ("best_practices", "Best practices"), ("seo", "SEO")):
        a, b = num(prev.get(key)), num(cur.get(key))
        if a is not None and b is not None and a - b >= SCORE_DROP:
            out.append(f"{name} {a:.0f} → {b:.0f}")
    a, b = num(prev.get("lcp_ms")), num(cur.get("lcp_ms"))
    if a and b and b > a * (1 + LCP_WORSE[0]) and b - a > LCP_WORSE[1]:
        out.append(f"LCP {a / 1000:.2f} s → {b / 1000:.2f} s")
    a, b = num(prev.get("cls")), num(cur.get("cls"))
    if a is not None and b is not None and b - a > CLS_WORSE:
        out.append(f"CLS {a:.3f} → {b:.3f}")
    a, b = num(prev.get("bytes")), num(cur.get("bytes"))
    if a and b and b > a * (1 + BYTES_WORSE):
        out.append(f"page weight {a / 1024:.0f} KB → {b / 1024:.0f} KB")
    return out


def delta(prev, cur, key, kind):
    a, b = num(prev.get(key)) if prev else None, num(cur.get(key))
    if b is None:
        return "n/a"
    if kind == "score":
        text = f"{b:.0f}"
        d = None if a is None else b - a
        return text + ("" if not d else f" ({'+' if d > 0 else ''}{d:.0f})")
    if kind == "ms":
        text = f"{b / 1000:.2f} s" if b >= 1000 else f"{b:.0f} ms"
        d = None if a is None else b - a
        return text + ("" if d is None or abs(d) < 50 else f" ({'+' if d > 0 else ''}{d:.0f} ms)")
    if kind == "cls":
        return f"{b:.3f}"
    if kind == "kb":
        return f"{b / 1024:.0f} KB"
    return str(b)


def main():
    ap = argparse.ArgumentParser()
    ap.add_argument("--history-dir", required=True)
    ap.add_argument("--lighthouse", nargs="*", default=[])
    ap.add_argument("--smoke")
    args = ap.parse_args()
    hist_file = os.path.join(args.history_dir, "history.csv")

    history = []
    if os.path.isfile(hist_file):
        with open(hist_file, encoding="utf-8", newline="") as fh:
            history = list(csv.DictReader(fh))

    new_rows = [r for f in args.lighthouse if os.path.isfile(f) for r in rows_from_lighthouse(f)]
    found = []
    latest_prev = {}
    for r in history:
        latest_prev[(r["form_factor"], r["page"])] = r
    for r in new_rows:
        prev = latest_prev.get((r["form_factor"], r["page"]))
        if prev:
            for msg in regressions(prev, r):
                found.append(f"{r['form_factor']} {r['page']}: {msg}")

    history.extend({k: ("" if r.get(k) is None else r[k]) for k in FIELDS} for r in new_rows)
    os.makedirs(args.history_dir, exist_ok=True)
    with open(hist_file, "w", encoding="utf-8", newline="") as fh:
        w = csv.DictWriter(fh, fieldnames=FIELDS)
        w.writeheader()
        w.writerows(history)

    smoke = None
    if args.smoke and os.path.isfile(args.smoke):
        with open(args.smoke, encoding="utf-8") as fh:
            smoke = json.load(fh)

    now = datetime.now(timezone.utc).strftime("%Y-%m-%d %H:%M UTC")
    run_url = new_rows[0]["run_url"] if new_rows else ""
    md = [
        "# Metrici caloric.ro (producție)",
        "",
        f"Actualizat automat: **{now}**" + (f" · [rularea]({run_url})" if run_url else "") +
        (f" · commit `{new_rows[0]['commit']}`" if new_rows and new_rows[0]["commit"] else ""),
        "",
        "Fișier generat de workflow-ul *Production audit* după fiecare deploy și o dată pe săptămână. "
        "Nu-l edita de mână. Istoricul complet e în [`history.csv`](history.csv); pragurile și "
        "explicațiile sunt în [`docs/QUALITY.md`](https://github.com/" + os.environ.get("GITHUB_REPOSITORY", "StefanFotin23/hvac-landing-site") + "/blob/main/docs/QUALITY.md) pe `main`.",
        "",
    ]
    md += ["## Regresii față de auditul anterior", ""]
    md += [f"- ⚠️ {x}" for x in found] if found else ["Niciuna."]
    md.append("")

    for ff, title in (("mobile", "Mobil"), ("desktop", "Desktop")):
        rows = [r for r in new_rows if r["form_factor"] == ff]
        if not rows:
            continue
        md += [f"## Lighthouse {title} (mediana a 3 rulări)", "",
               "| Pagină | Performanță | Accesibilitate | Bune practici | SEO | LCP | FCP | TBT | CLS | Greutate |",
               "|---|---|---|---|---|---|---|---|---|---|"]
        for r in rows:
            p = latest_prev.get((ff, r["page"]))
            md.append(f"| `{r['page']}` | {delta(p, r, 'performance', 'score')} | {delta(p, r, 'accessibility', 'score')} | "
                      f"{delta(p, r, 'best_practices', 'score')} | {delta(p, r, 'seo', 'score')} | {delta(p, r, 'lcp_ms', 'ms')} | "
                      f"{delta(p, r, 'fcp_ms', 'ms')} | {delta(p, r, 'tbt_ms', 'ms')} | {delta(p, r, 'cls', 'cls')} | {delta(p, r, 'bytes', 'kb')} |")
        md.append("")

    if smoke:
        res = smoke["results"]
        bad = [r for r in res if not r["ok"]]
        md += ["## Teste de producție (redirect-uri, headere, TLS, compresie)", "",
               f"{len(res) - len(bad)} din {len(res)} trecute.", ""]
        if bad:
            md += ["| | Verificare | Detaliu |", "|---|---|---|"]
            for r in bad:
                icon = "❌" if r["level"] == "error" else "⚠️"
                md.append(f"| {icon} | {r['description']} | {str(r['detail']).replace('|', '/')} |")
            md.append("")

    md += ["## Praguri în producție", "", "| Metrică | Prag |", "|---|---|"]
    md += [f"| {a} | {b} |" for a, b in THRESHOLDS]
    md.append("")

    # Trend: last 10 audits, homepage on mobile
    trend = [r for r in history if r["form_factor"] == "mobile" and r["page"] == "/"][-10:]
    if len(trend) > 1:
        md += ["## Evoluție: pagina principală, mobil (ultimele 10 audituri)", "",
               "| Data | Commit | Perf | A11y | BP | SEO | LCP | CLS |", "|---|---|---|---|---|---|---|---|"]
        for r in reversed(trend):
            lcp = num(r["lcp_ms"])
            md.append(f"| {r['date']} | `{r['commit']}` | {r['performance']} | {r['accessibility']} | {r['best_practices']} | "
                      f"{r['seo']} | {'' if lcp is None else f'{lcp / 1000:.2f} s'} | {r['cls']} |")
        md.append("")

    with open(os.path.join(args.history_dir, "README.md"), "w", encoding="utf-8") as fh:
        fh.write("\n".join(md))
    with open(os.path.join(args.history_dir, "latest.json"), "w", encoding="utf-8") as fh:
        json.dump({"updated": now, "regressions": found, "rows": new_rows, "smoke": smoke}, fh, indent=2, ensure_ascii=False)

    print("\n".join(md))
    if os.environ.get("GITHUB_ACTIONS") == "true":
        for x in found:
            print(f"::warning title=Regression vs previous production audit::{x}", file=sys.stderr)
    return 0


if __name__ == "__main__":
    sys.exit(main())
