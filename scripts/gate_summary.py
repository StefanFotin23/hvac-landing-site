#!/usr/bin/env python3
"""Final job of the quality workflow: one table with every check's result,
and a non-zero exit if any of them did not succeed. Reads the `needs`
context as JSON from the RESULTS environment variable."""

import json
import os
import sys

NAMES = {
    "build": "Build + browser compatibility",
    "html-seo": "HTML validation + structure/SEO",
    "lighthouse": "Lighthouse (mobile, lab)",
    "accessibility": "Accessibility (pa11y-ci)",
    "links": "Internal links",
    "secrets": "Secret scan (gitleaks)",
}
ICONS = {"success": "✅", "failure": "❌", "cancelled": "⏹️", "skipped": "⏭️"}

needs = json.loads(os.environ["RESULTS"])
print("### Quality gate")
print()
print("| Check | Result |")
print("|---|---|")
for job, info in needs.items():
    result = info["result"]
    print(f"| {NAMES.get(job, job)} | {ICONS.get(result, '?')} {result} |")
print()
print("All reports are in the **quality-report** artifact at the bottom of this page.")
sys.exit(0 if all(i["result"] == "success" for i in needs.values()) else 1)
